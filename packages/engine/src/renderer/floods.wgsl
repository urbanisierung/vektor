// Floodlights and the fine shadows on a pitch, part of every shader's prefix (floods.ts fills the binding). Without
// `setFloods` `floods.on` is 0 and nothing here is looked up.
//
// For a surface of one's own: `flood_diffuse(p, normal)` like an irradiance / PI, or a loop up to `floods.count` with
// `flood_light_on` and `flood_lamp`, as opaque.wgsl does. The sun's `sun_light_on` has the fine shadows in it.
struct FloodLamp {
  position: vec3f,
  half_length: f32,
  axis: vec3f,
  half_height: f32,
  color: vec3f, // times its power
  tile: u32, // which of a caster's maps is this lamp's, NO_TILE: shadows by formula
  rows: array<vec4f, 3>, // of the static map: right, up (scaled), forward; w moves the lamp to 0
}
const NO_TILE = 0xffu;
const SUN_SOURCE = 4u; // after the lamps
const CASTERS = 32u;
const CELLS = vec2u(88u, 64u); // floodplan.ts has a copy
const CELL_METRES = 1.5;
const CASTER_TOP = 3.0; // nothing on the pitch throws a shadow on what is higher
const STATIC_NEAR = 6.0;
struct Floods {
  lamps: array<FloodLamp, 4>,
  pitch: vec2f, // half its size
  on: u32,
  count: u32, // of lamps
  ground: vec3f, // colour of the pitch
  layer: u32, // of `sun_maps`: tiles of the casters, the next one: the static maps, a quarter each
  tiles: f32, // a side
  sun_tile: u32,
  taps: u32,
  search: u32,
  haze: f32,
  static_on: u32,
  mapped: u32, // maps per caster
  glare: f32,
  casters: array<vec4f, CASTERS>,
  // Per caster, times `mapped`: x and y in the tile, -1..1, then towards the light in radii.
  rows: array<vec4f, 480>,
  cells: array<vec4u, 1408>, // per cell of the pitch a bit per caster whose shadow may lie there
  feet: array<vec4f, 64>, // two per caster: under the sole; w 0: none
}
@group(0) @binding(15) var<uniform> floods: Floods;

// Bits of the casters that may shade p.
fn casters_near(p: vec3f) -> u32 {
  if p.y > CASTER_TOP || p.y < -0.5 {
    return 0u;
  }
  let q = p.xz / CELL_METRES + 0.5 * vec2f(CELLS);
  if any(q < vec2f(0.0)) || any(q >= vec2f(CELLS)) {
    return 0u;
  }
  let i = u32(q.x) + CELLS.x * u32(q.y);
  return floods.cells[i / 4u][i % 4u];
}

// What one boot leaves of the light on the ground at p: dark up to the edge of the sole, wider and fainter as it lifts off.
fn under_foot(p: vec3f, foot: vec4f) -> f32 {
  let height = max(foot.y, 0.0);
  let to = (foot.xz - p.xz) / (0.085 + 0.8 * height);
  let close = 1.0 / ((1.0 + 0.3 * dot(to, to)) * (1.0 + 4.0 * height));
  return 1.0 - 0.85 * foot.w * close * close;
}
// What people leave of the light from all around on the ground right at their boots, and a little of it under their bodies.
fn contact(p: vec3f, n: vec3f) -> f32 {
  let ground = (1.0 - smoothstep(0.035, 0.07, p.y)) * smoothstep(0.5, 0.9, n.y);
  if ground <= 0.0 {
    return 1.0;
  }
  var bits = casters_near(p);
  var open = 1.0;
  while bits != 0u {
    let i = firstTrailingBit(bits);
    bits &= bits - 1u;
    let body = floods.casters[i];
    let to = body.xyz - p;
    let near = 1.0 / (1.0 + 2.0 * dot(to.xz, to.xz));
    // A ball: a sphere over level ground.
    let r = 0.55 * body.w;
    let away = max(length(to), r);
    let ball = 0.9 * r * r * max(to.y, 0.0) / (away * away * away);
    open *= 1.0 - select(0.3 * near * near, ball, body.w < 0.5);
    open *= under_foot(p, floods.feet[2u * i]) * under_foot(p, floods.feet[2u * i + 1u]);
  }
  return mix(1.0, open, ground);
}

// Closest a ray from p towards the light comes to somebody upright, as light let through.
fn blob_shadow(p: vec3f, l: vec3f, caster: vec4f, spread: f32) -> f32 {
  let ball = caster.w < 0.5;
  let thick = select(0.17, caster.w * 0.8, ball);
  let foot = caster.y - select(caster.w * 0.72, 0.0, ball);
  let tall = select(caster.w * 1.4, 0.0, ball);
  // Between the ray p + l t and the axis foot + y s.
  let w = p - vec3f(caster.x, foot, caster.z);
  let flat = max(1.0 - l.y * l.y, 1e-3);
  var t = max((l.y * w.y - dot(l, w)) / flat, 0.0);
  let s = clamp(w.y + l.y * t, 0.0, tall);
  t = max(dot(vec3f(0.0, s, 0.0) - w, l), 0.0);
  let away = length(w + l * t - vec3f(0.0, s, 0.0));
  let soft = 0.05 + spread * t;
  // A thin thing before a large lamp leaves some of it in sight.
  let most = min(1.0, 1.3 * thick / soft);
  // Not from within: the figure's own skin.
  let own = smoothstep(0.05, 0.4, t);
  return 1.0 - most * own * (1.0 - smoothstep(thick - soft, thick + soft, away));
}

