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
  mirror: vec4f, // bounds of the mirror floor: min xz, max xz
  mirror_height: f32,
  mirror_on: f32, // 0: no mirror image this frame
  fog_far: f32, // where the fog volume ends indoors, 0 for FOG_FAR
  lamps: f32, // 0 day, 1 night: Environment.lamps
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
  unseen: f32, // nonzero: reaches nothing that is drawn, and stays out of the grid
  no_air: f32, // nonzero: lights surfaces, not the fog
}

@group(0) @binding(0) var<uniform> g: Globals;
@group(0) @binding(1) var<storage, read> lights: array<Light>;
@group(0) @binding(2) var linear_clamp: sampler;
// The light grid: GRID cells from grid_min, each a count followed by CELL_LIGHTS light indices, four to a word.
@group(0) @binding(3) var<storage, read> light_cells: array<u32>;
// Shadows (shadows.ts). A tile is x | y << 16 in texels; size 0 means no map.
struct ShadowSlot {
  static_size: f32,
  dynamic_size: f32,
  near: f32,
  scale: f32, // spot: 1 / tan(outer), one tile; 0: a cube of six
  tiles: array<vec4u, 3>, // six static ones, then six dynamic ones
}
struct Shadows {
  cover_min: vec3f, // the box the rain cover was drawn over
  taps: u32, // of the soft shadows' filter; 1: cheapest filtering
  cover_size: vec3f,
  search: u32, // taps of the soft shadows' blocker search
  slots: array<ShadowSlot, 256>,
}
@group(0) @binding(4) var<uniform> shadows: Shadows;
@group(0) @binding(5) var static_shadows: texture_depth_2d; // reversed, back faces of static casters
@group(0) @binding(6) var dynamic_shadows: texture_depth_2d;
@group(0) @binding(7) var shadow_sampler: sampler_comparison;
@group(0) @binding(8) var rain_cover: texture_depth_2d; // height above cover_min, seen from above
// For each NEAREST_BLOCK square of dynamic_shadows, the nearest caster in it and its eight neighbours.
@group(0) @binding(9) var dynamic_nearest: texture_2d<f32>;
// Larger than the widest filter below, so that one load covers every tap.
const NEAREST_BLOCK = 16u;

fn shadow_tile(index: u32, i: u32) -> u32 {
  return shadows.slots[index].tiles[i / 4u][i % 4u];
}

const GRID = vec3u(32u, 16u, 32u);
const CELL_LIGHTS = 128u;
const CELL_WORDS = 1u + CELL_LIGHTS / 4u;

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
  let at = (c.x + GRID.x * (c.y + GRID.y * c.z)) * CELL_WORDS;
  return LightList(at + 1u, light_cells[at]);
}
// Index into `lights` of the i-th entry of a list.
fn light_index(list: LightList, i: u32) -> u32 {
  return extractBits(light_cells[list.offset + (i >> 2u)], (i & 3u) * 8u, 8u);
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
fn unshadowed_light(index: u32, p: vec3f) -> LightSample {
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

// Cube faces +X, -X, +Y, -Y, +Z, -Z (shadowplan.ts), right x up = -forward.
const FACE_RIGHT = array<vec3f, 6>(
  vec3f(0.0, 0.0, 1.0), vec3f(0.0, 0.0, -1.0), vec3f(1.0, 0.0, 0.0),
  vec3f(1.0, 0.0, 0.0), vec3f(-1.0, 0.0, 0.0), vec3f(1.0, 0.0, 0.0),
);
const FACE_UP = array<vec3f, 6>(
  vec3f(0.0, 1.0, 0.0), vec3f(0.0, 1.0, 0.0), vec3f(0.0, 0.0, 1.0),
  vec3f(0.0, 0.0, -1.0), vec3f(0.0, 1.0, 0.0), vec3f(0.0, 1.0, 0.0),
);

struct ShadowPoint {
  uv: vec2f, // within the tile
  z: f32, // distance along the map's axis
  face: u32,
  scale: f32, // tile units per tangent, times two
}
// Where p lands in a map of `size` texels of the light.
fn shadow_point(light: Light, spot_scale: f32, size: f32, p: vec3f) -> ShadowPoint {
  let v = p - light.position;
  let guard = 1.0 - 4.0 / size;
  var right: vec3f;
  var up: vec3f;
  var z: f32;
  var face = 0u;
  var scale = guard;
  if spot_scale == 0.0 {
    let a = abs(v);
    if a.x >= a.y && a.x >= a.z {
      face = select(1u, 0u, v.x >= 0.0);
      z = a.x;
    } else if a.y >= a.z {
      face = select(3u, 2u, v.y >= 0.0);
      z = a.y;
    } else {
      face = select(5u, 4u, v.z >= 0.0);
      z = a.z;
    }
    right = FACE_RIGHT[face];
    up = FACE_UP[face];
  } else {
    let forward = normalize(light.direction);
    let helper = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0), abs(forward.y) < 0.99);
    right = normalize(cross(forward, helper));
    up = cross(right, forward);
    z = dot(v, forward);
    scale *= spot_scale;
  }
  let q = vec2f(dot(v, right), -dot(v, up)) / max(z, 1e-4);
  return ShadowPoint(0.5 + 0.5 * scale * q, z, face, scale);
}
fn outside_map(q: ShadowPoint, near: f32) -> bool {
  return q.z <= near || any(q.uv < vec2f(0.0)) || any(q.uv > vec2f(1.0));
}

