// Sun, sky and bounce light, part of every shader's prefix (daylight.ts fills the bindings). With sun and
// sky off `day.sun_on`, `day.sky` and `day.volume_on` are 0 and nothing here reads a texture.
struct Daylight {
  sun_direction: vec3f, // towards the sun
  sun_on: f32,
  sun_color: vec3f,
  sky: f32,
  // Shadow maps: per cascade the rows that take a world position to map coordinates 0..1 and to depth
  // 0..1, 1 nearest to the sun.
  rows: array<vec4f, 12>,
  scales: array<vec4f, 4>, // per cascade: texel and depth range, metres
  cascades: u32,
  taps: u32, // of the shadow filter; 1: no soft edges
  search: u32,
  glass: u32, // whether any glass tints the light
  volume_min: vec3f,
  volume_on: f32,
  volume_step: vec3f,
  sky_lod: f32, // the sky map's mip of roughness 1; the one after it holds irradiance / PI
  volume_count: vec3u,
  volume_columns: u32,
  // Wide worlds only (sunland.ts), else the size is 0: the middle of `sun_sheets` in x and z, which way its
  // columns run (level, towards the sun), metres a side.
  land_centre: vec2f,
  land_axis: vec2f,
  land_size: f32,
  night: f32, // `environment.night`
  // Wide worlds: air that thins with height, and mist near the ground. See `aerial`.
  haze_from: f32,
  haze: f32, // per metre at height 0
  mist: vec3f, // per metre up to a height, that height, metres over which it thins above
  haze_depth: f32, // metres over which the haze thins, 0 for HAZE_DEPTH
  // The air of a flight only (`Environment.air`), else `air_on` is 0. `sun_sheets` then has the layers of suncity.wgsl.
  near_centre: vec2f, // the finer square around the camera, metres
  near_size: f32,
  air_on: f32,
  cloud_centre: vec2f, // the square of the clouds' shade, on the ground
  cloud_size: f32,
  cloud_mean: f32, // what they let through beyond it
  cloud_base: f32,
  cloud_top: f32,
  lying: f32, // `Air.lying`, `Air.glow`
  glow: f32,
  hills: f32, // 1: natural land, drawn from afar with triangles that lie well below or above it
  dome: f32, // `Air.dome`
  vista: f32, // `Air.vista`: 0 or 1
}
@group(0) @binding(10) var<uniform> day: Daylight;
@group(0) @binding(11) var sun_maps: texture_depth_2d_array; // reversed
@group(0) @binding(12) var sun_sheets: texture_2d_array<f32>; // colour let through by glass, depth of the topmost pane; in a wide world see sunland.wgsl
@group(0) @binding(13) var sky_map: texture_cube<f32>;
@group(0) @binding(14) var volume_map: texture_2d_array<f32>; // irradiance / PI, valid; mean distance, its square

// ---- sun ----

// Tangent of the sun's radius, a little wide for the haze around it.
const SUN_RADIUS = 0.0055;
// Farthest a blocker is taken to be, metres of penumbra.
const WIDEST_PENUMBRA = 0.3;
// Least width of the filter, in texels: below this the shadow of a cable shows the map's steps.
const SOFTEST_EDGE = 1.8;

fn sun_uv(cascade: u32, p: vec3f) -> vec2f {
  let q = vec4f(p, 1.0);
  return vec2f(dot(day.rows[cascade * 3u], q), dot(day.rows[cascade * 3u + 1u], q));
}
// Distance to the map's edge, in parts of its side; negative outside.
fn sun_inside(uv: vec2f) -> f32 {
  let d = min(uv, 1.0 - uv);
  return min(d.x, d.y);
}

fn sun_depth_at(cascade: u32, p: vec3f) -> f32 {
  return dot(day.rows[cascade * 3u + 2u], vec4f(p, 1.0));
}

