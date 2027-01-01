// The daylight sky (sky.ts): tables of a physically based atmosphere (Hillaire 2020), cumulus clouds
// marched through noise, both baked into a cube, and the pass that draws the cube and the sun's disk.
// Radiance is for a white sun of irradiance 1 above the atmosphere; `day.sky` scales it.

struct SkyParams {
  sun: vec3f, // towards the sun, unit
  coverage: f32,
  drift: vec2f, // of the clouds, km
  sheet: f32, // 0..1: how far the clouds have closed into one layer
  high: f32, // 0..1, thin clouds far above, see `high_clouds`
}
@group(1) @binding(0) var<uniform> params: SkyParams;
@group(1) @binding(1) var<uniform> face_index: u32;
@group(1) @binding(2) var transmittance_table: texture_2d<f32>;
@group(1) @binding(3) var scatter_table: texture_2d<f32>; // light scattered more than once
@group(1) @binding(4) var view_table: texture_2d<f32>; // by azimuth from the sun and elevation
@group(1) @binding(5) var shape_noise: texture_3d<f32>; // Perlin-Worley, three octaves of Worley
@group(1) @binding(6) var detail_noise: texture_3d<f32>; // Worley, three of value noise
@group(1) @binding(7) var clamped: sampler;
@group(1) @binding(8) var tiled: sampler;
@group(1) @binding(9) var table_out: texture_storage_2d<rgba16float, write>;
@group(1) @binding(10) var noise_out: texture_storage_3d<rgba8unorm, write>;
@group(1) @binding(11) var around_table: texture_2d<f32>; // see `around`
@group(1) @binding(12) var visible: texture_cube<f32>; // radiance, what the clouds let through

// ---- atmosphere, lengths in km ----

const BOTTOM = 6360.0;
const TOP = 6460.0;
const EYE = 0.2;
const RAYLEIGH = vec3f(5.802e-3, 13.558e-3, 33.1e-3);
// Twice Hillaire's clear air: a little summer haze, which whitens the horizon.
const MIE_SCATTERING = 8.0e-3;
const MIE_EXTINCTION = 8.9e-3;
const MIE_G = 0.8;
const OZONE = vec3f(0.650e-3, 1.881e-3, 0.085e-3);
const ALBEDO = vec3f(0.27, 0.25, 0.22);

struct Medium {
  rayleigh: vec3f,
  mie: f32,
  extinction: vec3f,
}
fn medium(r: f32) -> Medium {
  let h = max(r - BOTTOM, 0.0);
  let rayleigh = RAYLEIGH * exp(-h / 8.0);
  let dust = exp(-h / 1.2);
  let ozone = OZONE * max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  return Medium(rayleigh, MIE_SCATTERING * dust, rayleigh + MIE_EXTINCTION * dust + ozone);
}

// Distance from radius r along a ray of zenith cosine mu to the sphere; negative if it is missed.
fn sphere_exit(r: f32, mu: f32, radius: f32) -> f32 {
  let d = r * r * (mu * mu - 1.0) + radius * radius;
  if d < 0.0 {
    return -1.0;
  }
  return -r * mu + sqrt(d);
}
fn ground_hit(r: f32, mu: f32) -> f32 {
  let d = r * r * (mu * mu - 1.0) + BOTTOM * BOTTOM;
  if d < 0.0 || mu >= 0.0 {
    return -1.0;
  }
  return -r * mu - sqrt(d);
}

// Bruneton's parameterisation: fine near the horizon.
fn transmittance_uv(r: f32, mu: f32) -> vec2f {
  let h = sqrt(TOP * TOP - BOTTOM * BOTTOM);
  let rho = sqrt(max(r * r - BOTTOM * BOTTOM, 0.0));
  let d = sphere_exit(r, mu, TOP);
  return vec2f((d - (TOP - r)) / max(rho + h - (TOP - r), 1e-4), rho / h);
}
// Towards the sun from radius r, zero in the planet's shadow.
fn sun_through(r: f32, mu: f32) -> vec3f {
  let horizon = -sqrt(max(1.0 - (BOTTOM * BOTTOM) / (r * r), 0.0));
  let open = smoothstep(horizon - 0.005, horizon + 0.005, mu);
  let uv = transmittance_uv(r, max(mu, horizon));
  return open * textureSampleLevel(transmittance_table, clamped, uv, 0.0).rgb;
}

@compute @workgroup_size(8, 8)
fn transmittance(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(table_out));
  let uv = vec2f(id.xy) / (size - 1.0);
  let h = sqrt(TOP * TOP - BOTTOM * BOTTOM);
  let rho = h * uv.y;
  let r = sqrt(rho * rho + BOTTOM * BOTTOM);
  let d = mix(TOP - r, rho + h, uv.x);
  let mu = select(clamp((h * h - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0), 1.0, d == 0.0);
  var depth = vec3f(0.0);
  let step = d / 40.0;
  for (var i = 0; i < 40; i++) {
    let t = (f32(i) + 0.5) * step;
    depth += medium(sqrt(r * r + t * t + 2.0 * r * mu * t)).extinction * step;
  }
  textureStore(table_out, id.xy, vec4f(exp(-depth), 1.0));
}

fn scattered_more(r: f32, sun_mu: f32) -> vec3f {
  let uv = vec2f(sun_mu * 0.5 + 0.5, (r - BOTTOM) / (TOP - BOTTOM));
  let size = vec2f(textureDimensions(scatter_table));
  return textureSampleLevel(scatter_table, clamped, (uv * (size - 1.0) + 0.5) / size, 0.0).rgb;
}

