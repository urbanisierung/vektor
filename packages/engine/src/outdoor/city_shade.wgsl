// What buildings look like at a pixel. After city.wgsl and the helpers of surface.wgsl.
const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.0, 0.0),
);

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f, // facade xy, height
  @location(3) @interpolate(flat) material: u32, // always 0
  @location(4) @interpolate(flat) look: u32,
  @location(5) previous_clip: vec4f, // prepass only
  @location(6) @interpolate(flat) range: vec2f,
}
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}
fn vary(in: CityVertex) -> Varying {
  var out: Varying;
  out.clip = g.view_proj * vec4f(in.position, 1.0);
  out.world = in.position;
  out.normal = in.normal;
  out.object = vec3f(in.facade, in.height);
  out.look = in.look;
  out.range = in.range;
  return out;
}

// The kinds of packages/newyork/tool/build.py: house, row, masonry, tower, glass, stone, shed, civic, garage.
const WALLS = array<vec3f, 9>(
  vec3f(0.62, 0.58, 0.52), vec3f(0.30, 0.15, 0.10), vec3f(0.38, 0.23, 0.16), vec3f(0.42, 0.38, 0.33),
  vec3f(0.12, 0.15, 0.18), vec3f(0.52, 0.47, 0.39), vec3f(0.42, 0.42, 0.41), vec3f(0.46, 0.38, 0.31),
  vec3f(0.45, 0.42, 0.39),
);
// Share of a bay and of a storey that is window.
const PANES = array<vec2f, 9>(
  vec2f(0.32, 0.42), vec2f(0.4, 0.52), vec2f(0.38, 0.5), vec2f(0.6, 0.55), vec2f(0.94, 0.86),
  vec2f(0.42, 0.58), vec2f(0.0, 0.0), vec2f(0.4, 0.62), vec2f(0.0, 0.0),
);

fn city_hash(a: u32, b: u32, c: u32) -> f32 {
  var h = a * 374761393u + b * 668265263u + c * 2147483647u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return f32((h ^ (h >> 16u)) >> 8u) / 16777216.0;
}

// How much of a pixel of width `w` around x lies in the middle `share` of each unit.
fn covered(x: f32, w: f32, share: f32) -> f32 {
  let half = 0.5 * share;
  let d = abs(fract(x) - 0.5);
  let sharp = smoothstep(half + 0.5 * w, half - 0.5 * w, d);
  return mix(sharp, share, smoothstep(0.4, 1.0, w));
}

fn surface(in: Varying) -> Surface {
  let kind = min(in.look & 0xffu, 8u);
  let seed = in.look >> 16u;
  let shade = city_hash(seed, 1u, 7u);
  let size = vec2f(2.6 + 1.2 * city_hash(seed, 2u, 7u), 3.3);
  let q = in.object.xy / size;
  let w = max(fwidth(q), vec2f(1e-4));
  material = materials[0];
  var base = WALLS[kind] * (0.65 + 0.7 * shade);
  base = mix(base, base * vec3f(1.15, 1.0, 0.86), city_hash(seed, 3u, 7u));
  var rough = 0.85;
  if in.normal.y > 0.5 {
    base = mix(vec3f(0.11, 0.11, 0.115), vec3f(0.42, 0.41, 0.39), shade * shade)
      * (0.8 + 0.35 * noise(in.world.xz * 0.35));
    rough = 0.92;
  } else {
    let panes = PANES[kind];
    // No windows in the last metre under the roof.
    let below = step(in.object.y, in.object.z - 1.0);
    let party = (in.look & 0x1000u) != 0u;
    let glass = select(1.0, 0.0, party) * covered(q.x, w.x, panes.x) * covered(q.y, w.y, panes.y) * below;
    let room = vec2u(vec2i(floor(q)) + 32768);
    let lit = step(0.62, city_hash(room.x, room.y, seed)) * g_night();
    let near = 1.0 - smoothstep(0.5, 1.2, max(w.x, w.y));
    let glow = mix(0.38 * g_night(), lit, near);
    let warm = mix(vec3f(1.0, 0.62, 0.3), vec3f(0.8, 0.9, 1.0), step(0.75, city_hash(seed, room.y, 5u)));
    material.emissive = warm * glow * glass * 0.9;
    base = mix(base, vec3f(0.02, 0.025, 0.03), glass);
    rough = mix(rough, 0.12, glass);
  }
  let n = normalize(in.normal);
  return Surface(base, 0.0, n, widen(rough, dpdx(n), dpdy(n)), vec3f(0.04), 1.0, 0.05, 0.0);
}
// Lamps go on when the sun is about to set.
fn g_night() -> f32 {
  return 1.0 - smoothstep(-0.02, 0.12, day.sun_direction.y * day.sun_on);
}