fn glass_tint(cascade: u32, uv: vec2f, depth: f32) -> vec3f {
  if day.glass == 0u {
    return vec3f(1.0);
  }
  let pane = textureSampleLevel(sun_sheets, linear_clamp, uv, cascade, 0.0);
  return select(vec3f(1.0), pane.rgb, depth < pane.a - 0.02 / day.scales[cascade].y);
}

// One cascade's answer. The maps hold the lit faces too, so every tap is compared with the depth the
// receiver's own plane has there (its slope towards the sun is known from the normal).
fn sun_cascade(cascade: u32, at: vec3f, normal: vec3f, uv0: vec2f) -> vec3f {
  let texel = day.scales[cascade].x;
  let depth_range = day.scales[cascade].y;
  let size = f32(textureDimensions(sun_maps).x);
  if all(normal == vec3f(0.0)) {
    let depth = sun_depth_at(cascade, at);
    return textureSampleCompareLevel(sun_maps, shadow_sampler, uv0, cascade, depth + 0.02 / depth_range)
      * glass_tint(cascade, uv0, depth);
  }
  var sun = day.sun_direction;
  if day.land_size > 0.0 {
    // The far maps may still be those of a moment ago, while the sun turns.
    sun = normalize(day.rows[cascade * 3u + 2u].xyz);
  }
  let facing = max(dot(normal, sun), 0.05);
  let p = at + normal * (texel * 0.9 * sqrt(1.0 - facing * facing) + 0.002);
  let uv = sun_uv(cascade, p);
  let own = sun_depth_at(cascade, p);
  let base = own + (0.2 * texel + 0.004) / depth_range;
  // Map coordinates per metre, and depth per map coordinate along the receiver's plane.
  let per_metre = vec2f(length(day.rows[cascade * 3u].xyz), length(day.rows[cascade * 3u + 1u].xyz));
  let axis_x = day.rows[cascade * 3u].xyz / per_metre.x;
  let axis_y = day.rows[cascade * 3u + 1u].xyz / per_metre.y;
  let slope = -vec2f(dot(normal, axis_x), dot(normal, axis_y)) / facing / depth_range;
  let turn = shadow_rotation(at);

  var radius = SOFTEST_EDGE * texel;
  if day.search > 0u {
    let widest = clamp(SUN_RADIUS * (1.0 - own) * depth_range, SOFTEST_EDGE * texel, WIDEST_PENUMBRA);
    var blockers = 0.0;
    var depth = 0.0;
    for (var i = 0u; i < day.search; i++) {
      let offset = disc(i, day.search, turn) * widest;
      let texel_at = clamp((uv + offset * per_metre) * size, vec2f(0.0), vec2f(size - 1.0));
      let stored = textureLoad(sun_maps, vec2u(texel_at), cascade, 0);
      // 0: nothing there, also for what lies deeper than the map.
      if stored > 0.0 && stored > base + dot(offset, slope) + texel * 0.5 * (abs(slope.x) + abs(slope.y)) {
        blockers += 1.0;
        depth += stored;
      }
    }
    if blockers == 0.0 {
      return glass_tint(cascade, uv, own);
    }
    if blockers == f32(day.search) {
      return vec3f(0.0);
    }
    radius = clamp(SUN_RADIUS * (depth / blockers - own) * depth_range, SOFTEST_EDGE * texel, widest);
  }
  var lit = 0.0;
  for (var i = 0u; i < day.taps; i++) {
    let offset = disc(i, day.taps, turn) * radius;
    lit += textureSampleCompareLevel(sun_maps, shadow_sampler, uv + offset * per_metre, cascade,
      base + dot(offset, slope));
  }
  return lit / f32(day.taps) * glass_tint(cascade, uv, own);
}