// Atlas coordinates of a tap, kept inside the tile.
fn tile_uv(tile: u32, size: f32, uv: vec2f, side: f32) -> vec2f {
  let at = clamp(uv * size, vec2f(0.5), vec2f(size - 0.5));
  return (vec2f(f32(tile & 0xffffu), f32(tile >> 16u)) + at) / side;
}
// Moves a surface point off itself by about one texel, more at grazing angles.
fn shadow_offset(
  light: Light,
  p: vec3f,
  normal: vec3f,
  to_light: vec3f,
  size: f32,
  most: f32,
) -> vec3f {
  // A 90 degree map's texel; narrower spots have smaller ones.
  let texel = 2.0 * distance(light.position, p) / size;
  let slant = 1.0 - saturate(dot(normal, to_light));
  return p + normal * min(texel * (0.5 + slant), most);
}

fn static_shadow(index: u32, light: Light, p: vec3f, normal: vec3f, to_light: vec3f) -> f32 {
  let size = shadows.slots[index].static_size;
  if size == 0.0 {
    return 1.0;
  }
  let near = shadows.slots[index].near;
  let spot = shadows.slots[index].scale;
  let at_texel = shadow_offset(light, p, normal, to_light, size, 0.15);
  let q = shadow_point(light, spot, size, at_texel);
  if outside_map(q, near) {
    return 1.0;
  }
  let tile = shadow_tile(index, q.face);
  let side = f32(textureDimensions(static_shadows).x);
  let reference = near / max(q.z - 0.03, near);
  if shadows.taps <= 1u || all(normal == vec3f(0.0)) {
    let at = tile_uv(tile, size, q.uv, side);
    return textureSampleCompareLevel(static_shadows, shadow_sampler, at, reference);
  }
  // Two opposite corners first: where they agree on fully lit or dark, the other two would as well.
  let o = 0.6 / size;
  var lit = textureSampleCompareLevel(static_shadows, shadow_sampler,
      tile_uv(tile, size, q.uv - o, side), reference)
    + textureSampleCompareLevel(static_shadows, shadow_sampler,
      tile_uv(tile, size, q.uv + o, side), reference);
  if lit == 0.0 || lit == 2.0 {
    return 0.5 * lit;
  }
  let across = vec2f(o, -o);
  lit += textureSampleCompareLevel(static_shadows, shadow_sampler,
      tile_uv(tile, size, q.uv - across, side), reference)
    + textureSampleCompareLevel(static_shadows, shadow_sampler,
      tile_uv(tile, size, q.uv + across, side), reference);
  return 0.25 * lit;
}

