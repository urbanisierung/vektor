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
}
@group(1) @binding(0) var<storage, read> transforms: array<mat4x4f>;
@group(1) @binding(1) var<storage, read> instances: array<u32>;
@group(1) @binding(2) var<uniform> material: MaterialData;
// Nonzero while the transforms have only been written once.
@group(1) @binding(4) var<uniform> static_transforms: u32;

struct VertexInput {
  @builtin(instance_index) instance: u32,
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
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

fn vary(in: VertexInput) -> Varying {
  let m = transforms[instances[in.instance]];
  let world = world_position(m, in.position);
  let scale = max(vec3f(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz)), vec3f(1e-6));
  let rotation = mat3x3f(m[0].xyz / scale.x, m[1].xyz / scale.y, m[2].xyz / scale.z);
  var out: Varying;
  out.clip = clip_position(world);
  out.world = world.xyz;
  out.normal = cofactor(m) * in.normal;
  out.object = in.position * scale;
  if static_transforms != 0u {
    // Shift by the translation so the pattern runs on from one slab to the next.
    out.object += m[3].xyz * rotation;
  }
  out.object_normal = in.normal / scale;
  out.uv = in.uv;
  out.axis_x = rotation[0];
  out.axis_y = rotation[1];
  out.axis_z = rotation[2];
  return out;
}