// Beyond the maps: the land and what stands on it as one height field, see sunland.wgsl.
// x: with everything on it, y: the bare ground, which is not in the maps.
fn land_shadow(place: vec3f) -> vec2f {
  if day.land_size == 0.0 {
    return vec2f(1.0);
  }
  var p = place;
  if day.hills > 0.0 {
    // The true land shades itself, so what is drawn below it is lifted onto it. As `far` in `city_open`.
    let at = saturate((p.xz - day.land_centre) / (day.land_size * 0.70710678) + 0.5);
    p.y = max(p.y, textureSampleLevel(sun_sheets, linear_clamp, clamp(at, vec2f(0.002), vec2f(0.998)) * 0.5, 1, 0.0).g);
  }
  if day.near_size > 0.0 {
    let across = vec2f(-day.land_axis.y, day.land_axis.x);
    let out = max(abs(dot(p.xz - day.near_centre, day.land_axis)), abs(dot(p.xz - day.near_centre, across)));
    let near = saturate((0.49 - out / day.near_size) * 20.0);
    if near >= 1.0 {
      return sheet_shadow(p, 2u, day.near_centre, day.near_size);
    }
    let far = sheet_shadow(p, 0u, day.land_centre, day.land_size);
    if near <= 0.0 {
      return far;
    }
    return mix(far, sheet_shadow(p, 2u, day.near_centre, day.near_size), near);
  }
  return sheet_shadow(p, 0u, day.land_centre, day.land_size);
}
fn sheet_shadow(p: vec3f, layer: u32, centre: vec2f, size: f32) -> vec2f {
  let away = p.xz - centre;
  let across = vec2f(-day.land_axis.y, day.land_axis.x);
  let side = f32(textureDimensions(sun_sheets).x);
  let at = (vec2f(dot(away, day.land_axis), dot(away, across)) / size + 0.5) * side - 0.5;
  if any(at < vec2f(0.0)) || any(at > vec2f(side - 2.0)) {
    return vec2f(1.0);
  }
  let base = vec2u(at);
  let f = fract(at);
  // Compared first and filtered then, or the edges would lie where heights are mixed.
  var lit = vec2f(0.0);
  for (var i = 0u; i < 4u; i++) {
    let corner = vec2u(i & 1u, i >> 1u);
    let edge = textureLoad(sun_sheets, base + corner, layer, 0);
    let w = mix(1.0 - f, f, vec2f(corner));
    lit += w.x * w.y * saturate((p.y - edge.xz) / max(edge.yw - edge.xz, vec2f(0.3)));
  }
  return lit;
}

// How much of the sun reaches p, per colour. A zero normal means no surface: one tap.
fn sun_shadow(p: vec3f, normal: vec3f) -> vec3f {
  if day.land_size > 0.0 {
    let land = land_shadow(p);
    if land.y == 0.0 {
      return vec3f(0.0);
    }
    return land.y * cloud_shadow(p) * sun_shadow_maps(p, normal, land.x / land.y);
  }
  if floods.on != 0u && any(normal != vec3f(0.0)) {
    // Who is on the pitch is in none of the maps, but has fine ones: floods.wgsl.
    let fine = caster_shadow(SUN_SOURCE, p, day.sun_direction, vec2f(SUN_RADIUS));
    if fine <= 0.0 {
      return vec3f(0.0);
    }
    return fine * sun_shadow_maps(p, normal, 1.0);
  }
  return sun_shadow_maps(p, normal, 1.0);
}
// `beyond`: what holds outside the maps.
fn sun_shadow_maps(p: vec3f, normal: vec3f, beyond: f32) -> vec3f {
  for (var i = 0u; i < day.cascades; i++) {
    let uv = sun_uv(i, p);
    let inside = sun_inside(uv);
    if inside < 0.01 {
      continue;
    }
    // From high above the ground lies deeper than the small maps reach.
    if day.air_on > 0.0 && sun_depth_at(i, p) <= 0.0 {
      continue;
    }
    let near = sun_cascade(i, p, normal, uv);
    if inside >= 0.05 {
      return near;
    }
    if i + 1u == day.cascades {
      if day.land_size == 0.0 {
        return near;
      }
      return mix(vec3f(beyond), near, (inside - 0.01) / 0.04);
    }
    let next = sun_uv(i + 1u, p);
    if sun_inside(next) < 0.01 || (day.air_on > 0.0 && sun_depth_at(i + 1u, p) <= 0.0) {
      return near;
    }
    return mix(sun_cascade(i + 1u, p, normal, next), near, (inside - 0.01) / 0.04);
  }
  return vec3f(beyond);
}

