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

struct VertexInput {
  @builtin(instance_index) instance: u32,
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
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

// 0 dry to 1 soaked; only surfaces facing up collect water.
fn wetness(n: vec3f) -> f32 {
  return material.porosity * g.wetness * smoothstep(0.7, 1.0, n.y);
}

fn surface_roughness(wet: f32) -> f32 {
  return mix(material.roughness, 0.12, wet);
}
