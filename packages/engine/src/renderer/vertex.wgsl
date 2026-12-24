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
  relief: f32,
  gilding: f32,
  pad2: f32,
}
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
  is_static: bool,
  view: u32,
  valid: bool, // false for the vertices that fill a cluster up to 64 triangles
}

fn pull(vertex: u32, instance: u32) -> Pulled {
  let entry = visible[instance];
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
    piece.z & 0x7fffffffu,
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
  out.material = in.material;
  return out;
}