// Layer 1 of a wide world's `sun_sheets`: mean height of what grows and stands around here, height of the
// ground, what clouds let through, how much of the sky the ground sees.
fn land_sample(xz: vec2f) -> vec4f {
  let uv = (xz - day.land_centre) / (day.land_size * 0.70710678) + 0.5;
  return textureSampleLevel(sun_sheets, linear_clamp, uv, 1, 0.0);
}
// Clouds are kept for the ray that ends at this height.
const CLOUD_GROUND = 60.0;
fn cloud_shadow(p: vec3f) -> f32 {
  let sun = day.sun_direction;
  if day.air_on > 0.0 {
    return low_cloud_shadow(p);
  }
  return land_sample(p.xz - sun.xz / max(sun.y, 0.05) * (p.y - CLOUD_GROUND)).b;
}

// The clouds of a flight: kept for the rays that end at the sea.
fn low_cloud_shadow(p: vec3f) -> f32 {
  if day.cloud_size == 0.0 {
    return 1.0;
  }
  let sun = day.sun_direction;
  let at = p.xz - sun.xz / max(sun.y, 0.05) * p.y;
  let off = abs(at - day.cloud_centre) / day.cloud_size;
  let inside = 0.5 - max(off.x, off.y);
  // Texels stand still in the world and wrap around.
  let texel = 1.0 / f32(textureDimensions(sun_sheets).x);
  let uv = clamp(fract(at / day.cloud_size), vec2f(texel), vec2f(1.0 - texel));
  var through = day.cloud_mean;
  if inside > 0.004 {
    // The right half of the upper half of layer 1.
    let kept = textureSampleLevel(sun_sheets, linear_clamp, vec2f(0.5 + 0.5 * uv.x, 0.5 * uv.y), 1, 0.0).r;
    through = mix(through, kept, saturate(inside * 20.0));
  }
  return mix(through, 1.0, smoothstep(day.cloud_base, day.cloud_top, p.y));
}

// For points in the air (fog, smoke).
fn sun_light(p: vec3f) -> LightSample {
  if day.sun_on == 0.0 {
    return LightSample(day.sun_direction, vec3f(0.0), 1.0);
  }
  return LightSample(day.sun_direction, day.sun_color * sun_shadow(p, vec3f(0.0)), 1.0);
}
// For surfaces, with their geometric normal.
fn sun_light_on(p: vec3f, normal: vec3f) -> LightSample {
  if day.sun_on == 0.0 || dot(normal, day.sun_direction) <= 0.0 {
    return LightSample(day.sun_direction, vec3f(0.0), 1.0);
  }
  return LightSample(day.sun_direction, day.sun_color * sun_shadow(p, normal), 1.0);
}

// ---- sky ----

