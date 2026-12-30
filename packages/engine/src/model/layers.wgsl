// Puts the images of one glTF material into a layer of the two material arrays, see layers.ts.
struct Job {
  // Which of the four images there are.
  has: vec4f, // base, metal and roughness, normal, occlusion
  normal: f32,
  occlusion: f32,
  alpha: f32, // 0 a height in the middle, 1 the image's alpha, 2 metal
}
@group(0) @binding(0) var smooth_sampler: sampler;
@group(0) @binding(1) var base: texture_2d<f32>;
@group(0) @binding(2) var metal_rough: texture_2d<f32>;
@group(0) @binding(3) var normal: texture_2d<f32>;
@group(0) @binding(4) var occlusion: texture_2d<f32>;
@group(0) @binding(5) var<uniform> job: Job;

struct Corner {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
}
@vertex
fn vs(@builtin(vertex_index) i: u32) -> Corner {
  let uv = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Corner(vec4f(uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.0, 1.0), uv);
}

struct Out {
  @location(0) albedo: vec4f,
  @location(1) surface: vec4f,
}
@fragment
fn fs(in: Corner) -> Out {
  let c = textureSampleLevel(base, smooth_sampler, in.uv, 0.0);
  let mr = textureSampleLevel(metal_rough, smooth_sampler, in.uv, 0.0);
  let bump = textureSampleLevel(normal, smooth_sampler, in.uv, 0.0).xyz * 2.0 - 1.0;
  let open = textureSampleLevel(occlusion, smooth_sampler, in.uv, 0.0).r;
  var n = vec3f(0.0, 0.0, 1.0);
  if job.has.z > 0.0 {
    // Green points up the image in glTF, the engine wants it to grow with v.
    n = normalize(vec3f(bump.x * job.normal, -bump.y * job.normal, max(bump.z, 0.05)));
  }
  var alpha = 128.0 / 255.0;
  if job.alpha == 1.0 {
    alpha = c.a;
  } else if job.alpha == 2.0 {
    alpha = mr.b;
  }
  return Out(
    vec4f(select(vec3f(1.0), c.rgb, job.has.x > 0.0), alpha),
    vec4f(
      n.xy * 0.5 + 0.5,
      select(1.0, mr.g, job.has.y > 0.0),
      select(1.0, mix(1.0, open, job.occlusion), job.has.w > 0.0),
    ),
  );
}

// The next smaller level.
@fragment
fn fs_half(in: Corner) -> Out {
  return Out(
    textureSampleLevel(base, smooth_sampler, in.uv, 0.0),
    textureSampleLevel(metal_rough, smooth_sampler, in.uv, 0.0),
  );
}
