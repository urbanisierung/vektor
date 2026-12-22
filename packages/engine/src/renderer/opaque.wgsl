// Foundation shading: GGX over every light, no shadows. Owner: ws/render.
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

struct Varying {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
}

fn cofactor(m: mat4x4f) -> mat3x3f {
  return mat3x3f(
    cross(m[1].xyz, m[2].xyz),
    cross(m[2].xyz, m[0].xyz),
    cross(m[0].xyz, m[1].xyz),
  );
}

@vertex
fn vs(
  @builtin(instance_index) instance: u32,
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
) -> Varying {
  let m = transforms[instances[instance]];
  let world = m * vec4f(position, 1.0);
  return Varying(g.view_proj * world, world.xyz, cofactor(m) * normal);
}

fn specular(n: vec3f, v: vec3f, l: vec3f, rough: f32, f0: vec3f) -> vec3f {
  let h = normalize(v + l);
  let a = rough * rough;
  let nh = max(dot(n, h), 0.0);
  let nv = max(dot(n, v), 1e-3);
  let nl = max(dot(n, l), 1e-3);
  let q = nh * nh * (a * a - 1.0) + 1.0;
  let d = a * a / (PI * q * q);
  let vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a * a) + a * a) + nv * sqrt(nl * nl * (1.0 - a * a) + a * a));
  let f = f0 + (1.0 - f0) * pow(1.0 - max(dot(v, h), 0.0), 5.0);
  return d * vis * f;
}

@fragment
fn fs(in: Varying) -> @location(0) vec4f {
  let n = normalize(in.normal);
  let v = normalize(g.camera - in.world);
  let wet = material.porosity * g.wetness * smoothstep(0.7, 1.0, n.y);
  let rough = mix(material.roughness, 0.12, wet);
  let base = material.base * mix(1.0, 0.5, wet);
  let f0 = mix(vec3f(0.04), base, material.metallic);
  var color = base * g.ambient + material.emissive;
  let list = lights_near(in.world);
  for (var i = 0u; i < list.count; i++) {
    let light = sample_light(light_index(list, i), in.world);
    let l = light.to_light;
    let lit = light.radiance * max(dot(n, l), 0.0);
    color += lit * (base * (1.0 - material.metallic) / PI + specular(n, v, l, rough, f0));
    color += lit * material.clearcoat * specular(n, v, l, 0.08, vec3f(0.04));
  }
  return vec4f(color, 1.0);
}
