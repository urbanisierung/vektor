// What lies at a place of a race track, for the ground and for what grows beside it. Places: `s` metres along the road, `d` metres
// right of its middle, `beyond` metres outside its edge. After common.wgsl and the helpers of surface.wgsl.
struct Track {
  length: f32,
  kerb: f32, // metres across
  line: f32,
  reach: f32, // metres beyond the edge that `cover` knows
  layers: vec4f, // asphalt, gravel, grass, concrete
  repeats: vec4f,
  grass: vec3f,
  seed: f32,
  gravel: vec3f,
  zoom: f32, // turfplan.ts
  kerb_a: vec3f,
  most: f32, // blades: BladePlan
  kerb_b: vec3f,
  full: f32,
  paint_a: vec3f,
  blades: f32, // their reach
  paint_b: vec3f,
  guide: f32,
  grid: vec4f, // first, step, metres from the middle, side of the first
  own_s: f32,
  own_speed: f32,
  places: f32,
  spare: f32,
  // Along the road, a word each: water beside the ideal line, water on it, rubber laid down in this race, loose rubber.
  state: array<vec4u, 64>,
}
const STATES = 256;
@group(1) @binding(0) var<uniform> track: Track;
// Along the road; rows: half widths and kerb heights left and right, then the ideal line: d, speed, braking 0..1, curvature.
@group(1) @binding(1) var fact_map: texture_2d<f32>;
// Shares of asphalt, gravel, painted asphalt and concrete, the rest is grass. Upper half: left of the road. Softened: an edge is where a share is a half.
@group(1) @binding(2) var cover_map: texture_2d<f32>;
@group(1) @binding(3) var around_clamped: sampler; // repeats along the road only

override lean: bool = false;
var<private> shine: f32 = 1.0; // of every mirror image, see turf.ts

const WHITE = vec3f(0.7, 0.7, 0.67);
const SOIL = vec3f(0.115, 0.078, 0.046);

fn fact(s: f32, row: i32) -> vec4f {
  let n = i32(textureDimensions(fact_map).x);
  let x = fract(s / track.length) * f32(n);
  let i = min(i32(x), n - 1);
  return mix(textureLoad(fact_map, vec2i(i, row), 0), textureLoad(fact_map, vec2i((i + 1) % n, row), 0), fract(x));
}
fn cover_at(s: f32, beyond: f32, right: bool) -> vec4f {
  let half_texel = 0.5 / f32(textureDimensions(cover_map).y);
  let v = clamp(0.5 * beyond / track.reach, half_texel, 0.5 - half_texel);
  return textureSampleLevel(cover_map, around_clamped, vec2f(s / track.length, v + select(0.0, 0.5, right)), 0.0);
}
fn state_at(s: f32) -> vec4f {
  let x = fract(s / track.length - 0.5 / f32(STATES)) * f32(STATES);
  let i = min(i32(x), STATES - 1);
  let k = (i + 1) % STATES;
  return mix(unpack4x8unorm(track.state[i / 4][i % 4]), unpack4x8unorm(track.state[k / 4][k % 4]), fract(x));
}

// Share of a pixel `wide` around x that lies within +-half: thin lines fade and never break.
fn band(x: f32, half: f32, wide: f32) -> f32 {
  let w = max(wide, 0.002);
  return saturate((min(x + 0.5 * w, half) - max(x - 0.5 * w, -half)) / w);
}
fn within(x: f32, wide: f32) -> f32 { // x > 0
  return saturate(x / max(wide, 0.002) + 0.5);
}
fn random(a: i32, b: i32) -> f32 {
  return hash2(vec2i(a, b) + i32(track.seed));
}
// Away from the smallest pixels: 1 where something `size` metres large can be seen, 0 where it would only sparkle.
fn seen(size: f32, foot: f32) -> f32 {
  return 1.0 - smoothstep(0.25 * size, 0.7 * size, foot);
}

// The grass in the mean: fed better here than there, mown along the road, dry and yellow where it is poor.
fn grass_color(xz: vec2f, beyond: f32) -> vec3f {
  let broad = noise(xz / 23.0);
  let middle = noise(xz / 5.1 + 21.0);
  let small = noise(xz / 1.1 + 9.0);
  // Straw between the green where the ground is dry, clover in darker patches.
  let dry = smoothstep(0.42, 0.8, 0.45 * broad + 0.35 * middle + 0.2 * small + 0.08);
  let lush = smoothstep(0.55, 0.75, 0.6 * noise(xz / 7.7 + 50.0) + 0.4 * small);
  var c = track.grass * mix(vec3f(1.0), vec3f(2.0, 1.45, 1.75), dry);
  c = mix(c, track.grass * vec3f(0.62, 0.8, 0.8), 0.6 * lush * (1.0 - dry));
  let mown = clamp((abs(fract(beyond / 5.6) - 0.5) - 0.25) * 22.0, -1.0, 1.0);
  return c * (1.0 + 0.1 * mown) * (0.78 + 0.44 * small);
}
// How torn it is, 0..1: beside kerbs and hard edges, most where cars run wide.
fn torn_at(xz: vec2f, beyond: f32, hard: f32, load: f32) -> f32 {
  let rough = noise(xz * 1.7) * 0.6 + noise(xz * 5.3 + 3.0) * 0.4;
  let near = smoothstep(0.06, 0.46, hard) * (0.62 + 0.5 * load);
  return smoothstep(0.42, 0.66, near * 0.75 + 0.5 * (rough - 0.28));
}
// What is left of a mirror image over something that hides itself for an eye that looks along it.
fn low_down(from_eye: vec3f) -> f32 {
  return mix(0.15, 1.0, smoothstep(0.06, 0.45, abs(from_eye.y)));
}
fn blades_at(world: vec3f) -> f32 {
  if track.blades <= 0.0 {
    return 0.0;
  }
  return 1.0 - smoothstep(0.55, 0.98, distance(world, g.camera) / (track.zoom * track.blades));
}