// Turns the taps' disc per pixel and frame (interleaved gradient noise, Jimenez).
fn shadow_rotation(p: vec3f) -> f32 {
  let clip = g.view_proj * vec4f(p, 1.0);
  let pixel = (clip.xy / max(clip.w, 1e-3) * vec2f(0.5, -0.5) + 0.5) * g.resolution
    + 5.588238 * f32(g.frame % 64u);
  return 2.0 * PI * fract(52.9829189 * fract(dot(pixel, vec2f(0.06711056, 0.00583715))));
}
fn disc(i: u32, count: u32, turn: f32) -> vec2f {
  let angle = f32(i) * 2.39996323 + turn;
  return sqrt((f32(i) + 0.5) / f32(count)) * vec2f(cos(angle), sin(angle));
}

// Penumbra as wide as the lamp's size and the distances make it (PCSS).
fn dynamic_shadow(index: u32, light: Light, p: vec3f, normal: vec3f, to_light: vec3f) -> f32 {
  let size = shadows.slots[index].dynamic_size;
  if size == 0.0 {
    return 1.0;
  }
  let near = shadows.slots[index].near;
  let spot = shadows.slots[index].scale;
  let at_texel = shadow_offset(light, p, normal, to_light, size, 0.02);
  let q = shadow_point(light, spot, size, at_texel);
  if outside_map(q, near) {
    return 1.0;
  }
  let tile = shadow_tile(index, q.face + 6u);
  let side = f32(textureDimensions(dynamic_shadows).x);
  // Far out one step of the 16 bit map is longer than the fixed bias.
  let reference = near / max(q.z - max(0.015, q.z * q.z / (near * 65535.0)), near);
  // Nothing around is nearer than the receiver: every tap would pass.
  let block = vec2u(tile_uv(tile, size, q.uv, side) * side) / NEAREST_BLOCK;
  if textureLoad(dynamic_nearest, block, 0).r <= reference {
    return 1.0;
  }
  if shadows.taps <= 1u || all(normal == vec3f(0.0)) {
    let at = tile_uv(tile, size, q.uv, side);
    return textureSampleCompareLevel(dynamic_shadows, shadow_sampler, at, reference);
  }
  var lamp = 0.1;
  if light.kind > 1.5 {
    lamp = 0.05 + 0.25 * light.shape;
  } else if light.kind > 0.5 {
    lamp = 0.05;
  }
  let spread = 0.5 * q.scale * lamp; // tile units, for unit distance ratios
  let texel = 1.0 / size;
  let turn = shadow_rotation(p);
  let search = clamp(spread / max(0.5 * q.z, 0.3), texel, 8.0 * texel);
  var blockers = 0.0;
  var depth = 0.0;
  for (var i = 0u; i < shadows.search; i++) {
    let at = tile_uv(tile, size, q.uv + disc(i, shadows.search, turn) * search, side);
    let stored = textureLoad(dynamic_shadows, vec2u(at * side), 0);
    if stored > reference {
      blockers += 1.0;
      depth += near / stored;
    }
  }
  if blockers == 0.0 {
    return 1.0;
  }
  let blocker = depth / blockers;
  let radius = clamp(spread * (q.z - blocker) / (blocker * q.z), 0.7 * texel, 10.0 * texel);
  var lit = 0.0;
  for (var i = 0u; i < shadows.taps; i++) {
    let at = tile_uv(tile, size, q.uv + disc(i, shadows.taps, turn) * radius, side);
    lit += textureSampleCompareLevel(dynamic_shadows, shadow_sampler, at, reference);
  }
  return lit / f32(shadows.taps);
}