// Light scattered twice and, by a geometric series, any number of times (Hillaire 2020, 5.5).
@compute @workgroup_size(8, 8)
fn multiscatter(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(table_out));
  let uv = vec2f(id.xy) / (size - 1.0);
  let sun_mu = uv.x * 2.0 - 1.0;
  let r = BOTTOM + max(uv.y * (TOP - BOTTOM), 0.01);
  let sun = vec3f(sqrt(1.0 - sun_mu * sun_mu), sun_mu, 0.0);
  let origin = vec3f(0.0, r, 0.0);
  var second = vec3f(0.0);
  var returned = vec3f(0.0);
  for (var k = 0u; k < 64u; k++) {
    // Evenly over the sphere.
    let y = 1.0 - 2.0 * (f32(k) + 0.5) / 64.0;
    let phi = 2.39996323 * f32(k);
    let dir = vec3f(sqrt(1.0 - y * y) * cos(phi), y, sqrt(1.0 - y * y) * sin(phi));
    let ground = ground_hit(r, dir.y);
    let far = select(sphere_exit(r, dir.y, TOP), ground, ground > 0.0);
    let step = far / 24.0;
    var through = vec3f(1.0);
    for (var i = 0; i < 24; i++) {
      let p = origin + dir * ((f32(i) + 0.5) * step);
      let at = length(p);
      let m = medium(at);
      let passed = exp(-m.extinction * step);
      let part = through * (1.0 - passed) / max(m.extinction, vec3f(1e-7));
      let scattering = m.rayleigh + m.mie;
      second += part * scattering * sun_through(at, dot(p, sun) / at) / (4.0 * PI);
      returned += part * scattering;
      through *= passed;
    }
    if ground > 0.0 {
      let p = origin + dir * ground;
      let mu = dot(normalize(p), sun);
      second += through * sun_through(BOTTOM, mu) * max(mu, 0.0) * ALBEDO / PI;
    }
  }
  let mean = second / 64.0;
  textureStore(table_out, id.xy, vec4f(mean / (1.0 - returned / 64.0), 1.0));
}

fn rayleigh_phase(mu: f32) -> f32 {
  return 3.0 / (16.0 * PI) * (1.0 + mu * mu);
}
fn hg(mu: f32, k: f32) -> f32 {
  return (1.0 - k * k) / (4.0 * PI * pow(1.0 + k * k - 2.0 * k * mu, 1.5));
}
// Cornette-Shanks.
fn mie_phase(mu: f32) -> f32 {
  let k = MIE_G * MIE_G;
  return 3.0 / (8.0 * PI) * (1.0 - k) * (1.0 + mu * mu)
    / ((2.0 + k) * pow(1.0 + k - 2.0 * MIE_G * mu, 1.5));
}

// Elevation of the horizon seen from the eye, negative.
fn horizon_angle() -> f32 {
  return -acos(BOTTOM / (BOTTOM + EYE));
}

// The atmosphere's radiance towards directions above the horizon; rows crowd towards the horizon.
@compute @workgroup_size(8, 8)
fn view_radiance(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(table_out));
  let uv = vec2f(id.xy) / (size - 1.0);
  let azimuth = uv.x * PI;
  let horizon = horizon_angle();
  let elevation = horizon + uv.y * uv.y * (PI / 2.0 - horizon);
  let sun_flat = length(params.sun.xz);
  let sun = vec3f(sun_flat, params.sun.y, 0.0);
  let dir = vec3f(cos(elevation) * cos(azimuth), sin(elevation), cos(elevation) * sin(azimuth));
  let r = BOTTOM + EYE;
  let far = sphere_exit(r, dir.y, TOP);
  let mu = dot(dir, sun);
  let phase_r = rayleigh_phase(mu);
  let phase_m = mie_phase(mu);
  var light = vec3f(0.0);
  var through = vec3f(1.0);
  var before = 0.0;
  for (var i = 1; i <= 48; i++) {
    let x = f32(i) / 48.0;
    let after = far * x * x;
    let step = after - before;
    let p = vec3f(0.0, r, 0.0) + dir * (before + 0.5 * step);
    before = after;
    let at = length(p);
    let sun_mu = dot(p, sun) / at;
    let m = medium(at);
    let direct = sun_through(at, sun_mu) * (m.rayleigh * phase_r + m.mie * phase_m);
    let source = direct + scattered_more(at, sun_mu) * (m.rayleigh + m.mie);
    let passed = exp(-m.extinction * step);
    light += through * source * (1.0 - passed) / max(m.extinction, vec3f(1e-7));
    through *= passed;
  }
  textureStore(table_out, id.xy, vec4f(light, 1.0));
}

// The atmosphere towards `dir`, which is taken to the horizon if it points below it.
fn atmosphere(dir: vec3f) -> vec3f {
  let flat_dir = dir.xz / max(length(dir.xz), 1e-5);
  let flat_sun = params.sun.xz / max(length(params.sun.xz), 1e-5);
  let azimuth = acos(clamp(dot(flat_dir, flat_sun), -1.0, 1.0));
  let horizon = horizon_angle();
  let elevation = max(asin(clamp(dir.y, -1.0, 1.0)), horizon);
  let uv = vec2f(azimuth / PI, sqrt((elevation - horizon) / (PI / 2.0 - horizon)));
  let size = vec2f(textureDimensions(view_table));
  return textureSampleLevel(view_table, clamped, (uv * (size - 1.0) + 0.5) / size, 0.0).rgb;
}

