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

// Light access. ws/render replaces the bodies (clusters, shadows); the signatures stay, so fog and
// particles written against these get both for free.
struct LightList {
  offset: u32,
  count: u32,
}
// Lights that can reach world position p.
fn lights_near(p: vec3f) -> LightList {
  return LightList(0u, g.light_count);
}
// Index into `lights` of the i-th entry of a list.
fn light_index(list: LightList, i: u32) -> u32 {
  return list.offset + i;
}

struct LightSample {
  to_light: vec3f, // unit
  radiance: vec3f, // attenuated and shadowed, without the cosine
}
fn sample_light(index: u32, p: vec3f) -> LightSample {
  let light = lights[index];
  var at = light.position;
  if light.kind > 1.5 {
    at += light.direction * clamp(dot(p - at, light.direction), -light.shape, light.shape);
  }
  let to = at - p;
  let d2 = max(dot(to, to), 1e-4);
  let l = to / sqrt(d2);
  let edge = saturate(1.0 - pow(d2 / (light.range * light.range), 2.0));
  var power = edge * edge / max(d2, 0.01);
  if light.kind == 1.0 {
    power *= smoothstep(light.shape, light.cos_inner, dot(-l, light.direction));
  }
  return LightSample(l, light.color * power);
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
