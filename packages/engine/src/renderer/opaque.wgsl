// Foundation shading: GGX over every light, no shadows. Owner: ws/render.
@group(2) @binding(0) var occlusion_map: texture_2d<f32>;
@group(2) @binding(1) var reflection_map: texture_2d<f32>;

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
}

@vertex
fn vs(in: VertexInput) -> Varying {
  let m = transforms[instances[in.instance]];
  let world = world_position(m, in.position);
  return Varying(clip_position(world), world.xyz, cofactor(m) * in.normal);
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

// Split-sum environment BRDF, analytic fit (Karis, after Lazarov).
fn env_brdf(f0: vec3f, rough: f32, nv: f32) -> vec3f {
  let r = rough * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
  let a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  let ab = vec2f(-1.04, 1.04) * a004 + r.zw;
  return f0 * ab.x + ab.y;
}

// Radiance arriving from direction r where the screen has no reflection.
fn environment_radiance(p: vec3f, r: vec3f, rough: f32) -> vec3f {
  return g.ambient;
}

@fragment
fn fs(in: Varying) -> @location(0) vec4f {
  let n = normalize(in.normal);
  let v = normalize(g.camera - in.world);
  let wet = wetness(n);
  let rough = surface_roughness(wet);
  let base = material.base * mix(1.0, 0.5, wet);
  let f0 = mix(vec3f(0.04), base, material.metallic);
  let open = 1.0 - textureLoad(occlusion_map, vec2u(in.clip.xy), 0).r;
  let reflected = textureSampleLevel(reflection_map, linear_clamp, in.clip.xy / g.resolution, 0.0);
  let r = reflect(-v, n);
  let nv = max(dot(n, v), 1e-3);
  let around = reflected.rgb + environment_radiance(in.world, r, rough) * (1.0 - reflected.a);
  let coat = reflected.rgb + environment_radiance(in.world, r, 0.08) * (1.0 - reflected.a);
  var color = base * (1.0 - material.metallic) * g.ambient * open + material.emissive;
  color += env_brdf(f0, rough, nv) * around * open;
  color += material.clearcoat * env_brdf(vec3f(0.04), 0.08, nv) * coat * open;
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