// Two texels: irradiance / PI of the sky on level ground, and the mean radiance of the sky.
@compute @workgroup_size(1)
fn around() {
  var level = vec3f(0.0);
  var mean = vec3f(0.0);
  for (var i = 0u; i < 128u; i++) {
    let y = (f32(i) + 0.5) / 128.0; // even in solid angle
    let phi = 2.39996323 * f32(i);
    let dir = vec3f(sqrt(1.0 - y * y) * cos(phi), y, sqrt(1.0 - y * y) * sin(phi));
    let light = atmosphere(dir);
    level += light * y;
    mean += light;
  }
  textureStore(table_out, vec2u(0u, 0u), vec4f(level / 64.0, 1.0));
  textureStore(table_out, vec2u(1u, 0u), vec4f(mean / 128.0, 1.0));
}

// ---- noise, tileable ----

fn hash3(cell: vec3u, seed: u32) -> vec3f {
  var v = cell * 1664525u + vec3u(1013904223u + seed);
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return vec3f(v >> vec3u(8u)) / 16777216.0;
}

// 1 at a feature point, falling to 0 one cell away.
fn worley(uvw: vec3f, cells: u32, seed: u32) -> f32 {
  let p = uvw * f32(cells);
  let base = floor(p);
  var nearest = 1.0;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let cell = base + vec3f(f32(x), f32(y), f32(z));
        let wrapped = vec3u((vec3i(cell) + vec3i(i32(cells))) % vec3i(i32(cells)));
        let d = cell + hash3(wrapped, seed) - p;
        nearest = min(nearest, dot(d, d));
      }
    }
  }
  return 1.0 - sqrt(nearest);
}

fn gradient_noise(uvw: vec3f, cells: u32) -> f32 {
  let p = uvw * f32(cells);
  let base = vec3u(floor(p));
  let f = fract(p);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var sum = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let corner = vec3u(i & 1u, (i >> 1u) & 1u, i >> 2u);
    let g3 = hash3((base + corner) % cells, 7u) * 2.0 - 1.0;
    let w = mix(1.0 - u, u, vec3f(corner));
    sum += dot(g3, f - vec3f(corner)) * w.x * w.y * w.z;
  }
  return sum;
}

fn value_noise(uvw: vec3f, cells: u32, seed: u32) -> f32 {
  let p = uvw * f32(cells);
  let base = vec3u(floor(p));
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  var sum = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let corner = vec3u(i & 1u, (i >> 1u) & 1u, i >> 2u);
    let w = mix(1.0 - u, u, vec3f(corner));
    sum += hash3((base + corner) % cells, seed).x * w.x * w.y * w.z;
  }
  return sum;
}

fn billows(uvw: vec3f) -> vec4f {
  let perlin = gradient_noise(uvw, 4u) + 0.5 * gradient_noise(uvw, 8u)
    + 0.25 * gradient_noise(uvw, 16u);
  let w4 = worley(uvw, 4u, 1u);
  let w8 = worley(uvw, 8u, 2u);
  let w16 = worley(uvw, 16u, 3u);
  let billow = w4 * 0.625 + w8 * 0.25 + w16 * 0.125;
  let base = saturate(0.5 + 0.8 * perlin);
  // Perlin-Worley: connected like Perlin noise, billowing like Worley's.
  let mixed = saturate(billow + base * (1.0 - billow));
  return vec4f(mixed, billow, w8 * 0.625 + w16 * 0.375, w16);
}
@compute @workgroup_size(4, 4, 4)
fn shape(@builtin(global_invocation_id) id: vec3u) {
  textureStore(noise_out, id, billows((vec3f(id) + 0.5) / vec3f(textureDimensions(noise_out))));
}
// Where the clouds of clouds.wgsl stand: its slice of `shape`, finer than that has texels. There its texels are seen as steps.
@compute @workgroup_size(8, 8)
fn weather(@builtin(global_invocation_id) id: vec3u) {
  let uv = (vec2f(id.xy) + 0.5) / vec2f(textureDimensions(table_out));
  textureStore(table_out, id.xy, billows(vec3f(uv.x, 2650.0 / 17000.0, uv.y)));
}

@compute @workgroup_size(4, 4, 4)
fn detail(@builtin(global_invocation_id) id: vec3u) {
  let uvw = (vec3f(id) + 0.5) / vec3f(textureDimensions(noise_out));
  let billow = worley(uvw, 4u, 4u) * 0.625 + worley(uvw, 8u, 5u) * 0.375;
  textureStore(noise_out, id, vec4f(billow, value_noise(uvw, 8u, 11u), value_noise(uvw, 8u, 12u),
    value_noise(uvw, 8u, 13u)));
}

// ---- clouds ----

const CLOUD_BOTTOM = 1.5;
const CLOUD_TOP = 2.8;
const SHAPE_SIZE = 4.3; // km per tile of the noise
const WEATHER_SIZE = 19.0;
const DETAIL_SIZE = 0.9;
const EXTINCTION = 45.0; // per km
// Distance over which clouds sink into the haze.
const HAZE = 38.0;

fn altitude(p: vec3f) -> f32 {
  return length(p) - BOTTOM;
}

