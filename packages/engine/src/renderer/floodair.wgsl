// The air over a pitch (floodair.ts): what haze, rain and fog swallow, how they shine in the sun and around the lamps, and
// the glare of the lamps on the lens. `SUN_STEPS` and `LAMP_STEPS` are prepended.
@group(1) @binding(0) var depth_map: texture_depth_2d;

fn phase(c: f32, k: f32) -> f32 {
  let d = 1.0 + k * k - 2.0 * k * c;
  return (1.0 - k * k) / (4.0 * PI * d * sqrt(d));
}
// Water in the air throws light forward, and some of it everywhere.
fn drops(c: f32) -> f32 {
  return 0.6 * phase(c, 0.72) + 0.4 * phase(c, 0.0);
}

@vertex
fn vs_air(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return fullscreen(i).position;
}

// How far one looks where there is nothing: the haze lies low.
const SKY_REACH = 260.0;

// What a lamp throws at p, as an intensity: a pitch 80 m away gets `color`.
const AIM = 6400.0;

@fragment
fn fs_air(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let depth = textureLoad(depth_map, vec2u(position.xy), 0);
  let uv = position.xy / g.resolution;
  // Any depth along the pixel gives its ray.
  let ray = normalize(world_from_depth(uv, 0.05) - g.camera);
  // Above the stadium the air is dark and thin.
  var reach = min(SKY_REACH, 60.0 / max(ray.y, 0.01));
  if depth > 0.0 {
    reach = min(distance(world_from_depth(uv, depth), g.camera), 400.0);
  }
  let turn = position.xy + 5.588238 * f32(g.frame % 64u);
  let noise = fract(52.9829189 * fract(dot(turn, vec2f(0.06711056, 0.00583715))));

  let sigma = g.fog_density;
  let swallowed = 1.0 - exp(-sigma * reach);
  var light = vec3f(0.0);
  if sigma > 0.0 {
    // From all around: the sky, and by night the glow of everything that is lit.
    let up = vec3f(0.0, 1.0, 0.0);
    var around = 0.5 * (sky_irradiance(up) + sky_irradiance(-up)) * f32(day.sky > 0.0) + pitch_radiance() * 0.2;
    for (var i = 0u; i < floods.count; i++) {
      around += floods.lamps[i].color * 0.005;
    }
    light = around * swallowed;
  }
  if day.sun_on > 0.0 {
    var open = 0.0;
    for (var i = 0u; i < SUN_STEPS; i++) {
      // Evenly by what each stretch scatters.
      let part = (f32(i) + noise) / f32(SUN_STEPS) * swallowed;
      let p = g.camera + ray * min(-log(max(1.0 - part, 1e-4)) / max(sigma, 1e-6), reach);
      open += dot(sun_shadow_maps(p, vec3f(0.0), 1.0), vec3f(1.0 / 3.0));
    }
    light += day.sun_color * (open / f32(SUN_STEPS) * swallowed * drops(dot(ray, day.sun_direction)));
  }
  // Around the lamps the air is lit a thousand times brighter than over the grass, so that even clear air shows it.
  let thick = sigma + 0.0011 * floods.haze;
  for (var i = 0u; i < floods.count; i++) {
    let lamp = floods.lamps[i];
    // Where the ray passes closest; steps lie at equal angles seen from the lamp (Kulla and Fajardo).
    let to = lamp.position - g.camera;
    let t0 = dot(to, ray);
    let across = ray * t0 - to;
    let along = clamp(dot(across, lamp.axis), -lamp.half_length, lamp.half_length);
    let h = sqrt(dot(across, across) - along * along + 1.5 + lamp.half_height * lamp.half_height);
    let a = atan(-t0 / h);
    let b = atan((reach - t0) / h);
    var sum = 0.0;
    for (var k = 0u; k < LAMP_STEPS; k++) {
      let angle = mix(a, b, (f32(k) + noise) / f32(LAMP_STEPS));
      let t = t0 + h * tan(angle);
      let p = g.camera + ray * t;
      let away = p - lamp.position - lamp.axis * along;
      let d = max(length(away), 0.5);
      // Aimed at the pitch: most of it goes down and in.
      let aim = normalize(vec3f(0.0, 0.0, 0.0) - lamp.position);
      let cone = smoothstep(0.1, 0.85, dot(away / d, aim));
      sum += cone * exp(-thick * (t + d)) * drops(dot(ray, -away / d));
    }
    // A long bank is spread over its length.
    let spread = 1.0 / (1.0 + lamp.half_length / h);
    light += lamp.color * (AIM * thick * (b - a) / h * spread * sum / f32(LAMP_STEPS));
  }
  return vec4f(light, swallowed);
}

