// Clouds in space and fog on the water, for a flight (clouds.ts). Metres. `common` is prepended, `STEPS`, `FOG_STEPS`
// and `SUN_STEPS` too.
struct CloudParams {
  drift: vec2f, // metres the clouds have come
  cover: f32, // 0..1
  sheet: f32, // 0..1: how far the clouds have closed into one layer
  base: f32,
  top: f32,
  fog: f32, // per metre
  fog_top: f32,
  centre: vec2f, // of the shade's square
  size: f32,
  time: f32,
  band: f32, // first row of the shade to write
  rows: f32,
  side: f32, // texels a side of the shade, which starts at (side, 0)
  cell: f32, // which of four pixels is marched in this frame
}
@group(1) @binding(0) var<uniform> clouds: CloudParams;
@group(1) @binding(1) var shape_noise: texture_3d<f32>; // sky.wgsl: Perlin-Worley, three octaves of Worley
@group(1) @binding(2) var detail_noise: texture_3d<f32>; // Worley, three of value noise
@group(1) @binding(3) var tiled: sampler;

const WEATHER_SIZE = 17000.0;
const SHAPE_SIZE = 3900.0;
const DETAIL_SIZE = 640.0;
const EXTINCTION = 0.065;
const FARTHEST = 42000.0;

// 0..1 at p. `fine`: how much its edges are worn, 1 near and 0 far away.
fn cloud_density(p: vec3f, fine: f32) -> f32 {
  let h = (p.y - clouds.base) / (clouds.top - clouds.base);
  if h <= 0.0 || h >= 1.0 {
    return 0.0;
  }
  let at = vec3f(p.x - clouds.drift.x, p.y, p.z - clouds.drift.y);
  let weather = textureSampleLevel(shape_noise, tiled, vec3f(at.x, 2650.0, at.z) / WEATHER_SIZE, 0.0);
  let cover = saturate(0.6 * clouds.cover - 0.07 + (weather.r - 0.68) * 1.3 + 0.35 * clouds.sheet);
  let tall = 0.45 + 0.55 * saturate((weather.g - 0.25) * 2.2);
  let profile = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.25 * tall, tall, h));
  let layer = clouds.sheet * smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.45, 0.95, h));
  if (cover <= 0.0 || profile <= 0.0) && layer <= 0.0 {
    return 0.0;
  }
  let noise = textureSampleLevel(shape_noise, tiled, at / SHAPE_SIZE, 0.0);
  let billow = dot(noise.gba, vec3f(0.625, 0.25, 0.125));
  let base = saturate((noise.r - (billow - 1.0)) / (2.0 - billow));
  var d = saturate((base * mix(0.72, 1.0, profile) - (1.0 - cover * profile)) / max(cover, 0.05));
  // One grey layer, thicker here and thinner there, torn below.
  d = max(d, layer * saturate(1.2 * noise.r - 0.62 + 0.55 * h));
  if fine > 0.0 && d > 0.0 {
    let small = textureSampleLevel(detail_noise, tiled, at / DETAIL_SIZE, 0.0).r;
    let finer = textureSampleLevel(detail_noise, tiled, at / (DETAIL_SIZE * 0.29), 0.0).r;
    // Wisps below, billows above.
    let erosion = mix(1.0 - small, small, saturate(h * 4.0));
    let wear = ((1.0 - erosion) * 0.46 + (1.0 - finer) * 0.24) * fine + 0.25 * (1.0 - fine);
    d = saturate((d - wear) / (1.0 - wear));
  }
  if fine <= 0.0 {
    // Worn as much on the mean, or the shade would be larger than its cloud.
    d = saturate((d - 0.3) / 0.7);
  }
  // Dense soon behind the edge: cauliflower, not cotton wool.
  let thin = 1.0 - d;
  return 1.0 - thin * thin * thin;
}

// ---- their shade on the city, a quarter of a layer of `sun_sheets` ----

@group(1) @binding(4) var shade_out: texture_storage_2d<rgba16float, write>;
@group(1) @binding(5) var<uniform> sun: vec4f;

@compute @workgroup_size(8, 8)
fn shade(@builtin(global_invocation_id) id: vec3u) {
  let at = vec2f(f32(id.x), f32(id.y) + clouds.band) + 0.5;
  if at.x > clouds.side || at.y > clouds.side {
    return;
  }
  // Texels stand still in the world and wrap around.
  let world = at / clouds.side * clouds.size;
  let xz = world + clouds.size * round((clouds.centre - world) / clouds.size);
  let up = max(sun.y, 0.05);
  let first = clouds.base / up;
  let step = (clouds.top - clouds.base) / up / 10.0;
  var depth = 0.0;
  for (var i = 0; i < 10; i++) {
    let p = vec3f(xz.x, 0.0, xz.y) + vec3f(sun.x, up, sun.z) * (first + (f32(i) + 0.5) * step);
    depth += cloud_density(p, 0.0) * step;
  }
  // Much of what is scattered forwards still arrives.
  let through = 0.03 + 0.97 * exp(-0.35 * EXTINCTION * depth);
  textureStore(shade_out, vec2u(at) + vec2u(u32(clouds.side), 0u), vec4f(through, 0.0, 0.0, 1.0));
}