// 0..1 at p, a point relative to the planet's centre; `fine` erodes the edges, by less far away
// where its grain would only alias.
fn cloud_density(p: vec3f, fine: f32) -> f32 {
  let height = altitude(p);
  let h = (height - CLOUD_BOTTOM) / (CLOUD_TOP - CLOUD_BOTTOM);
  if h <= 0.0 || h >= 1.0 {
    return 0.0;
  }
  let at = vec3f(p.x - params.drift.x, height, p.z - params.drift.y);
  // Where clouds are and how tall they grow.
  let weather = textureSampleLevel(shape_noise, tiled, vec3f(at.x, 3.1, at.z) / WEATHER_SIZE, 0.0);
  let cover = saturate(params.coverage + (weather.r - 0.68) * 1.3);
  let top = 0.45 + 0.55 * saturate((weather.g - 0.25) * 2.2);
  // A flat soft base and a rounded top.
  let profile = smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.25 * top, top, h));
  if profile <= 0.0 && params.sheet <= 0.0 {
    return 0.0;
  }
  let noise = textureSampleLevel(shape_noise, tiled, at / SHAPE_SIZE, 0.0);
  let billow = dot(noise.gba, vec3f(0.625, 0.25, 0.125));
  let base = saturate((noise.r - (billow - 1.0)) / (2.0 - billow));
  var d = saturate((base * mix(0.72, 1.0, profile) - (1.0 - cover * profile)) / max(cover, 0.05));
  if params.sheet > 0.0 {
    let layer = params.sheet * smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.45, 0.95, h));
    d = max(d, layer * saturate(1.2 * noise.r - 0.62 + 0.55 * h));
  }
  if fine > 0.0 && d > 0.0 {
    let small = textureSampleLevel(detail_noise, tiled, at / DETAIL_SIZE, 0.0).r;
    let finer = textureSampleLevel(detail_noise, tiled, at / (DETAIL_SIZE * 0.31), 0.0).r;
    // Wisps below, billows above.
    let erosion = mix(1.0 - small, small, saturate(h * 4.0));
    let wear = ((1.0 - erosion) * 0.42 + (1.0 - finer) * 0.18) * fine
      + 0.25 * (1.0 - fine);
    d = saturate((d - wear) / (1.0 - wear));
  }
  return d;
}

// Optical depth from p towards the sun.
fn sun_depth(p: vec3f) -> f32 {
  var depth = 0.0;
  var t = 0.0;
  var step = 0.04;
  for (var i = 0; i < 7; i++) {
    depth += cloud_density(p + params.sun * (t + 0.5 * step), select(0.0, 1.0, i < 3)) * step;
    t += step;
    step *= 1.7;
  }
  return depth * EXTINCTION;
}

struct Clouds {
  light: vec3f,
  through: f32,
  distance: f32, // km, to where the light comes from
}

fn march_clouds(dir: vec3f, pixel: vec2f) -> Clouds {
  let origin = vec3f(0.0, BOTTOM + EYE, 0.0);
  let near = sphere_exit(origin.y, dir.y, BOTTOM + CLOUD_BOTTOM);
  let far = sphere_exit(origin.y, dir.y, BOTTOM + CLOUD_TOP);
  var result = Clouds(vec3f(0.0), 1.0, near);
  if near > 140.0 {
    return result;
  }
  let span = min(far - near, 18.0);
  let steps = i32(mix(150.0, 64.0, saturate(dir.y * 1.5)));
  let step = span / f32(steps);
  // A fixed pattern, so that steps do not show as rings.
  let offset = fract(52.9829189 * fract(dot(pixel, vec2f(0.06711056, 0.00583715))));
  let mu = dot(dir, params.sun);
  // Octaves of ever weaker, ever more even scattering stand in for the many bounces (Wrenninge).
  let phase = vec3f(
    mix(hg(mu, 0.8), hg(mu, -0.25), 0.3),
    mix(hg(mu, 0.4), hg(mu, -0.12), 0.3),
    mix(hg(mu, 0.2), hg(mu, -0.06), 0.3),
  );
  let mean = textureLoad(around_table, vec2u(1u, 0u), 0).rgb;
  let level = textureLoad(around_table, vec2u(0u, 0u), 0).rgb;
  let middle = origin + dir * near;
  let sun_mu = dot(normalize(middle), params.sun);
  let sunlight = sun_through(BOTTOM + 2.0, sun_mu);
  // From below: the lit ground. From above: the sky.
  let below = ALBEDO * (level + sun_through(BOTTOM, sun_mu) * max(sun_mu, 0.0) / PI);
  var weight = 0.0;
  var distance = 0.0;
  for (var i = 0; i < steps; i++) {
    let t = near + (f32(i) + offset) * step;
    let p = origin + dir * t;
    let d = cloud_density(p, 1.0 - 0.8 * smoothstep(8.0, 30.0, t));
    if d <= 0.0 {
      continue;
    }
    let h = saturate((altitude(p) - CLOUD_BOTTOM) / (CLOUD_TOP - CLOUD_BOTTOM));
    let depth = sun_depth(p);
    let direct = phase.x * exp(-depth) + 0.55 * phase.y * exp(-0.35 * depth)
      + 0.3 * phase.z * exp(-0.12 * depth);
    // Thin edges seen away from the sun are darker: little light has gathered there yet.
    let powder = 1.0 - 0.5 * exp(-d * 6.0) * saturate(0.5 - 0.5 * mu);
    let ambient = mix(below * 0.7 + mean * 0.45, mean * 1.5 + level * 0.3, smoothstep(0.0, 0.7, h));
    let source = sunlight * direct * powder * 3.6 + ambient;
    let passed = exp(-d * EXTINCTION * step);
    let part = result.through * (1.0 - passed);
    result.light += source * part;
    result.through *= passed;
    distance += t * part;
    weight += part;
    if result.through < 0.004 {
      result.through = 0.0;
      break;
    }
  }
  if weight > 0.0 {
    result.distance = distance / weight;
  }
  return result;
}

