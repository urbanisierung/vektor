// The march through clouds.wgsl's clouds, at a quarter of the resolution, and its history at half of it.
@group(1) @binding(6) var depth_map: texture_depth_2d;
@group(1) @binding(7) var light_out: texture_storage_2d<rgba16float, write>; // light, what gets through
@group(1) @binding(8) var place_out: texture_storage_2d<rgba16float, write>; // distance of the light, of the scene

fn hg(mu: f32, k: f32) -> f32 {
  return (1.0 - k * k) / (4.0 * PI * pow(1.0 + k * k - 2.0 * k * mu, 1.5));
}
fn dither(pixel: vec2f) -> f32 {
  let p = pixel + 5.588238 * f32(g.frame % 64u);
  return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}
// A half-size texel stands for this pixel of the picture.
fn full_pixel(texel: vec2u) -> vec2u {
  return min(texel * 2u + 1u, vec2u(g.resolution) - 1u);
}
struct Ray {
  dir: vec3f,
  far: f32, // to the scene, metres
}
fn ray_of(pixel: vec2u) -> Ray {
  let uv = (vec2f(pixel) + 0.5) / g.resolution;
  let depth = textureLoad(depth_map, pixel, 0);
  let on = world_from_depth(uv, max(depth, 1e-6)) - g.camera;
  return Ray(normalize(on), select(FARTHEST, min(length(on), FARTHEST), depth > 0.0));
}

struct Marched {
  light: vec3f,
  through: f32,
  distance: f32,
}

// Parts of the way in which the ray runs between two heights.
fn between(y: f32, dir: f32, low: f32, high: f32) -> vec2f {
  let slope = select(dir, select(-1e-5, 1e-5, dir >= 0.0), abs(dir) < 1e-5);
  let a = (low - y) / slope;
  let b = (high - y) / slope;
  return vec2f(max(min(a, b), 0.0), max(a, b));
}

fn sun_depth(p: vec3f, to_sun: vec3f, own: f32) -> f32 {
  var depth = own * 14.0;
  var t = 14.0;
  var step = 45.0;
  for (var i = 0; i < SUN_STEPS; i++) {
    depth += cloud_density(p + to_sun * (t + 0.5 * step), select(0.0, 1.0, i < 1)) * step;
    t += step;
    step *= 1.9;
  }
  return depth * EXTINCTION;
}

// Without what the city's lamps send onto its own roofs.
fn open_sky() -> vec3f {
  return day.sky * textureSampleLevel(sky_map, linear_clamp, vec3f(0.0, 1.0, 0.0), day.sky_lod + 1.0).rgb;
}

// What a million lamps send up, strongest over the middle of the city.
fn city_light(p: vec3f) -> vec3f {
  let away = length(p.xz - vec2f(-1200.0, -1500.0)) / 9000.0;
  let spread = 0.2 + 1.3 / (1.0 + away * away);
  // With a dome only the clouds over the city itself are lit from below.
  let gathered = 0.03 + 0.9 / (1.0 + 3.0 * away * away);
  return city_glow() * (day.glow * mix(spread, gathered, day.dome));
}