// One caster's map, edges as wide as the lamp's size makes them. `spread`: tangents of the lamp's half size.
fn tile_shadow(index: u32, p: vec3f, spread: vec2f, turn: f32) -> f32 {
  let tile = index / 3u;
  let q = vec4f(p, 1.0);
  let at = vec2f(dot(floods.rows[index], q), dot(floods.rows[index + 1u], q));
  let radii = dot(floods.rows[index + 2u], q);
  // The ball lies wholly farther from the light, or this is beside it.
  if any(abs(at) > vec2f(1.0)) || radii > 1.0 {
    return 1.0;
  }
  let radius = floods.casters[tile / floods.mapped].w;
  let side = f32(textureDimensions(sun_maps).x);
  let size = floor(side / floods.tiles);
  let tiles = u32(floods.tiles);
  let corner = vec2f(vec2u(tile % tiles, tile / tiles)) * size;
  let layer = floods.layer;
  let depth = clamp(0.5 + 0.5 * radii, 0.0, 1.0);
  let behind = max(-1.0 - radii, 0.0); // radii below the map's end
  let reference = depth + 0.006 / radius;
  let least = 1.5 / size;
  var blur = max(spread * 0.5, vec2f(least)); // where no search is made, as for something half a radius away
  if floods.search > 0u {
    let widest = max(spread * (1.0 - radii), vec2f(least));
    var found = 0.0;
    var sum = 0.0;
    for (var i = 0u; i < floods.search; i++) {
      let uv = at + disc(i, floods.search, turn) * widest;
      let texel = clamp((0.5 + 0.5 * uv * vec2f(1.0, -1.0)) * size, vec2f(0.5), vec2f(size - 0.5));
      let stored = textureLoad(sun_maps, vec2u(corner + texel), layer, 0);
      if stored > reference {
        found += 1.0;
        sum += stored;
      }
    }
    if found == 0.0 {
      return 1.0;
    }
    let gap = 2.0 * (sum / found - depth) + behind; // radii between what casts and p
    blur = max(spread * gap, vec2f(least));
  } else {
    blur = max(spread * (0.4 + behind), vec2f(least));
  }
  var lit = 0.0;
  for (var i = 0u; i < floods.taps; i++) {
    let uv = at + disc(i, floods.taps, turn) * blur;
    let texel = clamp((0.5 + 0.5 * uv * vec2f(1.0, -1.0)) * size, vec2f(0.5), vec2f(size - 0.5));
    lit += textureSampleCompareLevel(sun_maps, shadow_sampler, (corner + texel) / side, layer, reference);
  }
  return lit / f32(floods.taps);
}

// What the casters on the pitch let through of lamp `source` (SUN_SOURCE: the sun), which lies towards l.
fn caster_shadow(source: u32, p: vec3f, l: vec3f, spread: vec2f) -> f32 {
  var bits = casters_near(p);
  if bits == 0u {
    return 1.0;
  }
  var tile = floods.sun_tile;
  if source < SUN_SOURCE {
    tile = floods.lamps[source].tile;
  }
  let turn = shadow_rotation(p);
  var lit = 1.0;
  while bits != 0u {
    let i = firstTrailingBit(bits);
    bits &= bits - 1u;
    if tile == NO_TILE {
      lit = min(lit, blob_shadow(p, l, floods.casters[i], max(spread.x, spread.y)));
    } else {
      lit = min(lit, tile_shadow((i * floods.mapped + tile) * 3u, p, spread, turn));
    }
    if lit <= 0.0 {
      break;
    }
  }
  return lit;
}

// Stands, roofs and goals in the light's way.
fn flood_static(i: u32, p: vec3f, normal: vec3f) -> f32 {
  // Every lamp sees the whole pitch: that is where they hang.
  if floods.static_on == 0u || (p.y < CASTER_TOP && all(abs(p.xz) < floods.pitch + 3.0)) {
    return 1.0;
  }
  let lamp = floods.lamps[i];
  // Off itself by about a texel: far from the lamp those are wide.
  let texel = 8.0 * distance(p, lamp.position) / f32(textureDimensions(sun_maps).x);
  let at = vec4f(p + normal * texel, 1.0);
  let z = dot(lamp.rows[2], at);
  if z <= STATIC_NEAR {
    return 1.0;
  }
  let q = vec2f(dot(lamp.rows[0], at), dot(lamp.rows[1], at)) / z;
  if any(abs(q) > vec2f(0.99)) {
    return 1.0;
  }
  let side = f32(textureDimensions(sun_maps).x);
  let uv = (vec2f(f32(i & 1u), f32(i >> 1u)) + 0.5 + 0.5 * q * vec2f(1.0, -1.0)) * 0.5;
  let reference = STATIC_NEAR / max(z - 0.5 * texel - 0.002 * z, STATIC_NEAR);
  let o = 0.75 / side;
  var lit = 0.0;
  for (var k = 0u; k < 4u; k++) {
    let off = vec2f(select(-o, o, (k & 1u) == 1u), select(-o, o, k > 1u));
    lit += textureSampleCompareLevel(sun_maps, shadow_sampler, uv + off, floods.layer + 1u, reference);
  }
  return 0.25 * lit;
}