// ---- glare ----

struct Glare {
  @builtin(position) clip: vec4f,
  @location(0) at: vec2f, // -1..1
  @location(1) @interpolate(flat) color: vec3f,
  @location(2) @interpolate(flat) turn: f32,
}
const STARS = 6u; // per lamp, along it: floodair.ts has a copy
const TAPS = 6u;

@vertex
fn vs_glare(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Glare {
  var out: Glare; // all zero: draws nothing
  let lamp = floods.lamps[instance / STARS];
  let i = instance % STARS;
  let count = clamp(u32(lamp.half_length / 3.5), 1u, STARS);
  if i >= count || floods.glare <= 0.0 {
    return out;
  }
  let along = ((f32(i) + 0.5) / f32(count) * 2.0 - 1.0) * lamp.half_length;
  let p = lamp.position + lamp.axis * along;
  let centre = g.view_proj * vec4f(p, 1.0);
  if centre.w < 1.0 {
    return out;
  }
  let to = normalize(g.camera - p);
  let aim = normalize(-lamp.position * vec3f(0.6, 1.0, 0.6));
  let facing = smoothstep(0.15, 0.95, dot(to, aim));
  // How much of the lamp is in sight: a few places on it against the picture's depth.
  let size = vec2f(textureDimensions(depth_map));
  var seen = 0.0;
  for (var k = 0u; k < TAPS; k++) {
    let q = p + lamp.axis * ((f32(k % 3u) - 1.0) * 1.2) + vec3f(0.0, (f32(k / 3u) - 0.5) * 0.8, 0.0) + to * 1.6;
    let clip = g.view_proj * vec4f(q, 1.0);
    let uv = clip.xy / clip.w * vec2f(0.5, -0.5) + 0.5;
    if all(uv > vec2f(0.0)) && all(uv < vec2f(1.0)) {
      seen += f32(textureLoad(depth_map, vec2u(uv * size), 0) <= clip.z / clip.w);
    }
  }
  seen /= f32(TAPS);
  let power = facing * seen * floods.glare;
  if power <= 0.001 {
    return out;
  }
  let corner = vec2f(f32((0x32u >> vertex) & 1u), f32((0x2cu >> vertex) & 1u)) * 2.0 - 1.0;
  // A part of the picture's height, whatever the lens: it is made in the lens.
  let radius = 0.16 * (0.5 + 0.5 * power);
  let aspect = g.resolution.y / g.resolution.x;
  out.clip = vec4f(centre.xy + corner * 2.0 * radius * vec2f(aspect, 1.0) * centre.w, centre.w, centre.w);
  out.at = corner;
  let strongest = max(max(lamp.color.r, lamp.color.g), lamp.color.b);
  out.color = lamp.color / max(strongest, 1e-4) * (power * min(strongest * 1.2, 1.0) * 2.4 / sqrt(f32(count)));
  out.turn = 0.12 + 0.05 * f32(i % 3u);
  return out;
}

@fragment
fn fs_glare(in: Glare) -> @location(0) vec4f {
  let r = length(in.at);
  if r >= 1.0 {
    discard;
  }
  let edge = (1.0 - r) * (1.0 - r);
  let halo = 0.02 / (0.012 + r * r) * edge;
  // Eight blades of the iris: eight rays, every other one short.
  let angle = atan2(in.at.y, in.at.x) + in.turn;
  let blade = abs(fract(angle * 4.0 / PI) - 0.5) * PI / 4.0; // from the nearest ray
  let odd = (u32(floor(angle * 4.0 / PI) + 16.0) & 1u) == 1u;
  let long = select(1.0, 0.5, odd);
  let wide = 0.006 + 0.004 * r;
  let ray = exp(-pow(blade * r / wide, 2.0)) * pow(max(1.0 - r / long, 0.0), 2.0);
  let tint = mix(vec3f(1.0), vec3f(0.75, 0.9, 1.25), r);
  return vec4f(in.color * tint * (halo + 0.8 * ray), 0.0);
}
