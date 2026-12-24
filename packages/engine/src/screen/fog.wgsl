// Light injection: per froxel the light scattered towards the camera per metre (rgb) and the
// extinction per metre (a), blended with last frame's.
@group(1) @binding(0) var out_volume: texture_storage_3d<rgba16float, write>;
@group(1) @binding(1) var last_volume: texture_3d<f32>;

// Lifts scattering by lights over what the air swallows: at physical strength the thin air that keeps
// the far end of the hall readable would show no beams. Headlights (the spots) get more, so their
// cones read from the side and from behind; lamps at that gain would grey out the hall.
const LAMP_GAIN = 0.8;
const BEAM_GAIN = 3.0;
// Looking into a headlight the forward scattering is strong enough alone: more hides the car.
const DAZZLE_GAIN = 0.35;
const BEAM_ROOT = vec2f(0.2, 3.0);
// How fast old light leaves, per second: beams must not trail the car.
const FORGET = 6.3;
// Air beyond the building is clearer, or the skyline would drown.
const CLEARING = vec2f(35.0, 100.0);
const DECK_HEIGHT = 3.4;
// The same lift for sunlight that falls in under a roof; in the open it would only be haze.
const SHAFT_GAIN = 8.0;

fn hash(p: vec3u) -> f32 {
  var h = (p.x * 0x8da6b343u) ^ (p.y * 0xd8163841u) ^ (p.z * 0xcb1ab31fu);
  h = (h ^ (h >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  return f32(h >> 8u) / 16777216.0;
}

fn value_noise(p: vec3f) -> f32 {
  let i = vec3u(vec3i(floor(p)));
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let x0 = mix(hash(i), hash(i + vec3u(1u, 0u, 0u)), u.x);
  let x1 = mix(hash(i + vec3u(0u, 1u, 0u)), hash(i + vec3u(1u, 1u, 0u)), u.x);
  let x2 = mix(hash(i + vec3u(0u, 0u, 1u)), hash(i + vec3u(1u, 0u, 1u)), u.x);
  let x3 = mix(hash(i + vec3u(0u, 1u, 1u)), hash(i + vec3u(1u, 1u, 1u)), u.x);
  return mix(mix(x0, x1, u.y), mix(x2, x3, u.y), u.z);
}

fn density(p: vec3f, distance: f32) -> f32 {
  let drift = vec3f(0.21, 0.03, 0.13) * g.time;
  let noise = value_noise(p * vec3f(0.22, 0.45, 0.22) + drift) * 0.7
    + value_noise(p * 0.7 - drift * 1.7) * 0.3;
  if day.land_size > 0.0 {
    let air = air_density(p.y);
    return air.x + air.y * (0.4 + 1.2 * noise);
  }
  if day.sun_on > 0.0 || floods.on != 0u {
    // Open air by day: an even haze that thins with height, no garage storeys.
    return g.fog_density * (0.6 + 0.8 * noise) * exp(-max(p.y, 0.0) / 30.0);
  }
  if g.fog_far > 0.0 {
    // Rooms: still air, without the garage's layer over each deck.
    return g.fog_density * (0.4 + 0.6 * noise);
  }
  let height = p.y - floor(p.y / DECK_HEIGHT) * DECK_HEIGHT;
  return g.fog_density * (0.2 + 0.8 * noise) * (1.0 + 0.7 * exp(-height * 1.6))
    * (1.0 - 0.9 * smoothstep(CLEARING.x, CLEARING.y, distance));
}

fn henyey_greenstein(cos_angle: f32, k: f32) -> f32 {
  let d = 1.0 + k * k - 2.0 * k * cos_angle;
  return (1.0 - k * k) / (4.0 * PI * d * sqrt(d));
}

// View distance at s in [0, 1] through the volume, the mapping of fog_at.
fn slice_distance(s: f32) -> f32 {
  return FOG_NEAR * pow(fog_far() / FOG_NEAR, s);
}

fn in_scatter(p: vec3f, ray: vec3f, soften: f32) -> vec3f {
  var sum = vec3f(0.0);
  // How much of the open sky is missing here.
  var closed = 0.0;
  if day.sky > 0.0 {
    // What reaches this place, so that air under a roof does not glow.
    let up = vec3f(0.0, 1.0, 0.0);
    let above = indirect_light(p, up);
    sum += 0.5 * (above + indirect_light(p, -up));
    let grey = vec3f(1.0 / 3.0);
    closed = saturate(1.0 - dot(above, grey) / max(dot(sky_irradiance(up), grey), 1e-5));
  }
  if day.sun_on > 0.0 {
    let sun = sun_light(p);
    let c = dot(sun.to_light, ray);
    sum += (1.0 + SHAFT_GAIN * closed) * sun.radiance
      * mix(henyey_greenstein(c, 0.0), henyey_greenstein(c, 0.7), 0.5);
  }
  if floods.on != 0u {
    // Thin air shows the lamps' cones only a little: `Floods.haze` says how much. Never where the lamps do not shine.
    for (var i = 0u; i < floods.count; i++) {
      let light = flood_light(i, p);
      let c = dot(light.to_light, ray);
      let phase = mix(henyey_greenstein(c, 0.0), henyey_greenstein(c, 0.7), 0.5);
      sum += light.radiance * (phase * flood_static(i, p, vec3f(0.0)));
    }
  }
  let list = lights_near(p);
  for (var i = 0u; i < list.count; i++) {
    let index = light_index(list, i);
    if lights[index].no_air > 0.0 {
      continue;
    }
    let light = sample_light(index, p);
    if all(light.radiance == vec3f(0.0)) {
      continue;
    }
    // A froxel cannot resolve the inverse square peak next to a lamp; without the limit it sparkles.
    let radiance = min(light.radiance, lights[index].color * soften);
    let c = dot(light.to_light, ray);
    let beam = mix(BEAM_GAIN, DAZZLE_GAIN, smoothstep(0.2, 0.85, c));
    // The beam builds up over the first metres, or its root would hide the car's own nose.
    let root = smoothstep(BEAM_ROOT.x, BEAM_ROOT.y, distance(p, lights[index].position));
    let gain = select(LAMP_GAIN, beam * root, lights[index].kind == 1.0);
    sum += gain * radiance * mix(henyey_greenstein(c, -0.2), henyey_greenstein(c, 0.75), 0.6);
  }
  return sum;
}

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out_volume);
  if any(id >= size) {
    return;
  }
  var offset = vec3f(0.5);
  if TAA {
    // R3 sequence, shifted per froxel.
    let n = f32(g.frame % 64u);
    let shift = vec3f(hash(id), hash(id.yzx + 17u), hash(id.zxy + 41u));
    offset = fract(shift + n * vec3f(0.8191725, 0.6710436, 0.5497005));
    offset = vec3f(0.25 + 0.5 * offset.xy, offset.z);
  }
  let uv = (vec2f(id.xy) + offset.xy) / vec2f(size.xy) + g.jitter;
  let distance = slice_distance((f32(id.z) + offset.z) / f32(size.z));
  let p = world_from_depth(uv, g.near / distance);
  let ray = normalize(p - g.camera);
  let radius = max(0.6, 0.06 * distance);
  let sigma = density(p, distance);
  let light = in_scatter(p, ray, 1.0 / (radius * radius)) + g.fog_color;
  var value = clamp(max(vec4f(light * sigma, sigma), vec4f(0.0)), vec4f(0.0), vec4f(64000.0));

  let centre_uv = (vec2f(id.xy) + 0.5) / vec2f(size.xy) + g.jitter;
  let centre_distance = slice_distance((f32(id.z) + 0.5) / f32(size.z));
  let centre = world_from_depth(centre_uv, g.near / centre_distance);
  let clip = g.prev_view_proj * vec4f(centre, 1.0);
  if clip.w > FOG_NEAR {
    let last_uv = vec2f(clip.x, -clip.y) / clip.w * 0.5 + 0.5;
    let at = vec3f(last_uv, log(clip.w / FOG_NEAR) / log(fog_far() / FOG_NEAR));
    if all(at >= vec3f(0.0)) && all(at <= vec3f(1.0)) {
      let last = textureSampleLevel(last_volume, linear_clamp, at, 0.0);
      // Extinction 0 marks a volume that was never written.
      if last.a > 0.0 {
        value = mix(value, last, clamp(exp(-g.dt * FORGET), 0.8, 0.95));
      }
    }
  }
  textureStore(out_volume, id, value);
}
