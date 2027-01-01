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
  sway: f32, // of a lit picture its relief, plus 16 times its gilding; below 0 `snow`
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
const CUT = 1u << 28u;
const MOVES = 1u << 30u;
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
  batch: u32,
  valid: bool, // false for the vertices that fill a cluster up to 64 triangles
}

fn listed(instance: u32) -> u32 {
  return visible[select(instance, arrayLength(&visible) - 1u - instance, from_end)];
}

// The number of a cluster's vertex in its mesh. Record word 8 is its first index; with the top bit they lie two to a word.
fn index_of(cluster: u32, vertex: u32) -> u32 {
  let first = geometry[cluster + 8u];
  if PACKED_MESHES && (first >> 31u) != 0u {
    return extractBits(geometry[(first & 0x7fffffffu) + (vertex >> 1u)], (vertex & 1u) * 16u, 16u);
  }
  return geometry[first + vertex];
}

struct Point {
  position: vec3f,
  normal: vec3f,
  uv: vec2f,
}
// Record word 10 is a mesh's first vertex; with the top bit they are packed (packmesh.ts).
fn point_of(cluster: u32, index: u32) -> Point {
  let start = geometry[cluster + 10u];
  if PACKED_MESHES && (start >> 31u) != 0u {
    let head = start & 0x7fffffffu;
    let at = head + 6u + index * 4u;
    let low = bitcast<vec3f>(vec3u(geometry[head], geometry[head + 1u], geometry[head + 2u]));
    let steps = geometry[head + 3u];
    let first = geometry[at];
    let step = 1.0 / f32(1u << (steps & 31u));
    let uv = geometry[at + 3u];
    let high = geometry[at + 1u];
    let n = unpack2x16snorm(geometry[at + 2u]);
    let z = 1.0 - abs(n.x) - abs(n.y);
    return Point(
      low + vec3f(vec3u(first & 0xffffu, first >> 16u, high & 0xffffu)) * step,
      normalize(vec3f(n + select(vec2f(1.0), vec2f(-1.0), n >= vec2f(0.0)) * max(-z, 0.0), z)),
      bitcast<vec2f>(vec2u(geometry[head + 4u], geometry[head + 5u]))
        + vec2f(vec2u((uv & 0xffffu) | (extractBits(high, 16u, 8u) << 16u), (uv >> 16u) | (extractBits(high, 24u, 8u) << 16u))) / f32(1u << ((steps >> 8u) & 31u)),
    );
  }
  let at = start + index * 8u;
  return Point(
    bitcast<vec3f>(vec3u(geometry[at], geometry[at + 1u], geometry[at + 2u])),
    bitcast<vec3f>(vec3u(geometry[at + 3u], geometry[at + 4u], geometry[at + 5u])),
    bitcast<vec2f>(vec2u(geometry[at + 6u], geometry[at + 7u])),
  );
}