// Radiance of the open sky from direction r, as a surface of this roughness mirrors it.
fn sky_radiance(r: vec3f, rough: f32) -> vec3f {
  let lod = rough * day.sky_lod;
  let low = floor(lod);
  let a = textureSampleLevel(sky_map, linear_clamp, r, low).rgb;
  let b = textureSampleLevel(sky_map, linear_clamp, r, low + 1.0).rgb;
  // The mip after roughness 1 is something else.
  let sky = day.sky * mix(a, b, select(lod - low, 0.0, low >= day.sky_lod));
  // The dome of light over the horizon is in the water and in far haze, too.
  let low_down = 1.0 - saturate(r.y);
  let dome = mix(4.5, 2.6, day.vista) * day.dome * pow(low_down, 13.0);
  return sky + city_glow() * (day.glow * (1.2 + 2.6 * pow(low_down, 5.0) + dome));
}
// Of endless haze towards a level or rising `ray`: the sky's just over the horizon that way.
fn haze_light(ray: vec3f) -> vec3f {
  let towards = normalize(vec3f(ray.x, max(ray.y, 0.0) + 0.04, ray.z));
  return sky_radiance(towards, mix(0.3, 0.2, day.vista));
}
// How much of the sky towards `ray` shows through the haze below it: none at the horizon, where the sea ends too.
fn haze_before_sky(ray: vec3f) -> vec3f {
  let over = day.haze * haze_depth() * exp(-max(g.camera.y, 0.0) / haze_depth());
  return exp(-over / (max(ray.y, 0.0) + 0.004) * HAZE_TINT);
}
// Irradiance / PI of the open sky and the ground below it on a surface facing n.
fn sky_irradiance(n: vec3f) -> vec3f {
  let spill = mix(CITY_SPILL, VISTA_SPILL, day.vista);
  return day.sky * textureSampleLevel(sky_map, linear_clamp, n, day.sky_lod + 1.0).rgb + spill * (day.glow * (0.6 - 0.25 * n.y));
}
// What stands in for light from all around where nothing better is known.
fn ambient_light(n: vec3f) -> vec3f {
  if day.sky == 0.0 {
    return g.ambient;
  }
  return sky_irradiance(n);
}
// How much of the sky a point sees in a wide world: hills, walls and crowns stand around and above it.
fn land_open(p: vec3f, n: vec3f) -> f32 {
  if day.air_on > 0.0 {
    return city_open(p, n);
  }
  let here = land_sample(p.xz + n.xz * 2.5);
  let up = saturate((p.y - here.g) / max(here.r - here.g, 1.0));
  return mix(here.a, 1.0, up);
}
// The same between buildings: from their own height on they see all of it.
fn city_open(p: vec3f, n: vec3f) -> f32 {
  if day.near_size == 0.0 {
    return 1.0;
  }
  let at = p.xz + n.xz * 7.0;
  let uv = (at - day.near_centre) / day.near_size + 0.5;
  let inside = saturate(min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)) * 20.0);
  // The left half of the upper half of layer 1 holds the whole land.
  let wide = saturate((at - day.land_centre) / (day.land_size * 0.70710678) + 0.5);
  let far = textureSampleLevel(sun_sheets, linear_clamp, clamp(wide, vec2f(0.002), vec2f(0.998)) * 0.5, 1, 0.0);
  let near = textureSampleLevel(sun_sheets, linear_clamp, fract(at / day.near_size), 3, 0.0);
  let here = mix(far, near, inside);
  let up = saturate((p.y - here.g) / max(here.r - here.g, 1.0));
  return mix(here.a, 1.0, up * up);
}
const STREET_LIGHT = vec3f(0.85, 0.5, 0.23);
fn land_ground(p: vec3f) -> f32 {
  if day.near_size == 0.0 {
    return 0.0;
  }
  return textureSampleLevel(sun_sheets, linear_clamp, fract(p.xz / day.near_size), 3, 0.0).g;
}
// Of the light of the whole sky, what walls and streets send into the shade.
const CITY_BOUNCE = vec3f(0.2, 0.18, 0.155);
// What leaves and slopes send into the shade, as part of the light of the whole sky.
const LAND_BOUNCE = vec3f(0.17, 0.2, 0.11);
// `ambient_light` where the land may stand in the way.
fn open_light(p: vec3f, n: vec3f) -> vec3f {
  return land_light(p, n) + high_light(p, n);
}
// Who flies over a city by night has the whole bright horizon around them, and its streets below.
fn high_light(p: vec3f, n: vec3f) -> vec3f {
  if day.vista == 0.0 {
    return vec3f(0.0);
  }
  let around = vec3f(0.115, 0.108, 0.118) * (1.0 - 0.5 * abs(n.y)) + vec3f(0.06, 0.044, 0.03) * max(-n.y, 0.0);
  return around * (day.glow * smoothstep(90.0, 260.0, p.y));
}
fn land_light(p: vec3f, n: vec3f) -> vec3f {
  if day.land_size == 0.0 || day.sky == 0.0 {
    return ambient_light(n) + pitch_bounce(p, n);
  }
  let open = land_open(p, n);
  let bounce = select(LAND_BOUNCE, mix(CITY_BOUNCE, vec3f(0.5), day.lying), day.air_on > 0.0);
  if g.lamps > 0.0 {
    // Lamps and shop windows light a street up to a few storeys, the deeper the street the more.
    let street = exp(-max(p.y - land_ground(p), 0.0) / 28.0) * (1.0 - open);
    return sky_irradiance(n) * open + sky_irradiance(vec3f(0.0, 1.0, 0.0)) * bounce * (1.0 - open)
      + STREET_LIGHT * (g.lamps * street);
  }
  return sky_irradiance(n) * open + sky_irradiance(vec3f(0.0, 1.0, 0.0)) * bounce * (1.0 - open);
}

