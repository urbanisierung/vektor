// Prepended to every shader. Group 0 is global; features use groups 1 to 3.
struct Globals {
  // proj, view_proj and inv_view_proj include this frame's sub-pixel `jitter`; prev_view_proj is last
  // frame's without it. jitter is in UV units (y down), zero without TAA. The velocity target holds
  // (current uv - jitter) - previous uv.
  view: mat4x4f,
  proj: mat4x4f,
  view_proj: mat4x4f,
  inv_view_proj: mat4x4f,
  prev_view_proj: mat4x4f,
  camera: vec3f,
  time: f32,
  resolution: vec2f,
  jitter: vec2f,
  ambient: vec3f,
  exposure: f32,
  fog_color: vec3f,
  fog_density: f32,
  light_count: u32,
  frame: u32,
  wetness: f32,
  rain: f32,
  near: f32,
  dt: f32,
  grid_min: vec3f, // world-space light grid, see lights_near
  grid_cell: vec3f,
}

struct Light {
  position: vec3f,
  range: f32,
  color: vec3f,
  kind: f32, // 0 point, 1 spot, 2 tube
  direction: vec3f,
  shape: f32, // spot: cos(outer), tube: half length
  cos_inner: f32,
  shadow: f32,
  pad: vec2f,
}

@group(0) @binding(0) var<uniform> g: Globals;
@group(0) @binding(1) var<storage, read> lights: array<Light>;
@group(0) @binding(2) var linear_clamp: sampler;
// The light grid: GRID cells from grid_min, each a count followed by CELL_LIGHTS light indices.
@group(0) @binding(3) var<storage, read> light_cells: array<u32>;

const GRID = vec3u(32u, 8u, 32u);
const CELL_LIGHTS = 128u;

const PI = 3.14159265359;

// Reversed infinite depth to view distance along -Z.
fn view_distance(depth: f32) -> f32 {
  return g.near / max(depth, 1e-7);
}

fn world_from_depth(uv: vec2f, depth: f32) -> vec3f {
  let ndc = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth, 1.0);
  let p = g.inv_view_proj * ndc;
  return p.xyz / p.w;
}

// Triangle covering the screen; uv (0,0) is top left.
struct Fullscreen {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
}
fn fullscreen(i: u32) -> Fullscreen {
  let uv = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Fullscreen(vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0), uv);
}

// Light access. Fog and particles written against these get the grid (and later shadows) for free.
struct LightList {
  offset: u32,
  count: u32,
}
// Lights that can reach world position p. Nothing reaches beyond the grid.
fn lights_near(p: vec3f) -> LightList {
  let q = floor((p - g.grid_min) / g.grid_cell);
  if any(q < vec3f(0.0)) || any(q >= vec3f(GRID)) {
    return LightList(0u, 0u);
  }
  let c = vec3u(q);
  let at = (c.x + GRID.x * (c.y + GRID.y * c.z)) * (CELL_LIGHTS + 1u);
  return LightList(at + 1u, light_cells[at]);
}
// Index into `lights` of the i-th entry of a list.
fn light_index(list: LightList, i: u32) -> u32 {
  return light_cells[list.offset + i];
}

// Closest a point can come to a tube's axis as far as its brightness goes.
const TUBE_CORE = 0.05;

// The irradiance vector of a uniform line light: the integral of (q - p) / |q - p|^3 over the segment
// from p + a along `axis`, divided by its length, so that far away it equals a point light.
// lights.test.ts holds a copy.
fn line_irradiance(a: vec3f, axis: vec3f, len: f32) -> vec3f {
  let x0 = dot(a, axis);
  let x1 = x0 + len;
  let w = a - axis * x0;
  let h2 = max(dot(w, w), TUBE_CORE * TUBE_CORE);
  let r0 = sqrt(x0 * x0 + h2);
  let r1 = sqrt(x1 * x1 + h2);
  let sum = x0 + x1;
  var across: f32;
  if x0 * x1 > 0.0 {
    // Beyond an end the plain form cancels away in f32.
    across = sum / (r0 * r1 * (x1 * r0 + x0 * r1));
  } else {
    across = (x1 / r1 - x0 / r0) / (h2 * len);
  }
  return w * across + axis * (sum / (r0 * r1 * (r0 + r1)));
}

// Takes a light to zero at its range without a visible edge.
fn range_window(d2: f32, range: f32) -> f32 {
  let q = d2 / (range * range);
  let edge = saturate(1.0 - q * q);
  return edge * edge;
}

struct LightSample {
  to_light: vec3f, // unit
  radiance: vec3f, // attenuated and shadowed, without the cosine
  falloff: f32, // the distance term inside radiance: 1 / d^2, or the tube's integral
}
fn sample_light(index: u32, p: vec3f) -> LightSample {
  let light = lights[index];
  var to = light.position - p;
  if light.kind > 1.5 {
    let a = to - light.direction * light.shape;
    let len = max(2.0 * light.shape, 1e-3);
    let sum = line_irradiance(a, light.direction, len);
    let falloff = max(length(sum), 1e-6);
    to = a + light.direction * clamp(-dot(a, light.direction), 0.0, len);
    let power = falloff * range_window(dot(to, to), light.range);
    return LightSample(sum / falloff, light.color * power, falloff);
  }
  let d2 = max(dot(to, to), 1e-4);
  let l = to / sqrt(d2);
  let falloff = 1.0 / max(d2, 0.01);
  var power = range_window(d2, light.range) * falloff;
  if light.kind == 1.0 {
    power *= smoothstep(light.shape, light.cos_inner, dot(-l, light.direction));
  }
  return LightSample(l, light.color * power, falloff);
}

// The fog volume (`targets.fog`) covers view distances FOG_NEAR to FOG_FAR, finer up close.
const FOG_NEAR = 0.5;
const FOG_FAR = 120.0;
// Fog between the camera and a point `distance` metres along -Z: scattered light, swallowed part.
// Over a surface: color * (1 - fog.a) + fog.rgb. Premultiplied: color.rgb * (1 - fog.a) + fog.rgb * color.a.
fn fog_at(volume: texture_3d<f32>, uv: vec2f, distance: f32) -> vec4f {
  let slices = f32(textureDimensions(volume).z);
  let s = log(max(distance, FOG_NEAR) / FOG_NEAR) / log(FOG_FAR / FOG_NEAR);
  let fog = textureSampleLevel(volume, linear_clamp, vec3f(uv, s - 0.5 / slices), 0.0);
  return fog * saturate(distance / FOG_NEAR);
}
