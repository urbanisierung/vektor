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
      if stored > base + dot(offset, slope) + texel * 0.5 * (abs(slope.x) + abs(slope.y)) {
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
fn land_shadow(p: vec3f) -> vec2f {
  if day.land_size == 0.0 {
    return vec2f(1.0);
  }
  let away = p.xz - day.land_centre;
  let across = vec2f(-day.land_axis.y, day.land_axis.x);
  let side = f32(textureDimensions(sun_sheets).x);
  let at = (vec2f(dot(away, day.land_axis), dot(away, across)) / day.land_size + 0.5) * side - 0.5;
  if any(at < vec2f(0.0)) || any(at > vec2f(side - 2.0)) {
    return vec2f(1.0);
  }
  let base = vec2u(at);
  let f = fract(at);
  // Compared first and filtered then, or the edges would lie where heights are mixed.
  var lit = vec2f(0.0);
  for (var i = 0u; i < 4u; i++) {
    let corner = vec2u(i & 1u, i >> 1u);
    let edge = textureLoad(sun_sheets, base + corner, 0, 0);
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
    return land.y * sun_shadow_maps(p, normal, land.x / land.y);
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
    if sun_inside(next) < 0.01 {
      return near;
    }
    return mix(sun_cascade(i + 1u, p, normal, next), near, (inside - 0.01) / 0.04);
  }
  return vec3f(beyond);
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
  return day.sky * mix(a, b, select(lod - low, 0.0, low >= day.sky_lod));
}
// Irradiance / PI of the open sky and the ground below it on a surface facing n.
fn sky_irradiance(n: vec3f) -> vec3f {
  return day.sky * textureSampleLevel(sky_map, linear_clamp, n, day.sky_lod + 1.0).rgb;
}
// What stands in for light from all around where nothing better is known.
fn ambient_light(n: vec3f) -> vec3f {
  if day.sky == 0.0 {
    return g.ambient;
  }
  return sky_irradiance(n);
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
  return mix(ambient_light(n), near.rgb, near.a);
}