// ---- air of a wide world ----

const HAZE_DEPTH = 300.0;
fn haze_depth() -> f32 {
  return select(HAZE_DEPTH, day.haze_depth, day.haze_depth > 0.0);
}
// Blue scatters most: distance turns blue, and what shines through it warm.
const HAZE_TINT = vec3f(0.62, 0.88, 1.35);

// Per metre at height y: haze, mist.
fn air_density(y: f32) -> vec2f {
  return vec2f(day.haze * exp(-max(y, 0.0) / haze_depth()),
    day.mist.x * exp(-max(y - day.mist.y, 0.0) / max(day.mist.z, 0.1)));
}
// Mist below height y, per unit of its density.
fn mist_below(y: f32) -> f32 {
  let over = y - day.mist.y;
  let depth = max(day.mist.z, 0.1);
  return select(over, depth * (1.0 - exp(-over / depth)), over > 0.0);
}
// Light of a city by night on the air above it, for `day.glow` 1.
const CITY_GLOW = vec3f(0.015, 0.0098, 0.0062);
// And on its own walls, roofs and streets.
const CITY_SPILL = vec3f(0.12, 0.088, 0.066);
// The same where lamps are to stand out against what they light: less, and not brown.
const VISTA_SPILL = vec3f(0.056, 0.058, 0.068);
// Less brown in a vista, where half the picture is that light.
fn city_glow() -> vec3f {
  return mix(CITY_GLOW, vec3f(0.0128, 0.0102, 0.0084), day.vista);
}
struct Air {
  light: vec3f,
  through: vec3f,
}
// Between the camera and `world`, beyond what the fog volume covers.
fn air_to(world: vec3f) -> Air {
  return air_before(world, day.vista);
}
// `ends`: how much of the haze in which a vista's map ends, 0..1. Clouds need none: they would sink in it along a line.
fn air_before(world: vec3f, ends: f32) -> Air {
  if day.land_size == 0.0 || day.sky == 0.0 {
    return Air(vec3f(0.0), vec3f(1.0));
  }
  let way = world - g.camera;
  let whole = length(way);
  let ray = way / max(whole, 1e-3);
  let length = max(whole - day.haze_from, 0.0);
  let y0 = world.y - ray.y * length;
  let rise = world.y - y0;
  let e0 = exp(-max(y0, 0.0) / haze_depth());
  let e1 = exp(-max(world.y, 0.0) / haze_depth());
  var haze = 0.5 * (e0 + e1);
  var mist = exp(-max(world.y - day.mist.y, 0.0) / max(day.mist.z, 0.1));
  if abs(rise) > 0.5 {
    haze = (e0 - e1) * haze_depth() / rise;
    mist = (mist_below(world.y) - mist_below(y0)) / rise;
  }
  // In a vista the far end of the map is gone before the eye can see it end.
  let beyond = whole / 26000.0;
  let depth = length * (day.haze * max(haze, 0.0) * (1.0 + ends * beyond * beyond) * HAZE_TINT + day.mist.x * max(mist, 0.0));
  let through = exp(-depth);
  // The sky just over the horizon that way has the colour of endless haze.
  return Air(haze_light(ray) * (1.0 - through), through);
}