fn pull(vertex: u32, instance: u32) -> Pulled {
  let entry = listed(instance);
  let piece = pieces[entry & 0xffffffu];
  let cluster = piece.x;
  // Record words 8 to 10: first index, triangle count, first vertex.
  let valid = vertex < geometry[cluster + 9u] * 3u;
  let point = point_of(cluster, index_of(cluster, select(0u, vertex, valid)));
  return Pulled(
    point.position,
    point.normal,
    point.uv,
    piece.y,
    piece.z & MATERIAL,
    piece.z,
    (piece.z >> 31u) != 0u,
    entry >> 24u,
    piece.w,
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

// The w of the first three columns is no part of the matrix, see `precise_offset`.
fn world_position(m: mat4x4f, position: vec3f) -> vec4f {
  return vec4f((m * vec4f(position, 1.0)).xyz, m[3].w);
}

// `Transforms` may hold a second translation in the w of the first three columns: from the camera, for
// things an arm's length away. Kilometres from the origin a world position in f32 has steps of a millimetre.
fn precise_offset(m: mat4x4f) -> vec3f {
  return vec3f(m[0].w, m[1].w, m[2].w);
}
// Under the main camera's matrix, whose translation then plays no part: the camera itself lands at (0, 0, near, 0).
fn precise_clip(view_proj: mat4x4f, m: mat4x4f, position: vec3f) -> vec4f {
  let from_camera = (m * vec4f(position, 0.0)).xyz + precise_offset(m);
  return view_proj * vec4f(from_camera, 0.0) + vec4f(0.0, 0.0, g.near, 0.0);
}

// Seconds of this frame and of the last, in the geometry header (geometry.ts).
fn frame_time() -> f32 {
  return bitcast<f32>(geometry[3u]);
}
fn last_time() -> f32 {
  return bitcast<f32>(geometry[4u]);
}

// How far the wind has pushed the point at `at` of an instance standing at `origin`, at `time`.
fn bend(at: vec3f, origin: vec3f, batch: u32, time: f32) -> vec3f {
  let wind = bitcast<vec2f>(vec2u(geometry[5u], geometry[6u]));
  let speed = length(wind);
  if speed <= 0.0 {
    return vec3f(0.0);
  }
  let to = wind / speed;
  // The batch's row of the table: near, far, sway, flutter.
  let row = geometry[7u] + batch * 4u;
  let sway = bitcast<f32>(geometry[row + 2u]);
  let flutter = bitcast<f32>(geometry[row + 3u]);
  let height = max(at.y - origin.y, 0.0) / 10.0;
  // Gusts some 25 m long travel with the wind across the land; each instance answers a little apart.
  let along = dot(origin.xz, to) * 0.25;
  let own = 6.2832 * fract(dot(origin.xz, vec2f(0.1731, 0.3797)));
  let gust = 0.5 + 0.3 * sin(along - time * 1.7) + 0.2 * sin(along * 2.3 - time * 3.1 + own);
  let lean = sway * height * height * (0.55 + 0.45 * gust);
  // Leaves tremble too. By position, so that shared corners stay together.
  let tremble = vec3f(
    sin(time * 7.0 + dot(at, vec3f(0.0, 11.0, 5.0))),
    sin(time * 9.0 + dot(at, vec3f(13.0, 3.0, 0.0))),
    sin(time * 5.0 + dot(at, vec3f(7.0, 0.0, 13.0))),
  );
  return (vec3f(to.x, 0.0, to.y) * lean + tremble * flutter) * saturate(speed / 6.0);
}

// `Material.lines`: metres to push the skin of a line outwards, so that it covers a pixel; lines that would stand closer than a few pixels
// shrink to nothing instead. Only under the main camera: shadows keep the true width.
fn widened(in: Pulled, m: mat4x4f, world: vec4f) -> vec4f {
  if materials[in.material].layer > -1.5 {
    return world;
  }
  let uv = in.uv;
  let at = world.xyz;
  let half_pixel = distance(at, g.camera) / (g.proj[1][1] * g.resolution.y);
  // Lamps two pixels by night, when they are all that is seen, and their own size by day.
  // A line far thinner than a pixel gets less of one, or bridges on the horizon would be painted as thick as walls.
  let share = smoothstep(0.003, 0.1, uv.x / half_pixel);
  let least = half_pixel * select(share, 2.0 * g.lamps, materials[in.material].emissive.r > 0.0);
  let room = select(saturate(uv.y / (half_pixel * 14.0) - 0.5), 1.0, uv.y == 0.0);
  let push = max(uv.x, least) * room - uv.x;
  return vec4f(at + (m * vec4f(in.normal, 0.0)).xyz * push, world.w);
}

// Where a piece's vertex is in the world, in every pass: under the matrix, and pushed by the wind.
fn piece_position(in: Pulled, m: mat4x4f, time: f32) -> vec4f {
  let world = world_position(m, in.position);
  if (in.word & MOVES) == 0u {
    return world;
  }
  return vec4f(world.xyz + bend(world.xyz, m[3].xyz, in.batch, time), world.w);
}

fn moved_position(in: Pulled) -> vec4f {
  return piece_position(in, transforms[in.transform], frame_time());
}

fn clip_position(world: vec4f) -> vec4f {
  return g.view_proj * world;
}

fn vary(in: Pulled) -> Varying {
  let m = transforms[in.transform];
  let world = widened(in, m, piece_position(in, m, frame_time()));
  let scale = max(vec3f(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz)), vec3f(1e-6));
  let rotation = mat3x3f(m[0].xyz / scale.x, m[1].xyz / scale.y, m[2].xyz / scale.z);
  var out: Varying;
  var clip = clip_position(world);
  if any(precise_offset(m) != vec3f(0.0)) {
    clip = precise_clip(g.view_proj, m, in.position);
  }
  out.clip = select(vec4f(0.0), clip, in.valid);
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