fn march_clouds(ray: Ray, noise: f32) -> Marched {
  var out = Marched(vec3f(0.0), 1.0, FARTHEST);
  if clouds.cover <= 0.0 {
    return out;
  }
  var way = between(g.camera.y, ray.dir.y, clouds.base, clouds.top);
  way.y = min(way.y, min(ray.far, FARTHEST));
  if way.x >= way.y {
    return out;
  }
  let within = way.x < 1.0;
  let span = min(way.y - way.x, select(16000.0, 9000.0, within));
  let to_sun = day.sun_direction;
  let mu = dot(ray.dir, to_sun);
  // Octaves of ever weaker, ever more even scattering stand in for the many bounces (Wrenninge).
  let phase = vec3f(
    mix(hg(mu, 0.82), hg(mu, -0.25), 0.3),
    mix(hg(mu, 0.4), hg(mu, -0.12), 0.3),
    mix(hg(mu, 0.2), hg(mu, -0.06), 0.3),
  );
  let sky_above = open_sky();
  let from_below = sky_above * 0.2 + day.sun_color * max(to_sun.y, 0.0) * 0.045 * (1.0 - 0.8 * clouds.cover)
    + city_light(g.camera + ray.dir * way.x);
  var weight = 0.0;
  var distance = 0.0;
  var before = 0.0;
  // In a vista: wide steps through the open, and from where one meets a cloud a sixth of them, or its edge lies anywhere
  // within hundreds of metres and is seen as a pattern of dots.
  var close = 0;
  for (var i = 0; i < select(STEPS, STEPS * 3 / 2, VISTA); i++) {
    var step = 0.0;
    var t = 0.0;
    if VISTA {
      if before >= span {
        break;
      }
      let wide = 1.35 / f32(STEPS) * select(span, max(2.4 * pow(before / span, 0.583) * span, 500.0), within);
      step = select(wide, wide / 6.0, close > 0);
      t = way.x + before + noise * step;
    } else {
      let x = (f32(i) + 1.0) / f32(STEPS);
      let next = select(x, pow(x, 2.4), within) * span;
      step = next - before;
      t = way.x + before + noise * step;
      before = next;
    }
    let p = g.camera + ray.dir * t;
    let d = cloud_density(p, 1.0 - 0.85 * smoothstep(6000.0, 24000.0, t));
    if VISTA {
      if d > 0.0 && close == 0 {
        // Back to where the last wide step looked, and on from there.
        before = max(before + (noise - 1.0) * step, 0.0);
        close = 12;
        continue;
      }
      before += step;
      close = select(max(close - 1, 0), 6, d > 0.0);
    }
    if d <= 0.0 {
      continue;
    }
    let h = saturate((p.y - clouds.base) / (clouds.top - clouds.base));
    let depth = sun_depth(p, to_sun, d);
    let direct = phase.x * exp(-depth) + 0.55 * phase.y * exp(-0.3 * depth)
      + 0.3 * phase.z * exp(-0.08 * depth);
    // Thin edges seen away from the sun are darker: little light has gathered there yet.
    let powder = 1.0 - 0.5 * exp(-d * 6.0) * saturate(0.5 - 0.5 * mu);
    // The deeper under the layer, the less of the sky.
    let ambient = mix(from_below + sky_above * mix(0.5, 0.2, clouds.sheet), sky_above * 1.15,
      smoothstep(0.0, 0.8, h));
    // Undersides are no even grey: dark under the thick of a cloud, light where it is thin.
    let under = mix(1.0, 0.62 + 0.75 * exp(-0.3 * depth) + 0.3 * h, clouds.vista);
    let source = day.sun_on * day.sun_color * direct * powder * 3.4 + ambient * under;
    let passed = exp(-d * EXTINCTION * step);
    let part = out.through * (1.0 - passed);
    out.light += source * part;
    out.through *= passed;
    distance += t * part;
    weight += part;
    if out.through < 0.006 {
      out.through = 0.0;
      break;
    }
  }
  if weight > 0.0 {
    out.distance = distance / weight;
    // What is far takes the sky's colour, and none stands out where the march ends.
    let air = air_before(g.camera + ray.dir * out.distance, 0.0);
    // From far off the last kilometres are a few rows of pixels: in a vista they go slowly, or a line is seen.
    let kept = 1.0 - smoothstep(select(0.6, 0.16, VISTA), 1.0, out.distance / FARTHEST);
    out.light = (out.light * air.through + air.light * (1.0 - out.through)) * kept;
    out.through = mix(1.0, out.through, kept);
  }
  return out;
}