// ---- bounce light: a grid of small captures of irradiance and distance (volume.ts) ----

const VOLUME_TILE = 10.0; // texels a side, with a border of one

fn oct_encode(d: vec3f) -> vec2f {
  let n = d / (abs(d.x) + abs(d.y) + abs(d.z));
  let folded = (1.0 - abs(n.yx)) * select(vec2f(-1.0), vec2f(1.0), n.xy >= vec2f(0.0));
  return select(folded, n.xy, n.z >= 0.0);
}
fn volume_uv(cell: vec3u, d: vec3f) -> vec2f {
  let index = cell.x + day.volume_count.x * (cell.y + day.volume_count.y * cell.z);
  let tile = vec2f(vec2u(index % day.volume_columns, index / day.volume_columns));
  let inner = VOLUME_TILE - 2.0;
  let at = tile * VOLUME_TILE + 1.0 + (oct_encode(d) * 0.5 + 0.5) * inner;
  return at / vec2f(textureDimensions(volume_map));
}

// Irradiance / PI at p on a surface facing n, and how far the volume knows it (a). The eight probes
// around p count by nearness, by facing, and by whether they can see p (Majercik et al. 2019).
fn volume_irradiance(p: vec3f, n: vec3f) -> vec4f {
  if day.volume_on == 0.0 {
    return vec4f(0.0);
  }
  let last = vec3f(day.volume_count - 1u);
  let smallest = min(day.volume_step.x, min(day.volume_step.y, day.volume_step.z));
  let off = p + n * 0.3 * smallest;
  let q = (off - day.volume_min) / day.volume_step;
  let beyond = max(max(-q, q - last), vec3f(0.0));
  let covered = 1.0 - saturate(max(beyond.x, max(beyond.y, beyond.z)));
  if covered <= 0.0 {
    return vec4f(0.0);
  }
  let base = clamp(floor(q), vec3f(0.0), max(last - 1.0, vec3f(0.0)));
  let f = saturate(q - base);
  var sum = vec3f(0.0);
  var total = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let corner = vec3f(f32(i & 1u), f32((i >> 1u) & 1u), f32(i >> 2u));
    let cell = min(base + corner, last);
    let near = mix(1.0 - f, f, corner);
    let position = day.volume_min + cell * day.volume_step;
    let facing = dot(normalize(position - p), n) * 0.5 + 0.5;
    var weight = facing * facing + 0.02;
    let away = off - position;
    let d = max(length(away), 1e-3);
    let seen = textureSampleLevel(volume_map, linear_clamp, volume_uv(vec3u(cell), away / d), 1, 0.0).rg;
    if d > seen.x {
      let variance = max(abs(seen.x * seen.x - seen.y), 0.01 * smallest * smallest);
      let gap = d - seen.x;
      let chance = variance / (variance + gap * gap);
      weight *= max(chance * chance * chance, 0.0005);
    }
    // Little light where nearly nothing is certain: keep it from shimmering in.
    if weight < 0.2 {
      weight *= weight * weight / 0.04;
    }
    weight *= (near.x * near.y * near.z) + 1e-4;
    let light = textureSampleLevel(volume_map, linear_clamp, volume_uv(vec3u(cell), n), 0, 0.0);
    sum += light.rgb * weight * light.a;
    total += weight * light.a;
  }
  if total < 1e-9 {
    return vec4f(0.0);
  }
  return vec4f(sum / total, covered);
}
// `ambient_light` with the scene's own shade and bounce light where they are known.
fn indirect_light(p: vec3f, n: vec3f) -> vec3f {
  let near = volume_irradiance(p, n);
  if near.a >= 1.0 {
    return near.rgb;
  }
  return mix(open_light(p, n), near.rgb, near.a);
}