// ---- their shade on a wide land (sunland.ts) ----

@group(1) @binding(13) var<uniform> land_area: vec4f; // least x and z, side; km

// The darkest that a cloud makes the ground: never as dark as real shade, which means something in the game.
const CLOUD_SHADE = 0.55;

@compute @workgroup_size(8, 8)
fn land_clouds(@builtin(global_invocation_id) id: vec3u) {
  let xz = land_area.xy + (vec2f(id.xy) + 0.5) / vec2f(textureDimensions(table_out)) * land_area.z;
  // Low light comes from so far that it finds its way under them.
  let strength = smoothstep(0.08, 0.35, params.sun.y);
  var depth = 0.0;
  if strength > 0.0 {
    let origin = vec3f(xz.x, BOTTOM + 0.06, xz.y);
    let near = sphere_exit(origin.y, params.sun.y, BOTTOM + CLOUD_BOTTOM);
    let step = (sphere_exit(origin.y, params.sun.y, BOTTOM + CLOUD_TOP) - near) / 12.0;
    for (var i = 0; i < 12; i++) {
      depth += cloud_density(origin + params.sun * (near + (f32(i) + 0.5) * step), 0.0) * step;
    }
  }
  let through = mix(1.0, exp(-0.25 * EXTINCTION * depth), strength);
  textureStore(table_out, id.xy, vec4f(max(through, CLOUD_SHADE), 0.0, 0.0, 1.0));
}

// Under a closed layer the air is grey: only what came through the clouds lights it.
fn overcast(color: vec3f) -> vec3f {
  let grey = dot(color, vec3f(0.2126, 0.7152, 0.0722)) * vec3f(0.53, 0.53, 0.54);
  return mix(color, grey, 0.97 * params.sheet);
}

// ---- the cube ----

// The direction through a point of a face, uv from its top left (as in prefilter.wgsl).
fn cube_direction(face: u32, uv: vec2f) -> vec3f {
  let s = uv.x * 2.0 - 1.0;
  let t = uv.y * 2.0 - 1.0;
  switch face {
    case 0u: { return vec3f(1.0, -t, -s); }
    case 1u: { return vec3f(-1.0, -t, s); }
    case 2u: { return vec3f(s, 1.0, t); }
    case 3u: { return vec3f(s, -1.0, -t); }
    case 4u: { return vec3f(s, -t, 1.0); }
    default: { return vec3f(-s, -t, -1.0); }
  }
}

const RADIANCE_LIMIT = 8.0;

@compute @workgroup_size(8, 8)
fn bake(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(table_out);
  if any(id.xy >= size) {
    return;
  }
  let dir = normalize(cube_direction(face_index, (vec2f(id.xy) + 0.5) / vec2f(size)));
  var color = overcast(atmosphere(dir));
  var through = 1.0;
  let edge = sin(horizon_angle());
  if dir.y > edge {
    // Near the horizon clouds are thinner than a texel: two rows of rays per texel there.
    let rays = select(1u, 3u, dir.y < 0.14);
    var light = vec3f(0.0);
    var passed = 0.0;
    for (var i = 0u; i < rays; i++) {
      let down = (f32(i) + 0.5) / f32(rays) - 0.5;
      let uv = (vec2f(id.xy) + vec2f(0.5, 0.5 + down)) / vec2f(size);
      let ray = normalize(cube_direction(face_index, uv));
      let pixel = vec2f(id.xy) + f32(face_index) * 37.0 + f32(i) * 17.0;
      let clouds = march_clouds(ray, pixel);
      // The air in front of the clouds: what is far takes the sky's colour.
      let clear = exp(-clouds.distance / HAZE) * smoothstep(0.0, 0.03, ray.y);
      light += mix(color, color * clouds.through + clouds.light, clear);
      passed += mix(1.0, clouds.through, clear);
    }
    color = light / f32(rays);
    through = passed / f32(rays);
  } else {
    // Hazy ground: a plain lit by this sun and sky, sinking into the horizon's haze.
    let sun_up = max(params.sun.y, 0.0);
    let level = textureLoad(around_table, vec2u(0u, 0u), 0).rgb;
    let ground = ALBEDO * (sun_through(BOTTOM, params.sun.y) * sun_up / PI + level);
    let near = exp(-0.02 / max(edge - dir.y, 1e-4));
    color = mix(color, ground, near);
    through = 0.0;
  }
  textureStore(table_out, id.xy, vec4f(min(color, vec3f(RADIANCE_LIMIT)), through));
}

// ---- drawing ----

// Set for probe faces: no disk, and nothing brighter than the capture allows.
override probe: bool = false;
// Set for a flight whose low clouds stand in space (clouds.ts): the sky without them, thin ones far above.
override clear: bool = false;

