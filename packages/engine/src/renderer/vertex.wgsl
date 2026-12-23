// Shared by the prepass and the opaque pass. Their positions must match bit for bit (depth "equal").
struct MaterialData {
  base: vec3f,
  roughness: f32,
  emissive: vec3f,
  metallic: f32,
  clearcoat: f32,
  porosity: f32,
  tiling: f32,
  layer: f32,
  opacity: f32,
  sway: f32,
  translucency: f32,
  cutout: f32,
}
// Pipelines that draw the cut list, which fills `visible` from its end, and those that discard.
override from_end: bool = false;
override cut_discard: bool = false;
// The material word (geometry.ts).
const MATERIAL = 0xffffu;
const FADE_SHIFT = 16u;
const FADE_IN = 1u << 24u;
// The draw list (cull.ts) and the pieces it names (geometry.ts).
@group(1) @binding(0) var<storage, read> geometry: array<u32>; // vertices, indices, cluster records
@group(1) @binding(1) var<storage, read> transforms: array<mat4x4f>; // current half, previous half
@group(1) @binding(2) var<storage, read> pieces: array<vec4u>; // cluster, matrix, material, batch
@group(1) @binding(3) var<storage, read> visible: array<u32>; // piece | view << 24
@group(1) @binding(4) var<storage, read> materials: array<MaterialData>;
// The fragment's own entry, set first thing by every fragment shader.
var<private> material: MaterialData;

struct Pulled {
  position: vec3f,
  normal: vec3f,
  uv: vec2f,
  transform: u32,
  material: u32,
  word: u32, // the material with its fade and flags
  is_static: bool,
  view: u32,
  valid: bool, // false for the vertices that fill a cluster up to 64 triangles
}

fn pull(vertex: u32, instance: u32) -> Pulled {
  let entry = visible[select(instance, arrayLength(&visible) - 1u - instance, from_end)];
  let piece = pieces[entry & 0xffffffu];
  let cluster = piece.x;
  // Record words 8 to 10: first index, triangle count, first vertex.
  let valid = vertex < geometry[cluster + 9u] * 3u;
  let at = geometry[cluster + 10u] + geometry[geometry[cluster + 8u] + select(0u, vertex, valid)] * 8u;
  return Pulled(
    bitcast<vec3f>(vec3u(geometry[at], geometry[at + 1u], geometry[at + 2u])),
    bitcast<vec3f>(vec3u(geometry[at + 3u], geometry[at + 4u], geometry[at + 5u])),
    bitcast<vec2f>(vec2u(geometry[at + 6u], geometry[at + 7u])),
    piece.y,
    piece.z & MATERIAL,
    piece.z,
    (piece.z >> 31u) != 0u,
    entry >> 24u,
    valid,
  );
}

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  // Object space in metres (scale applied, rotation not), where textures and flakes are anchored.
  @location(2) object: vec3f,
  @location(3) object_normal: vec3f,
  @location(4) uv: vec2f,
  // Rotation from object to world.
  @location(5) @interpolate(flat) axis_x: vec3f,
  @location(6) @interpolate(flat) axis_y: vec3f,
  @location(7) @interpolate(flat) axis_z: vec3f,
  @location(8) previous_clip: vec4f, // prepass only
  @location(9) @interpolate(flat) material: u32,
}

fn cofactor(m: mat4x4f) -> mat3x3f {
  return mat3x3f(
    cross(m[1].xyz, m[2].xyz),
    cross(m[2].xyz, m[0].xyz),
    cross(m[0].xyz, m[1].xyz),
  );
}

fn world_position(m: mat4x4f, position: vec3f) -> vec4f {
  return m * vec4f(position, 1.0);
}

fn clip_position(world: vec4f) -> vec4f {
  return g.view_proj * world;
}

fn vary(in: Pulled) -> Varying {
  let m = transforms[in.transform];
  let world = world_position(m, in.position);
  let scale = max(vec3f(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz)), vec3f(1e-6));
  let rotation = mat3x3f(m[0].xyz / scale.x, m[1].xyz / scale.y, m[2].xyz / scale.z);
  var out: Varying;
  out.clip = select(vec4f(0.0), clip_position(world), in.valid);
  out.world = world.xyz;
  out.normal = cofactor(m) * in.normal;
  out.object = in.position * scale;
  if in.is_static {
    // Shift by the translation so the pattern runs on from one slab to the next.
    out.object += m[3].xyz * rotation;
  }
  out.object_normal = in.normal / scale;
  out.uv = in.uv;
  out.axis_x = rotation[0];
  out.axis_y = rotation[1];
  out.axis_z = rotation[2];
  // What discards needs the fade as well: its fragments mask the material.
  out.material = select(in.material, in.word, from_end);
  return out;
}

// Interleaved gradient noise, 0..1.
fn gradient_noise(p: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}

// Whether a cut piece covers this pixel: its texture's height (albedo.a) is above the material's
// cut-out, and, where two levels cross over, the pixel's share of the noise is its own. `turn` moves
// the noise from frame to frame, for the temporal filter; 0 where there is none. The same in every
// pass, at the mesh's UVs.
fn cut_kept(
  map: texture_2d_array<f32>, filtering: sampler, uv: vec2f, word: u32, pixel: vec2f, turn: f32,
) -> bool {
  // Before anything that differs from pixel to pixel.
  let dx = dpdx(uv);
  let dy = dpdy(uv);
  let m = materials[word & MATERIAL];
  if m.cutout > 0.0 && m.layer >= 0.0 {
    let size = vec2f(textureDimensions(map));
    let across = dx * size;
    let along = dy * size;
    let mip = max(0.5 * log2(max(dot(across, across), dot(along, along))), 0.0);
    // Mips average the alpha away: without the gain thin leaves vanish in the distance.
    let alpha = textureSampleGrad(map, filtering, uv, i32(m.layer), dx, dy).a;
    if alpha * (1.0 + 0.25 * mip) <= m.cutout {
      return false;
    }
  }
  let fade = (word >> FADE_SHIFT) & 0xffu;
  if fade == 0u {
    return true;
  }
  let below = gradient_noise(pixel + 5.588238 * turn) < f32(fade) / 256.0;
  return below == ((word & FADE_IN) != 0u);
}

// Cut pieces have two sides: the back one faces the other way. Leaves keep their normals, which point
// out of the crown. Single-sided pipelines never see a back.
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  var out = in;
  if !front && translucency == 0.0 {
    out.normal = -in.normal;
  }
  return out;
}