fn march_fog(ray: Ray, noise: f32) -> Marched {
  var out = Marched(vec3f(0.0), 1.0, FARTHEST);
  if clouds.fog <= 0.0 {
    return out;
  }
  let highest = clouds.fog_top * 1.7;
  var way = between(g.camera.y, ray.dir.y, -5.0, highest);
  way.y = min(way.y, min(ray.far, way.x + 24000.0));
  if way.x >= way.y {
    return out;
  }
  let within = way.x < 1.0;
  let span = way.y - way.x;
  let to_sun = day.sun_direction;
  let mu = dot(ray.dir, to_sun);
  let phase = 0.55 * hg(mu, 0.7) + 0.45 * hg(mu, 0.15);
  let sky_above = open_sky();
  var weight = 0.0;
  var distance = 0.0;
  var before = 0.0;
  for (var i = 0; i < FOG_STEPS; i++) {
    let x = (f32(i) + 1.0) / f32(FOG_STEPS);
    let next = select(x, x * x, within || span > 2500.0) * span;
    let step = next - before;
    let t = way.x + before + noise * step;
    before = next;
    let p = g.camera + ray.dir * t;
    let at = vec3f(p.x - clouds.drift.x * 0.25, p.y * 1.5 - clouds.time * 0.6, p.z - clouds.drift.y * 0.25);
    let wide = textureSampleLevel(shape_noise, tiled, at / 3100.0, 0.0);
    let small = textureSampleLevel(detail_noise, tiled, at / 420.0, 0.0).r;
    let surface = clouds.fog_top * (0.35 + 1.25 * wide.r * wide.r + 0.28 * (small - 0.5));
    let under = saturate((surface - p.y) / (0.35 * clouds.fog_top));
    if under <= 0.0 {
      continue;
    }
    let sigma = clouds.fog * under * (0.6 + 0.6 * wide.g);
    let over = max(surface - p.y, 0.0) * clouds.fog;
    var source = sky_above * (0.35 + 0.65 * exp(-0.6 * over)) + city_light(p) * 2.0;
    if day.sun_on > 0.0 {
      let lit = sun_light(p).radiance;
      let depth = over / max(to_sun.y, 0.12);
      source += lit * (phase * exp(-depth) + 0.09 * exp(-0.22 * depth)) * 2.2;
    }
    let passed = exp(-sigma * step);
    let part = out.through * (1.0 - passed);
    out.light += source * part;
    out.through *= passed;
    distance += t * part;
    weight += part;
    if out.through < 0.006 {
      out.through = 0.0;
      break;
    }
  }
  if weight > 0.0 {
    out.distance = distance / weight;
    let air = air_to(g.camera + ray.dir * out.distance);
    out.light = out.light * air.through + air.light * (1.0 - out.through);
  }
  return out;
}

@compute @workgroup_size(8, 8)
fn march(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(light_out);
  if any(id.xy >= size) {
    return;
  }
  // One of the four half-size texels that this one stands for, another one each frame.
  let cell = u32(clouds.cell);
  let ray = ray_of(full_pixel(id.xy * 2u + vec2u(cell & 1u, cell >> 1u)));
  let noise = dither(vec2f(id.xy));
  let high = march_clouds(ray, noise);
  let low = march_fog(ray, noise);
  var near = high;
  var far = low;
  if low.distance < high.distance {
    near = low;
    far = high;
  }
  let light = near.light + near.through * far.light;
  let through = near.through * far.through;
  textureStore(light_out, id.xy, vec4f(min(light, vec3f(60000.0)), through));
  textureStore(place_out, id.xy, vec4f(min(near.distance, far.distance), ray.far, 0.0, 0.0));
}

// ---- history ----

@group(1) @binding(9) var fresh_light: texture_2d<f32>;
@group(1) @binding(10) var fresh_place: texture_2d<f32>;
@group(1) @binding(11) var last_light: texture_2d<f32>;
@group(1) @binding(12) var last_place: texture_2d<f32>;