// Streaks of ice at 9 km, how much there is and what it does to the light.
fn high_clouds(dir: vec3f, behind: vec3f) -> vec3f {
  if params.high <= 0.0 || dir.y <= 0.01 {
    return behind;
  }
  let at = dir.xz * (9.0 / (dir.y + 0.05)) - params.drift;
  // Combed along the wind up there.
  let along = vec2f(0.86 * at.x + 0.51 * at.y, 0.86 * at.y - 0.51 * at.x);
  let bend = sky_noise(vec3f(along * 0.021, 0.4)) - 0.5;
  let q = vec2f(along.x * 0.035, along.y * 0.085 + bend * 0.3);
  let field = sky_noise(vec3f(along * 0.012, 0.8));
  let fibres = sky_noise(vec3f(q, 0.2)) * 0.55 + sky_noise(vec3f(q * vec2f(1.9, 2.7), 0.6)) * 0.3
    + sky_noise(vec3f(q * vec2f(3.3, 7.3), 0.1)) * 0.15;
  let amount = smoothstep(0.64 - 0.4 * params.high, 1.1 - 0.4 * params.high, 0.5 * fibres + 0.5 * field);
  let thick = amount * 0.55 * smoothstep(0.01, 0.14, dir.y);
  let mu = dot(dir, params.sun);
  let light = sun_through(BOTTOM + 9.0, params.sun.y) * (0.35 * hg(mu, 0.75) + 0.09)
    + textureLoad(around_table, vec2u(1u, 0u), 0).rgb * 0.8;
  return mix(behind, light, thick);
}

const DISK_RADIUS = 0.0047;
const DISK_LIMIT = 2000.0;
const PROBE_LIMIT = 8.0;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return fullscreen(i).position;
}

// The face a direction lands on, and where on it.
fn cube_uv(d: vec3f) -> vec3f {
  let a = abs(d);
  if a.x >= a.y && a.x >= a.z {
    let face = select(1.0, 0.0, d.x > 0.0);
    return vec3f(vec2f(select(d.z, -d.z, d.x > 0.0), -d.y) / a.x * 0.5 + 0.5, face);
  }
  if a.y >= a.z {
    let face = select(3.0, 2.0, d.y > 0.0);
    return vec3f(vec2f(d.x, select(-d.z, d.z, d.y > 0.0)) / a.y * 0.5 + 0.5, face);
  }
  let face = select(5.0, 4.0, d.z > 0.0);
  return vec3f(vec2f(select(-d.x, d.x, d.z > 0.0), -d.y) / a.z * 0.5 + 0.5, face);
}

fn tap(face: u32, uv: vec2f) -> vec4f {
  return textureSampleLevel(visible, linear_clamp, cube_direction(face, uv), 0.0);
}

// Catmull-Rom in five bilinear taps on the face; taps past its edge land on the neighbour. Weighted
// as x / (1 + x): a bright edge then cannot ring black into the pixels beside it.
fn sharp_sample(d: vec3f) -> vec4f {
  let at = cube_uv(d);
  let face = u32(at.z);
  let size = f32(textureDimensions(visible).x);
  let centre = floor(at.xy * size - 0.5) + 0.5;
  let f = at.xy * size - centre;
  let w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  let w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  let w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  let w3 = f * f * (-0.5 + 0.5 * f);
  let w12 = w1 + w2;
  let a = (centre - 1.0) / size;
  let b = (centre + w2 / w12) / size;
  let c = (centre + 2.0) / size;
  let weights = array<f32, 5>(w12.x * w12.y, w12.x * w0.y, w0.x * w12.y, w3.x * w12.y, w12.x * w3.y);
  let taps = array<vec2f, 5>(b, vec2f(b.x, a.y), vec2f(a.x, b.y), vec2f(c.x, b.y), vec2f(b.x, c.y));
  var sum = vec4f(0.0);
  var total = 0.0;
  for (var i = 0; i < 5; i++) {
    let t = tap(face, taps[i]);
    sum += vec4f(t.rgb / (1.0 + max(t.r, max(t.g, t.b))), t.a) * weights[i];
    total += weights[i];
  }
  let mean = max(sum / total, vec4f(0.0));
  return vec4f(mean.rgb / max(1.0 - max(mean.r, max(mean.g, mean.b)), 0.1), min(mean.a, 1.0));
}

fn sun_disk(dir: vec3f) -> vec3f {
  // For small angles the chord is the angle.
  let angle = length(dir - day.sun_direction);
  let soft = max(fwidth(angle), 1e-5);
  let cover = saturate((DISK_RADIUS - angle) / soft + 0.5);
  if cover <= 0.0 {
    return vec3f(0.0);
  }
  let q = min(angle / DISK_RADIUS, 1.0);
  let limb = 1.0 - 0.6 * (1.0 - sqrt(1.0 - q * q));
  var radiance = day.sun_color / (PI * DISK_RADIUS * DISK_RADIUS);
  radiance *= min(1.0, DISK_LIMIT / max(max(radiance.r, radiance.g), max(radiance.b, 1e-4)));
  return radiance * limb * cover;
}

// ---- night ----

// Hemi-octahedral: the upper hemisphere on the square -1..1, without seams.
fn star_uv(d: vec3f) -> vec2f {
  let p = d.xz / (abs(d.x) + abs(d.y) + abs(d.z));
  return vec2f(p.x + p.y, p.y - p.x);
}
fn star_direction(uv: vec2f) -> vec3f {
  let p = vec2f(uv.x - uv.y, uv.x + uv.y) * 0.5;
  return vec3f(p.x, 1.0 - abs(p.x) - abs(p.y), p.y);
}

// Black bodies from orange to blue-white, more of the hot ones among those seen.
fn star_colour(t: f32) -> vec3f {
  let warm = mix(vec3f(1.45, 0.88, 0.5), vec3f(1.05, 1.0, 0.92), smoothstep(0.0, 0.45, t));
  return mix(warm, vec3f(0.72, 0.87, 1.4), smoothstep(0.5, 1.0, t));
}