// A contribution below this, in scene-linear light, can be dropped: twenty of them together move
// no pixel by 0.3 of an 8-bit step at the steepest point of the tone curve and the widest adaptation.
const UNSEEN = 3e-6;
fn unseen(light: vec3f) -> bool {
  return all(light * g.exposure <= vec3f(UNSEEN));
}
// Whether no part of the lamp is in front of the surface at p.
fn lamp_behind(index: u32, p: vec3f, normal: vec3f) -> bool {
  let light = lights[index];
  var height = dot(normal, light.position - p);
  if light.kind > 1.5 {
    height += abs(dot(normal, light.direction)) * light.shape;
  }
  return height <= 0.0;
}

// How much of light `index` reaches p. A zero normal means no surface: one tap each.
fn shadow_of(index: u32, p: vec3f, normal: vec3f, to_light: vec3f) -> f32 {
  let light = lights[index];
  let still = static_shadow(index, light, p, normal, to_light);
  if still <= 0.0 {
    return 0.0;
  }
  return still * dynamic_shadow(index, light, p, normal, to_light);
}

// For points in the air (fog, smoke).
fn sample_light(index: u32, p: vec3f) -> LightSample {
  var light = unshadowed_light(index, p);
  if any(light.radiance > vec3f(1e-4)) {
    light.radiance *= shadow_of(index, p, vec3f(0.0), light.to_light);
  }
  return light;
}
// For surfaces, with their geometric normal: soft shadows without acne.
fn sample_light_on(index: u32, p: vec3f, normal: vec3f) -> LightSample {
  var light = unshadowed_light(index, p);
  if lamp_behind(index, p, normal) {
    light.radiance = vec3f(0.0);
  } else if !unseen(light.radiance) {
    light.radiance *= shadow_of(index, p, normal, light.to_light);
  }
  return light;
}

// How open the sky is above p, 0..1. Rain drifts in about a metre and a half at open sides.
fn rain_at(p: vec3f) -> f32 {
  if shadows.cover_size.x <= 0.0 {
    return 1.0;
  }
  let q = (p - shadows.cover_min) / shadows.cover_size;
  let spread = 0.75 / shadows.cover_size.xz;
  let height = q.y + 0.1 / shadows.cover_size.y;
  var open = textureSampleCompareLevel(rain_cover, shadow_sampler, q.xz, height);
  for (var i = 0u; i < 8u; i++) {
    let at = q.xz + disc(i, 8u, 0.0) * spread;
    open += textureSampleCompareLevel(rain_cover, shadow_sampler, at, height);
  }
  return open / 9.0;
}

// Whether p lies on the mirror floor, whose reflection mirror.ts has drawn this frame.
fn on_mirror(p: vec3f, normal: vec3f) -> bool {
  return g.mirror_on != 0.0 && abs(p.y - g.mirror_height) < 0.02 && normal.y > 0.8
    && all(p.xz >= g.mirror.xy) && all(p.xz <= g.mirror.zw);
}

// The fog volume (`targets.fog`) covers view distances FOG_NEAR to fog_far(), finer up close.
const FOG_NEAR = 0.5;
const FOG_FAR = 120.0;
fn fog_far() -> f32 {
  return select(FOG_FAR, g.fog_far, g.fog_far > 0.0);
}
// Fog between the camera and a point `distance` metres along -Z: scattered light, swallowed part.
// Over a surface: color * (1 - fog.a) + fog.rgb. Premultiplied: color.rgb * (1 - fog.a) + fog.rgb * color.a.
fn fog_at(volume: texture_3d<f32>, uv: vec2f, distance: f32) -> vec4f {
  let slices = f32(textureDimensions(volume).z);
  let s = log(max(distance, FOG_NEAR) / FOG_NEAR) / log(fog_far() / FOG_NEAR);
  let fog = textureSampleLevel(volume, linear_clamp, vec3f(uv, s - 0.5 / slices), 0.0);
  return fog * saturate(distance / FOG_NEAR);
}

// How much of the sun gets through the crown to what an impostor shows; 1 for everything else.
var<private> crown_light: f32 = 1.0;