@compute @workgroup_size(8, 8)
fn gather(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(light_out);
  if any(id.xy >= size) {
    return;
  }
  let ray = ray_of(full_pixel(id.xy));
  let small = vec2i(textureDimensions(fresh_light)) - 1;
  let own = vec2i(id.xy / 2u);
  let cell = u32(clouds.cell);
  let mine = all((id.xy & vec2u(1u)) == vec2u(cell & 1u, cell >> 1u));
  // Of the fresh ones around, those whose ray ends as far away count.
  var low = vec4f(1e6);
  var high = vec4f(-1e6);
  var sum = vec4f(0.0);
  var total = 0.0;
  var distance = FARTHEST;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let at = clamp(own + vec2i(x, y), vec2i(0), small);
      let light = textureLoad(fresh_light, at, 0);
      let place = textureLoad(fresh_place, at, 0).xy;
      let apart = abs(place.y - ray.far) / (0.1 * ray.far + 10.0);
      let away = (vec2f(at * 2 + vec2i(vec2u(cell & 1u, cell >> 1u))) - vec2f(id.xy));
      let weight = exp(-dot(away, away) * 0.3) * (exp(-apart * apart) + 1e-4);
      sum += light * weight;
      total += weight;
      if apart < 1.5 {
        low = min(low, light);
        high = max(high, light);
        distance = min(distance, place.x);
      }
    }
  }
  var value = sum / total;
  // Fresh rays that this texel has had itself: the first ones count most, or edges stay as coarse as a quarter.
  var seen = 0.0;
  if mine && clouds.cut == 0.0 {
    value = textureLoad(fresh_light, own, 0);
  }
  if high.a < low.a {
    low = value;
    high = value;
  }
  let world = g.camera + ray.dir * min(distance, ray.far);
  let clip = g.prev_view_proj * vec4f(world, 1.0);
  let uv = vec2f(clip.x, -clip.y) / max(clip.w, 1e-3) * 0.5 + 0.5;
  if clip.w > 0.0 && all(uv > vec2f(0.0)) && all(uv < vec2f(1.0)) {
    let kept = textureLoad(last_place, vec2u(uv * vec2f(size)), 0);
    let was = kept.y;
    // 0: never written.
    if clouds.cut == 0.0 && was > 0.0 && abs(was - ray.far) < 0.15 * ray.far + 30.0 {
      let room = 0.25 * (high - low) + 0.02 * high;
      let last = clamp(textureSampleLevel(last_light, linear_clamp, uv, 0.0), low - room, high + room);
      seen = kept.z;
      let own_share = max(0.18, 1.0 / (seen + 2.0));
      value = mix(value, last, select(select(0.6, 0.93, seen > 0.0), 1.0 - own_share, mine));
    }
  }
  textureStore(light_out, id.xy, max(value, vec4f(0.0)));
  textureStore(place_out, id.xy, vec4f(distance, ray.far, min(seen + select(0.0, 1.0, mine), 8.0), 0.0));
}

// ---- over the picture: the blend does color * a + rgb ----

@vertex
fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return fullscreen(i).position;
}

@fragment
fn fs(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let pixel = vec2u(position.xy);
  let ray = ray_of(pixel);
  let size = vec2i(textureDimensions(last_light)) - 1;
  // Half-size texel t stands on pixel 2t + 1.
  let at = (position.xy - 1.5) * 0.5;
  let base = vec2i(floor(at));
  let f = at - vec2f(base);
  var sum = vec4f(0.0);
  var total = 0.0;
  for (var i = 0; i < 4; i++) {
    let corner = vec2i(i & 1, i >> 1);
    let texel = clamp(base + corner, vec2i(0), size);
    let w = mix(1.0 - f, f, vec2f(corner));
    let apart = abs(textureLoad(last_place, texel, 0).y - ray.far) / (0.08 * ray.far + 5.0);
    let weight = (w.x * w.y + 0.01) * (exp(-apart * apart) + 1e-4);
    sum += textureLoad(last_light, texel, 0) * weight;
    total += weight;
  }
  var value = sum / total;
  if VISTA && ray.far >= FARTHEST {
    // Far clouds are finer than a texel, and every texel has rays of its own: neighbours differ by turns, which is seen as
    // a grid. The mean of points half a texel apart knows no such turns. Beside a roof the picture stays as it is.
    var open = 1.0;
    var place = 0.0;
    var mean = vec4f(0.0);
    for (var i = 0; i < 4; i++) {
      let side = vec2f(f32(i & 1), f32(i >> 1)) - 0.5;
      let there = textureLoad(last_place, clamp(base + vec2i(i & 1, i >> 1) * 3 - 1, vec2i(0), size), 0);
      // As a half float it is a little less.
      open = min(open, step(FARTHEST - 100.0, there.y));
      place += 0.25 * there.x;
      mean += 0.25 * textureSampleLevel(last_light, linear_clamp, (at + side + 0.5) / vec2f(size + 1), 0.0);
    }
    value = mix(value, mean, open * smoothstep(3000.0, 9000.0, place));
  }
  return value;
}