// A power law, as of real stars: ten times brighter is thirty times rarer. Its mean is 2.7.
const STAR_CAP = 40.0;
const STAR_MEAN = 2.7;

// One magnitude class: a star at most in each cell of 1 / `cells` of the square, `flux` (radiance
// times solid angle) the faintest, drawn as a Gaussian of `sigma` radians: the pixel's footprint, so
// that the energy stays whatever the resolution. Cells too small for that show their mean.
fn stars(dir: vec3f, cells: f32, flux: f32, sigma: f32, halo: f32, seed: u32) -> vec3f {
  let resolved = 1.0 - smoothstep(0.22, 0.45, sigma * cells);
  let mean = vec3f(0.385 * cells * cells * flux * STAR_MEAN);
  if resolved <= 0.0 {
    return mean;
  }
  let at = star_uv(dir) * cells;
  let first = floor(at - 0.5);
  var sum = vec3f(0.0);
  for (var i = 0u; i < 4u; i++) {
    let cell = first + vec2f(f32(i & 1u), f32(i >> 1u));
    let key = vec3u(vec2u(vec2i(cell) + 4096), seed);
    let h = hash3(key, seed);
    let p = star_direction((cell + h.xy) / cells);
    let r = length(p);
    // Fewer where the cells cover less sky: evenly many per solid angle.
    if h.z * r * r * r > 0.19245 || any(abs(cell + 0.5) > vec2f(cells)) {
      continue;
    }
    let offset = dir - p / r;
    let d2 = dot(offset, offset) / (sigma * sigma);
    let kind = hash3(key, seed + 101u);
    let power = flux * min(pow(max(kind.x, 1e-6), -0.6667), STAR_CAP);
    var shine = exp(-0.5 * d2);
    // A little light scattered around the brightest.
    shine += halo * smoothstep(6.0, 30.0, power / flux) * exp(-d2 / 18.0) / 9.0;
    sum += star_colour(kind.y) * (power * shine / (2.0 * PI * sigma * sigma));
  }
  return mix(mean, sum, resolved);
}

fn sky_noise(p: vec3f) -> f32 {
  return textureSampleLevel(detail_noise, tiled, p, 0.0).g;
}
// About 0..1 around 0.5.
fn sky_fbm(p: vec3f) -> f32 {
  return sky_noise(p) * 0.5 + sky_noise(p * 2.13 + 0.37) * 0.27
    + sky_noise(p * 4.71 + 0.71) * 0.15 + sky_noise(p * 10.3 + 0.13) * 0.08;
}

// The galaxy's middle, low in the north, and the pole of its plane.
const GALAXY_CORE = vec3f(0.1961, 0.4118, -0.8899);
const GALAXY_POLE = vec3f(0.8137, 0.4347, 0.3805);

struct Galaxy {
  light: vec3f,
  crowd: f32, // how many times more stars than elsewhere
}

fn milky_way(dir: vec3f, pixel: f32) -> Galaxy {
  let along = cross(GALAXY_POLE, GALAXY_CORE);
  let x = dot(dir, GALAXY_CORE);
  let y = dot(dir, along);
  let z = dot(dir, GALAXY_POLE);
  let lon = atan2(y, x);
  let q = vec3f(x, y, z * 2.2);
  // The band wanders and frays.
  let lat = z + (sky_fbm(q * 0.45) - 0.5) * 0.2;
  let bulge = exp(-lon * lon / 0.3) * exp(-lat * lat / 0.035);
  let width = 0.13 + 0.07 * exp(-lon * lon / 0.6);
  let disk = exp(-lat * lat / (width * width)) * (0.3 + 0.7 * exp(-lon * lon / 2.0));
  if disk + bulge < 0.004 {
    return Galaxy(vec3f(0.0), 1.0);
  }
  let clumps = smoothstep(0.3, 0.72, sky_fbm(q * 1.1 + 3.7));
  // Dust: a torn rift along the middle and smaller dark clouds beside it.
  let rift = lat - 0.012 + (sky_fbm(q * 1.7 + 9.1) - 0.5) * 0.17;
  let torn = sky_fbm(q * 3.1 + 5.3);
  let dust = max(
    exp(-rift * rift / 0.0016) * smoothstep(0.32, 0.56, torn),
    exp(-lat * lat / 0.012) * smoothstep(0.52, 0.7, torn),
  );
  let glow = (disk * (0.25 + 1.5 * clumps) + 1.3 * bulge * (0.6 + 0.8 * clumps));
  // Unresolved stars: grain, fading where it is finer than pixels.
  let grain = 1.0 + (sky_noise(dir * 37.0) - 0.5) * 1.1 * (1.0 - smoothstep(0.0012, 0.004, pixel));
  let tint = mix(vec3f(0.78, 0.9, 1.2), vec3f(1.2, 0.98, 0.72), saturate(bulge * 1.3));
  // Dust reddens what it lets through.
  let passed = exp(-dust * vec3f(1.6, 2.0, 2.5));
  return Galaxy(tint * passed * (glow * grain * 0.02), 1.0 + 2.5 * glow * passed.g);
}

const MOON_RADIUS = 0.0141; // three times the sun's: larger than life
const MOON_RADIANCE = 0.85;

fn moon_crater(n: vec3f, at: vec3f, size: f32, rays: f32) -> f32 {
  let offset = n - at;
  let d = length(offset);
  let around = atan2(offset.y, offset.x);
  let ray = sky_noise(vec3f(around * 0.6, 0.3, at.x));
  return 0.5 * exp(-d * d / (size * size))
    + rays * smoothstep(0.45, 0.75, ray) * exp(-d * 2.5);
}