// How much of what the pitch gets arrives at p: lamps are aimed at the pitch, and louvres keep the roof dark.
fn flood_pool(position: vec3f, p: vec3f) -> f32 {
  let out = length(max(abs(p.xz) - floods.pitch, vec2f(0.0)));
  let spill = mix(0.16, 1.0, exp(-out * out / 90.0)) * exp(-max(out - 25.0, 0.0) / 35.0);
  return spill * (1.0 - smoothstep(-7.0, 1.0, p.y - position.y));
}

// Lamp i at p without any shadow. `radiance` is what a surface facing it gets, as with sample_light.
fn flood_light(i: u32, p: vec3f) -> LightSample {
  let lamp = floods.lamps[i];
  let to = lamp.position - p;
  let d = max(length(to), 1.0);
  let l = to / d;
  // Aimed so that level ground is lit evenly; a little more on the lamp's own side.
  let even = 1.0 / max(l.y, 0.24);
  let near = 0.75 + 0.5 * exp(-d * d / 6400.0);
  return LightSample(l, lamp.color * (flood_pool(lamp.position, p) * even * near), 1.0 / (d * d));
}
fn flood_spread(i: u32, p: vec3f, l: vec3f) -> vec2f {
  let lamp = floods.lamps[i];
  let d = max(distance(lamp.position, p), 1.0);
  // Half of what a long bank would really do: the shadows should still be seen to cross.
  return vec2f(0.5 * lamp.half_length * length(cross(lamp.axis, l)), lamp.half_height + 0.3) / d;
}
// The share of it that arrives.
fn flood_shadow(i: u32, p: vec3f, normal: vec3f, l: vec3f) -> f32 {
  let still = flood_static(i, p, normal);
  if still <= 0.0 {
    return 0.0;
  }
  return still * caster_shadow(i, p, l, flood_spread(i, p, l));
}
fn flood_light_on(i: u32, p: vec3f, normal: vec3f) -> LightSample {
  var light = flood_light(i, p);
  if dot(normal, light.to_light) <= 0.0 || all(light.radiance <= vec3f(1e-4)) {
    light.radiance = vec3f(0.0);
  } else {
    light.radiance *= flood_shadow(i, p, normal, light.to_light);
  }
  return light;
}
// Irradiance / PI of all lamps, shadowed.
fn flood_diffuse(p: vec3f, normal: vec3f) -> vec3f {
  var sum = vec3f(0.0);
  for (var i = 0u; i < floods.count; i++) {
    let light = flood_light_on(i, p, normal);
    sum += light.radiance * max(dot(normal, light.to_light), 0.0);
  }
  return sum / PI;
}
// The same without shadows, for what is far or small: a crowd, drops, snow.
fn flood_diffuse_open(p: vec3f, normal: vec3f) -> vec3f {
  var sum = vec3f(0.0);
  for (var i = 0u; i < floods.count; i++) {
    let light = flood_light(i, p);
    sum += light.radiance * max(dot(normal, light.to_light), 0.0);
  }
  return sum / PI;
}

// Radiance of the lit pitch as stands and faces see it, by lamps and sun.
fn pitch_radiance() -> vec3f {
  var light = day.sun_color * (day.sun_on * max(day.sun_direction.y, 0.0) / PI);
  for (var i = 0u; i < floods.count; i++) {
    light += floods.lamps[i].color / PI;
  }
  return light * floods.ground;
}
// Irradiance / PI that the pitch throws on a surface at p that faces n. Part of `open_light`; bounce light has it already.
fn pitch_bounce(p: vec3f, n: vec3f) -> vec3f {
  if floods.on == 0u {
    return vec3f(0.0);
  }
  // Towards the nearest lit ground: straight down above the pitch, down and inwards in the stands.
  let nearest = clamp(p.xz, -0.6 * floods.pitch, 0.6 * floods.pitch);
  let way = vec3f(nearest.x - p.x, -max(p.y, 0.5) - 1.0, nearest.y - p.z);
  let d = max(length(way), 1.0);
  let inside = all(abs(p.xz) < floods.pitch);
  // Solid angle of the pitch, roughly, over half a sphere.
  let share = select(saturate(900.0 / (d * d)) * 0.6, 1.0, inside);
  let facing = saturate(0.5 + 0.5 * dot(n, way / d));
  return pitch_radiance() * (share * facing * facing);
}