// Radiance and cover of the moon's disk. Lunar dust scatters back: no limb darkening.
fn moon_disk(dir: vec3f, soft: f32) -> vec4f {
  let toward = day.sun_direction;
  let angle = length(dir - toward);
  let cover = saturate((MOON_RADIUS - angle) / soft + 0.5);
  if cover <= 0.0 {
    return vec4f(0.0);
  }
  let right = normalize(cross(toward, vec3f(0.0, 1.0, 0.0)));
  var p = vec2f(dot(dir, right), dot(dir, cross(right, toward))) / MOON_RADIUS;
  p /= max(length(p), 1.0);
  let n = vec3f(p, sqrt(max(1.0 - dot(p, p), 0.0)));
  let seas = smoothstep(0.47, 0.6, sky_fbm(n * 0.17 + 0.62) + 0.06 * (n.y - n.x));
  var albedo = mix(1.0, 0.26, seas) * (0.72 + 0.56 * sky_fbm(n * 0.8 + 0.2));
  albedo += moon_crater(n, vec3f(-0.15, -0.69, 0.71), 0.07, 0.45)
    + moon_crater(n, vec3f(-0.47, 0.17, 0.87), 0.05, 0.2);
  // Nearly full: a narrow dusk along the left.
  let lit = smoothstep(-0.04, 0.3, dot(n, vec3f(0.4698, 0.171, 0.866)));
  let colour = vec3f(1.04, 1.0, 0.93);
  return vec4f(colour * (albedo * mix(0.015, 1.0, lit) * MOON_RADIANCE), cover);
}

// Added to the sky where it is night; `through` is what the clouds let through.
fn night_sky(dir: vec3f, through: f32) -> vec3f {
  // Before any branch on the direction: derivatives want uniform control flow.
  let pixel = max(length(fwidth(dir)) * 0.7, 1e-5);
  if dir.y <= 0.0 {
    return vec3f(0.0);
  }
  let moon = moon_disk(dir, pixel);
  let angle = length(dir - day.sun_direction);
  let aureole = vec3f(0.8, 0.9, 1.1) * (0.055 * exp(-angle / 0.025) + 0.007 * exp(-angle / 0.16));
  let galaxy = milky_way(dir, pixel);
  // Airglow: the sky of a long exposure is deep blue, not black.
  let low = 1.0 - dir.y;
  let glow = vec3f(0.005, 0.0085, 0.016) * (0.8 + 1.4 * low * low * low);
  let sigma = max(pixel * 0.55, 0.0004);
  // Over a city only the brightest stars are left.
  let dark = 1.0 - day.glow;
  var light = stars(dir, 18.0, 1.6e-6, sigma, 0.8, 1u) * (0.12 + 0.88 * dark)
    + stars(dir, 60.0, 2.4e-7, sigma, 0.0, 2u) * mix(1.0, galaxy.crowd, 0.5) * dark
    + stars(dir, 170.0, 5.0e-8, sigma, 0.0, 3u) * galaxy.crowd * dark;
  light = mix(light + galaxy.light * dark + glow, moon.rgb, moon.a) + aureole;
  // Moonlit cloud, a shade darker than the clear sky and silvered near the moon.
  let cloud = vec3f(0.0042, 0.0062, 0.0105) + aureole * 0.6;
  // Thick air near the horizon takes it away.
  let clear = exp(-0.09 / max(dir.y, 0.01)) * smoothstep(0.0, 0.03, dir.y);
  return mix(cloud, light, through) * (clear * day.night);
}

@fragment
fn fs(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let ndc = position.xy / g.resolution * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0);
  let dir = normalize((g.inv_view_proj * vec4f(ndc, 0.0, 1.0)).xyz);
  if probe {
    let light = textureSampleLevel(visible, linear_clamp, dir, 0.0).rgb * day.sky;
    return vec4f(min(light, vec3f(PROBE_LIMIT)), 1.0);
  }
  // Fine noise bends the lookup by a texel or so: cloud edges stay ragged when the cube is magnified.
  let size = f32(textureDimensions(visible).x);
  let wide = textureSampleLevel(detail_noise, tiled, dir * 11.0, 0.0).gba - 0.5;
  let small = textureSampleLevel(detail_noise, tiled, dir * 29.0, 0.0).gba - 0.5;
  let bent = normalize(dir + (wide * 5.0 + small * 2.2) / size * smoothstep(0.02, 0.2, dir.y));
  var sample: vec4f;
  if clear {
    sample = vec4f(overcast(high_clouds(dir, atmosphere(dir))), 1.0);
  } else {
    sample = sharp_sample(bent);
  }
  var color = sample.rgb * day.sky;
  if day.glow > 0.0 {
    let low = 1.0 - max(dir.y, 0.0);
    let dome = mix(4.5, 2.6, day.vista) * day.dome * pow(low, 13.0);
    color += city_glow() * (day.glow * (0.16 + 0.84 * pow(low, 7.0) + dome));
  }
  if day.night > 0.0 {
    // The sun is the moon then: `night_sky` draws it.
    color += night_sky(dir, sample.a);
  } else if day.sun_on != 0.0 {
    color += sun_disk(dir) * sample.a;
  }
  if day.vista > 0.0 {
    let through = haze_before_sky(dir);
    color = color * through + haze_light(dir) * (1.0 - through);
  }
  return vec4f(color, 1.0);
}
