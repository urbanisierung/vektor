// Water over the finished, fogged opaque picture, of which it has a copy: what lies below is bent, dimmed and
// covered by what the surface mirrors. After common, land.wgsl and brdf.wgsl.
struct WaterInfo {
  held: f32, // 0 runs, 1 stands like glass
  tide: f32, // seconds it has run: stands still while it is held
  top: f32, // highest and lowest point
  foot: f32,
  absorb: vec3f, // per metre
  kind: f32, // 0 still, 1 river, 2 sea, 3 fall, -1 hidden
  low: vec2f, // x and z it covers
  high: vec2f,
}
struct Foot {
  at: vec3f,
  reach: f32, // how far the pool boils, metres; 0: none
}
struct Waters {
  wind: vec2f,
  steps: u32, // of the screen-space march
  under: f32, // height of the surface over the camera's place while it is under water, else -1e6
  feet: array<Foot, 6>, // of the nearest falls
  murk: vec3f, // what the camera's water swallows per metre
  land_steps: u32, // of the march over the heights
  list: array<WaterInfo, WATERS>,
}
@group(1) @binding(0) var<uniform> land: Land;
@group(1) @binding(1) var<uniform> waters: Waters;
@group(1) @binding(2) var behind_map: texture_2d<f32>;
@group(1) @binding(3) var depth_map: texture_depth_2d;
@group(1) @binding(4) var wave_map: texture_2d<f32>;
@group(1) @binding(5) var wave_sampler: sampler;
@group(1) @binding(6) var ground_heights: texture_2d<f32>;
@group(1) @binding(7) var ground_map: texture_2d_array<f32>;
@group(1) @binding(8) var fog_volume: texture_3d<f32>;

const UP = vec3f(0.0, 1.0, 0.0);
const GRAVITY = 9.81;

struct Wet {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) flow: vec2f,
  @location(3) rim: f32, // falls: 0 at the sides; level water: how far it is held
  @location(4) @interpolate(flat) id: u32,
}

@vertex
fn vs(
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) flow: vec2f,
  @location(3) rim: f32,
  @location(4) id: u32,
) -> Wet {
  let kind = waters.list[id].kind;
  let shown = kind >= 0.0;
  // Where one stretch goes on in another, half of each: no hard line between ice and river.
  let level = kind < 2.0;
  let beside = waters.list[select(id, u32(rim), level)].held;
  let edge = select(rim, 0.5 * (waters.list[id].held + beside), level);
  let clip = select(vec4f(0.0), g.view_proj * vec4f(position, 1.0), shown);
  return Wet(clip, position, normal, flow, edge, id);
}

// ---- the land below ----

fn land_height(xz: vec2f) -> f32 {
  let last = f32(land.side) - 1.0;
  let q = ground_at(xz);
  if any(q < vec2f(0.0)) || any(q > vec2f(last)) {
    return -1e3; // nothing known: deep
  }
  let c = min(floor(q), vec2f(last - 1.0));
  let f = q - c;
  let i = vec2u(c);
  let a = textureLoad(ground_heights, i, 0).r;
  let b = textureLoad(ground_heights, i + vec2u(1u, 0u), 0).r;
  let d = textureLoad(ground_heights, i + vec2u(0u, 1u), 0).r;
  let e = textureLoad(ground_heights, i + vec2u(1u, 1u), 0).r;
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

// ---- the sea's swell ----

const SWELL = 6u;
// Direction against the wind's, wave length and height in metres for a wind of 5 m/s.
const SWELLS = array<vec4f, 6>(
  vec4f(0.98, 0.17, 37.0, 0.17), vec4f(0.91, -0.42, 23.0, 0.12), vec4f(0.79, 0.61, 13.7, 0.07),
  vec4f(0.99, -0.1, 8.3, 0.042), vec4f(0.62, -0.78, 5.1, 0.024), vec4f(0.87, 0.5, 3.1, 0.013),
);
struct Swell {
  offset: vec3f,
  slope: vec2f,
  crest: f32, // 0..1, near the top of a steep wave
}
// `spacing`: waves shorter than a few of these are left out.
fn swell(xz: vec2f, t: f32, calm: f32, spacing: f32) -> Swell {
  let speed = length(waters.wind);
  let along = select(vec2f(1.0, 0.0), waters.wind / speed, speed > 0.1);
  let strength = clamp(speed / 5.0, 0.25, 2.0) * calm;
  var list = SWELLS;
  var out = Swell(vec3f(0.0), vec2f(0.0), 0.0);
  for (var i = 0u; i < SWELL; i++) {
    let w = list[i];
    let dir = vec2f(w.x * along.x - w.y * along.y, w.x * along.y + w.y * along.x);
    let k = 2.0 * PI / w.z;
    let seen = smoothstep(2.0 * spacing, 5.0 * spacing, w.z);
    let height = w.w * strength * seen;
    let phase = k * dot(dir, xz) - sqrt(GRAVITY * k) * t + f32(i) * 1.7;
    let s = sin(phase);
    let c = cos(phase);
    out.offset += vec3f(dir.x * c * height * -0.7, height * s, dir.y * c * height * -0.7);
    out.slope += dir * (k * height * c);
    out.crest += height * k * s;
  }
  return out;
}

const RINGS = 112u;
const SPOKES = 160u;
const HORIZON = 15000.0;

// Rings around the camera, finer up close; two triangles per piece.
@vertex
fn vs_sea(@builtin(vertex_index) vertex: u32, @builtin(instance_index) id: u32) -> Wet {
  let water = waters.list[id];
  // From the horizon inwards: nearer waves cover those behind them.
  let piece = RINGS * SPOKES - 1u - vertex / 6u;
  let corner = vertex % 6u;
  let out_one = u32(corner == 2u || corner == 4u || corner == 5u);
  let round_one = u32(corner == 1u || corner == 2u || corner == 4u);
  let ring = piece / SPOKES + out_one;
  let turn = 2.0 * PI * (f32(piece % SPOKES + round_one) + 0.5 * f32(ring % 2u)) / f32(SPOKES);
  let e = f32(ring) / f32(RINGS);
  let radius = select(0.0, 1.2 * pow(HORIZON / 1.2, e), ring > 0u);
  var xz = clamp(g.camera.xz + radius * vec2f(cos(turn), sin(turn)), water.low, water.high);
  let spacing = max(radius * 0.085, 0.4);
  let calm = 0.2 + 0.8 * smoothstep(0.3, 7.0, water.top - land_height(xz));
  let s = swell(xz, water.tide, calm, spacing);
  let p = vec3f(xz.x, water.top, xz.y) + s.offset;
  let clip = select(vec4f(0.0), g.view_proj * vec4f(p, 1.0), water.kind >= 0.0);
  // The place at rest: waves are looked up there.
  return Wet(clip, vec3f(p.x, p.y, p.z), UP, xz, 1.0, id);
}

// ---- small waves ----

struct Ripples {
  slope: vec2f,
  foam: f32,
  frost: f32,
}
fn wave_at(uv: vec2f, dx: vec2f, dy: vec2f, scale: f32) -> vec4f {
  return textureSampleGrad(wave_map, wave_sampler, uv / scale, dx / scale, dy / scale);
}
// Three copies of the pattern crossing each other.
fn ripples(p: vec2f, dx: vec2f, dy: vec2f, t: f32) -> vec2f {
  let turned = mat2x2f(0.6, 0.8, -0.8, 0.6);
  let along = normalize(waters.wind + vec2f(1e-3, 0.0));
  let a = wave_at(p - along * t * 0.55, dx, dy, 7.3).xy;
  let b = wave_at(turned * p + vec2f(0.21, -0.37) * t, turned * dx, turned * dy, 3.1).xy;
  let c = wave_at(p + vec2f(-0.16, 0.12) * t, dx, dy, 23.0).xy;
  return a * 0.45 + (b * turned) * 0.3 + c * 0.5;
}
// Carried by a flow that differs from place to place: two copies that start anew in turns.
fn carried(p: vec2f, dx: vec2f, dy: vec2f, flow: vec2f, t: f32, scale: f32) -> vec4f {
  let beat = t * 0.55;
  let one = fract(beat);
  let two = fract(beat + 0.5);
  let a = wave_at(p - flow * one / 0.55 + floor(beat) * vec2f(1.7, 3.1), dx, dy, scale);
  let b = wave_at(p - flow * two / 0.55 + floor(beat + 0.5) * vec2f(2.3, 1.1) + 5.0, dx, dy, scale);
  return mix(a, b, abs(2.0 * one - 1.0));
}

// ---- what the surface mirrors ----

fn dither(pixel: vec2f) -> f32 {
  let q = pixel + 5.588238 * f32(g.frame % 64u) * f32(any(g.jitter != vec2f(0.0)));
  return fract(52.9829189 * fract(dot(q, vec2f(0.06711056, 0.00583715))));
}
fn screen_of(p: vec3f) -> vec3f {
  let clip = g.view_proj * vec4f(p, 1.0);
  let w = max(clip.w, g.near);
  return vec3f(clip.xy / w * vec2f(0.5, -0.5) + 0.5, w);
}
fn depth_at(uv: vec2f) -> f32 {
  let size = vec2f(textureDimensions(depth_map));
  return textureLoad(depth_map, vec2u(clamp(uv * size, vec2f(0.0), size - 1.0)), 0);
}
fn behind(uv: vec2f) -> vec3f {
  return textureSampleLevel(behind_map, linear_clamp, uv, 0.0).rgb;
}

// Light along r from p: the screen, then the land from its heights, then the sky.
fn mirrored(p: vec3f, r: vec3f, rough: f32, pixel: vec2f) -> vec3f {
  let away = distance(p, g.camera);
  let start = dither(pixel);
  let steps = waters.steps;
  if steps > 0u {
    var before = 0.0;
    let first = 0.25 + 0.012 * away;
    let growth = pow(max(300.0, 2.0 * away) / first, 1.0 / f32(steps));
    var t = first * mix(0.6, 1.0, start);
    for (var i = 0u; i < steps; i++) {
      let at = screen_of(p + r * t);
      if any(at.xy < vec2f(0.0)) || any(at.xy > vec2f(1.0)) {
        break;
      }
      let there = view_distance(depth_at(at.xy));
      if there < at.z && at.z - there < 0.7 * (t - before) + 0.4 {
        // Between the last two steps.
        var near = before;
        var far = t;
        for (var k = 0; k < 5; k++) {
          let middle = 0.5 * (near + far);
          let q = screen_of(p + r * middle);
          if view_distance(depth_at(q.xy)) < q.z { far = middle; } else { near = middle; }
        }
        let hit = screen_of(p + r * far);
        // What lies below the water is not mirrored.
        if world_from_depth(hit.xy, depth_at(hit.xy)).y > p.y - 0.05 {
          return behind(hit.xy);
        }
      }
      before = t;
      t *= growth;
    }
  }
  var t = 6.0 * mix(0.7, 1.2, start);
  for (var i = 0u; i < waters.land_steps; i++) {
    let q = p + r * t;
    let h = land_height(q.xz);
    if h > q.y {
      let uv = ground_uv(q.xz);
      let shape = textureSampleLevel(ground_map, linear_clamp, uv, 0, 1.0);
      let n = vec3f(shape.x, sqrt(max(1.0 - dot(shape.xy, shape.xy), 0.0)), shape.y);
      let colour = textureSampleLevel(ground_map, linear_clamp, uv, 1, 1.0).rgb;
      return colour * (ambient_light(n) + day.sun_on * day.sun_color * max(dot(n, day.sun_direction), 0.0) / PI);
    }
    t += max((q.y - h) * 0.8, t * 0.28);
  }
  if day.sky == 0.0 {
    return g.ambient;
  }
  return sky_radiance(vec3f(r.x, max(r.y, 0.004), r.z), rough);
}

// Light on something white and rough at p.
fn on_white(p: vec3f, n: vec3f, sun: vec3f, through: f32) -> vec3f {
  let facing = dot(n, day.sun_direction);
  var sum = ambient_light(n) + sun * mix(max(facing, 0.0), 0.5 + 0.5 * abs(facing), through) / PI;
  let list = lights_near(p);
  for (var i = 0u; i < list.count; i++) {
    let light = sample_light(light_index(list, i), p);
    sum += light.radiance * mix(max(dot(n, light.to_light), 0.0), 0.6, through) / PI;
  }
  return sum;
}
fn glints(p: vec3f, n: vec3f, v: vec3f, r: vec3f, rough: f32, f0: f32, sun: vec3f) -> vec3f {
  var sum = vec3f(0.0);
  if day.sun_on > 0.0 {
    let disk = sun_disk(r);
    let f = fresnel(vec3f(f0), dot(v, normalize(v + disk.to_light)));
    sum += sun * f * ggx(n, v, disk.to_light, rough, disk);
  }
  let list = lights_near(p);
  for (var i = 0u; i < list.count; i++) {
    let index = light_index(list, i);
    let light = sample_light(index, p);
    let source = lamp(index, p, light, r);
    sum += light.radiance * fresnel(vec3f(f0), dot(v, normalize(v + source.to_light)))
      * ggx(n, v, source.to_light, rough, source);
  }
  return sum;
}

struct Pixel {
  @location(0) color: vec4f,
  @location(1) velocity: vec2f,
}
fn finish(in: Wet, color: vec3f) -> Pixel {
  let previous = g.prev_view_proj * vec4f(in.world, 1.0);
  var velocity = vec2f(0.0);
  if previous.w > 0.0 {
    velocity = in.clip.xy / g.resolution - g.jitter
      - (previous.xy / previous.w * vec2f(0.5, -0.5) + 0.5);
  }
  return Pixel(vec4f(color, 1.0), velocity);
}

// Frost on water that is held: how much covers it, and its own grain.
struct Frost {
  cover: f32,
  grain: f32,
  slope: vec2f,
}
// `open`: 0 where it starts to grow, 1 where it comes last.
fn frost_at(p: vec2f, dx: vec2f, dy: vec2f, open: f32, held: f32) -> Frost {
  if held <= 0.0 {
    return Frost(0.0, 0.0, vec2f(0.0));
  }
  let large = wave_at(p, dx, dy, 2.3);
  let small = wave_at(p.yx + 3.0, dx.yx, dy.yx, 0.61);
  let patchy = wave_at(p + 11.0, dx, dy, 37.0);
  let grain = max(large.w, 0.75 * small.w);
  // Crystals run ahead of the closed sheet.
  let reach = held * 1.1 - open - 0.9 * (0.4 - patchy.z) - 0.3;
  let sheet = smoothstep(0.1, 0.5, reach);
  let ahead = smoothstep(-0.5, 0.15, reach) * smoothstep(0.3, 0.65, grain);
  return Frost(saturate(max(sheet * (0.62 + 0.38 * grain), 0.85 * ahead)), grain, small.xy + large.xy * 0.5);
}
fn frosted(p: vec3f, n: vec3f, v: vec3f, frost: Frost, sun: vec3f) -> vec3f {
  let bumpy = normalize(n + vec3f(frost.slope.x, 0.0, frost.slope.y) * 0.5);
  let white = mix(vec3f(0.5, 0.63, 0.76), vec3f(0.86, 0.92, 0.97), frost.grain);
  var light = white * on_white(p, bumpy, sun, 0.25);
  // Single crystals that catch the light, larger with distance so that they do not flicker.
  let size = exp2(ceil(log2(max(distance(p, g.camera) * 0.0016, 0.004))));
  let cell = vec3i(floor(p / size));
  var h = vec3u(cell) * vec3u(1597334673u, 3812015801u, 2798796415u);
  let one = (h.x ^ h.y ^ h.z) * 1597334673u;
  h = vec3u(one, one * 16807u, one * 48271u);
  let facet = normalize(n + (vec3f(h >> vec3u(8u)) / 8388608.0 - 1.0) * 0.8);
  let spark = pow(saturate(dot(reflect(-v, facet), day.sun_direction)), 90.0) * 5.0;
  light += sun * spark * frost.grain * day.sun_on;
  return light;
}

// Bubbles and cracks shut in below the surface of held water, seen at two depths.
fn inclusions(p: vec3f, v: vec3f, dx: vec2f, dy: vec2f) -> f32 {
  let into = -v.xz / sqrt(max(1.0 + 0.8 * v.y * v.y, 1.0)) * 0.75;
  let a = wave_at(p.xz + into * 0.12, dx, dy, 3.7);
  let b = wave_at(p.zx + into.yx * 0.5 + 4.0, dx.yx, dy.yx, 9.1);
  return smoothstep(0.62, 0.95, a.z) * 0.3 + smoothstep(0.6, 0.9, b.z) * 0.22;
}

@fragment
fn fs(in: Wet, @builtin(front_facing) front: bool) -> Pixel {
  let water = waters.list[in.id];
  let sea = water.kind == 2.0;
  let p = in.world;
  let rest = select(p.xz, in.flow, sea);
  let dx = dpdx(rest);
  let dy = dpdy(rest);
  if sea && (any(rest <= water.low) || any(rest >= water.high)) {
    discard;
  }
  let uv = in.clip.xy / g.resolution;
  let to_eye = g.camera - p;
  let away = length(to_eye);
  let v = to_eye / away;
  let own = view_distance(in.clip.z);
  let t = water.tide;
  let held = smoothstep(0.0, 1.0, select(in.rim, water.held, sea));

  // What lies below, straight through.
  let floor_depth = depth_at(uv);
  let floor_at = world_from_depth(uv, max(floor_depth, 1e-6));
  let column = max(p.y - land_height(p.xz), 0.0);
  let deep = min(max(p.y - floor_at.y, 0.0), max(column, 0.0) + 0.5);

  // The shape of the surface.
  var slope = vec2f(0.0);
  var foam = 0.0;
  let pattern = wave_at(rest, dx, dy, 4.7);
  if sea {
    let calm = 0.2 + 0.8 * smoothstep(0.3, 7.0, column);
    let footprint = max(length(dx), length(dy));
    let s = swell(rest, t, calm, max(footprint, 0.2));
    slope = s.slope + ripples(rest, dx, dy, t) * 0.62;
    foam = smoothstep(0.24, 0.5, s.crest) * 0.7;
    // Breakers run up the beach, one after the other.
    let bend = 2.4 * noise2(rest * 0.045) + 0.7 * noise2(rest * 0.2);
    let beat = column * 2.6 + t * 0.75 + bend;
    let crest = pow(0.5 + 0.5 * sin(beat), 5.0);
    foam += (crest * 1.1 + 0.25) * smoothstep(1.7, 0.25, column) * smoothstep(-0.02, 0.05, column);
    slope += vec2f(0.12, 0.2) * cos(beat) * smoothstep(1.7, 0.4, column);
  } else {
    let flow = in.flow;
    let speed = length(flow);
    let still = wave_strength();
    slope = ripples(rest, dx, dy, t) * still;
    if speed > 0.02 {
      // Quick and shallow water is rough.
      let shallow = smoothstep(1.4, 0.2, column);
      let wild = saturate(speed / 3.0) * (0.55 + 0.9 * shallow);
      let a = carried(rest, dx, dy, flow, t, 2.9);
      let b = carried(rest * 1.0 + 7.0, dx, dy, flow * 0.8, t * 1.13, 1.1);
      slope += (a.xy * 0.9 + b.xy * 0.5) * wild;
      foam += smoothstep(1.05, 1.55, wild + a.z * 0.8 + 0.25 * b.z) * 0.9;
    }
    // Where the water meets the land.
    foam += smoothstep(0.16, 0.02, deep) * 0.4 * smoothstep(0.02, 1.0, speed);
  }
  for (var i = 0u; i < 6u; i++) {
    let foot = waters.feet[i];
    if foot.reach <= 0.0 || abs(foot.at.y - p.y) > 3.0 {
      continue;
    }
    let off = p.xz - foot.at.xz;
    let d = length(off) / foot.reach;
    if d < 3.0 {
      let boil = carried(rest, dx, dy, off / max(length(off), 0.1) * 1.6, t, 1.9);
      let near = exp(-1.6 * d * d);
      slope += boil.xy * 1.7 * near + off / max(length(off), 0.1) * sin(length(off) * 3.4 - t * 6.5) * 0.12 * exp(-d);
      foam += smoothstep(0.35, 0.95, near * 1.15 + (boil.z - 0.35) * exp(-0.55 * d * d));
    }
  }
  let lace = smoothstep(0.2, 0.75, pattern.z + foam - 0.55);
  foam = saturate(foam) * mix(lace, 1.0, saturate(foam - 0.75) * 2.0) * (1.0 - 0.75 * held);
  slope *= mix(1.0, 0.75, held);

  // Waves smaller than a pixel spread the light instead of moving it.
  let blur = saturate(log2(max(max(length(dx), length(dy)) * 70.0, 1.0)) / 8.0);
  let rough = mix(0.035, 0.24, blur) * mix(1.0, 0.7, held);
  let side = select(-1.0, 1.0, front);
  var n = normalize(vec3f(-slope.x, 1.0, -slope.y));
  // Seen flat, no wave turns away from the eye.
  let grazing = dot(n, v * vec3f(1.0, side, 1.0));
  n = normalize(n + v * vec3f(1.0, side, 1.0) * max(0.02 - grazing, 0.0));
  n *= side;

  let sun = day.sun_on * day.sun_color * sun_shadow(p, UP);
  let r0 = reflect(-v, n);
  if !front {
    // From below: a round window to the sky, around it the water mirrors itself.
    let bent = refract(-v, n, 1.33);
    let murk = exp(-water.absorb * 4.0) * ambient_light(UP) * 0.25;
    if dot(bent, bent) < 0.5 {
      return finish(in, murk);
    }
    let f = pow(1.0 - saturate(dot(bent, -n)), 5.0);
    return finish(in, mix(behind(clamp(uv + n.xz * 0.06, vec2f(0.0), vec2f(1.0))), murk, f));
  }

  // Bent by the waves, but never to something in front of the water.
  let push = (g.view * vec4f(n - UP, 0.0)).xy * vec2f(1.0, -1.0) * g.proj[1].y * vec2f(g.resolution.y / g.resolution.x, 1.0);
  let bend = min(deep, 3.0) * mix(0.28, 0.5, held) / max(away, 1.0);
  var at = clamp(uv + push * bend, vec2f(0.0), vec2f(1.0));
  var below = depth_at(at);
  if view_distance(below) < own {
    at = uv;
    below = floor_depth;
  }
  let thick = distance(world_from_depth(at, max(below, 1e-6)), p);
  let let_through = exp(-water.absorb * min(thick, 60.0) * mix(1.0, 0.7, held));
  let body = pow(exp(-water.absorb), vec3f(2.2));
  let glow = body * (ambient_light(UP) * 0.42 + sun * max(day.sun_direction.y, 0.15) * 0.06) * (1.0 - let_through);

  let f = 0.02 + 0.98 * pow(1.0 - saturate(dot(n, v)), 5.0) * mix(1.0, 0.72, blur);
  let r = normalize(vec3f(r0.x, abs(r0.y) + 0.01, r0.z));
  var above = mirrored(p, r, rough, in.clip.xy) * f;
  above += glints(p, n, v, r, rough, 0.02, sun);
  above += glow * (1.0 - f);
  var share = (1.0 - f) * let_through;

  if held > 0.0 {
    let shut = inclusions(p, v, dx, dy) * held * smoothstep(0.05, 0.5, deep);
    above = mix(above, vec3f(0.75, 0.86, 0.95) * on_white(p, UP, sun, 0.6), shut);
    share *= 1.0 - shut;
  }
  if foam > 0.002 {
    let white = vec3f(0.82, 0.86, 0.88) * on_white(p, n, sun, 0.4);
    above = mix(above, white, foam);
    share *= 1.0 - foam;
  }
  let frost = frost_at(rest, dx, dy, saturate(min(column, deep + 0.2) / 1.3), held);
  if frost.cover > 0.0 {
    above = mix(above, frosted(p, UP, v, frost, sun), frost.cover);
    share *= 1.0 - frost.cover;
  }
  let covers = 1.0 - share;
  let air = air_to(p); // what lies below has its own already
  above = above * air.through + air.light * covers;
  let fog = fog_at(fog_volume, uv, own);
  // At its very edge water is thinner than a film.
  let film = smoothstep(0.0, 0.035, distance(floor_at, p));
  let color = above * (1.0 - fog.a) + fog.rgb * covers + behind(at) * share;
  return finish(in, mix(behind(uv), color, max(film, frost.cover)));
}

fn wave_strength() -> f32 {
  return clamp(length(waters.wind) * 0.06, 0.05, 0.6);
}
fn hash_at(p: vec2i) -> f32 {
  let q = bitcast<vec2u>(p) * vec2u(1597334673u, 3812015801u);
  return f32(((q.x ^ q.y) * 1597334673u) >> 8u) / 16777216.0;
}
fn noise2(p: vec2f) -> f32 {
  let i = vec2i(floor(p));
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash_at(i), hash_at(i + vec2i(1, 0)), u.x),
    mix(hash_at(i + vec2i(0, 1)), hash_at(i + vec2i(1, 1)), u.x), u.y);
}

// ---- falls ----

@fragment
fn fs_fall(in: Wet, @builtin(front_facing) front: bool) -> Pixel {
  let water = waters.list[in.id];
  let p = in.world;
  let geo = normalize(in.normal) * select(-1.0, 1.0, front);
  let across = normalize(vec2f(-in.flow.y, in.flow.x) + vec2f(1e-5, 0.0));
  let side = dot(p.xz, across);
  // Seconds since the lip: what falls together stays together and is drawn out as it gets faster.
  let fallen = max(water.top - p.y, 0.0);
  let since = sqrt(2.0 * (fallen + 0.25) / GRAVITY);
  let when = since - water.tide;
  let held = smoothstep(0.0, 1.0, water.held);
  let q = vec2f(side, when);
  let dx = vec2f(dpdx(side), dpdx(since));
  let dy = vec2f(dpdy(side), dpdy(since));

  let broad = textureSampleGrad(wave_map, wave_sampler, q * vec2f(0.21, 0.33), dx * vec2f(0.21, 0.33), dy * vec2f(0.21, 0.33));
  let strands = textureSampleGrad(wave_map, wave_sampler, q * vec2f(0.63, 0.41) + broad.xy * 0.03,
    dx * vec2f(0.63, 0.41), dy * vec2f(0.63, 0.41));
  let fine = textureSampleGrad(wave_map, wave_sampler, q * vec2f(1.9, 0.87) + 0.37, dx * vec2f(1.9, 0.87), dy * vec2f(1.9, 0.87));
  let torn = saturate(since / 1.3); // whole at the lip, strands and drops below
  let body = 0.5 * broad.z + 0.45 * strands.z + 0.3 * fine.z + 0.35 * strands.x;
  let rim = smoothstep(0.0, 0.55, in.rim + (strands.z - 0.4) * 0.5);
  var foam = smoothstep(0.55 - 0.35 * torn, 1.2 - 0.3 * torn, body + 0.1);
  var solid = mix(1.0, smoothstep(0.12, 0.8, body), 0.92 * torn) * rim;
  // Held it is a curtain of ice: thicker, closed, its foam turned to clouded columns.
  solid = mix(solid, rim, held);
  foam = mix(foam, foam * foam * 0.3, held);
  let end = smoothstep(0.0, 0.5, p.y - water.foot);
  solid *= mix(1.0, end, 0.4 * (1.0 - held));
  if solid < 0.01 {
    discard;
  }

  let uv = in.clip.xy / g.resolution;
  let to_eye = g.camera - p;
  let away = length(to_eye);
  let v = to_eye / away;
  let tangent = vec3f(across.x, 0.0, across.y);
  let ribs = (strands.x * 1.1 + fine.x * 0.6 + broad.x * 0.8) * mix(1.0, 1.6, held);
  let n = normalize(geo + tangent * ribs + UP * (strands.y * 0.35 + fine.y * 0.2) * mix(1.0, 0.5, held));
  let sun = day.sun_on * day.sun_color * sun_shadow(p, geo * sign(dot(geo, day.sun_direction) + 1e-4));
  let r = reflect(-v, n);
  let f = 0.02 + 0.98 * pow(1.0 - saturate(dot(n, v)), 5.0) * 0.6;
  let rough = mix(0.16, 0.07, held);
  let push = (g.view * vec4f(n - geo, 0.0)).xy * vec2f(1.0, -1.0) * mix(0.25, 0.6, held) / max(away, 1.0);
  let own = view_distance(in.clip.z);
  var at = clamp(uv + push, vec2f(0.0), vec2f(1.0));
  if view_distance(depth_at(at)) < own {
    at = uv;
  }
  let thick = mix(0.25, 1.5, held) * (0.4 + body);
  let let_through = exp(-water.absorb * thick) * mix(0.85, 0.7, held);
  // Light that comes through from behind makes it glow.
  let lit = on_white(p, n, sun, 0.65);
  var above = sky_or_ambient(r, rough) * f + glints(p, n, v, r, rough, 0.02, sun);
  above += pow(exp(-water.absorb), vec3f(1.6)) * lit * mix(0.12, 0.34, held);
  var share = (1.0 - f) * let_through.g;
  let tinted = let_through / max(let_through.g, 1e-3);
  above = mix(above, vec3f(0.86, 0.91, 0.94) * lit * (0.55 + 0.6 * fine.z), foam);
  share *= 1.0 - foam;
  let frost = frost_at(vec2f(side, p.y * 0.8), vec2f(dpdx(side), dpdx(p.y)), vec2f(dpdy(side), dpdy(p.y)),
    saturate(0.25 + in.rim * 0.8 - 0.3 * (1.0 - end)), held);
  if frost.cover > 0.0 {
    above = mix(above, frosted(p, n, v, frost, sun), frost.cover * 0.9);
    share *= 1.0 - 0.9 * frost.cover;
  }
  let air = air_to(p);
  above = above * air.through + air.light * (1.0 - share);
  let fog = fog_at(fog_volume, uv, own);
  let color = above * (1.0 - fog.a) + fog.rgb * (1.0 - share) + behind(at) * tinted * share;
  // Its foot dissolves in the spray.
  let film = smoothstep(0.0, 0.3, distance(world_from_depth(uv, max(depth_at(uv), 1e-6)), p));
  return finish(in, mix(behind(uv), color, solid * film));
}
fn sky_or_ambient(r: vec3f, rough: f32) -> vec3f {
  if day.sky == 0.0 {
    return g.ambient;
  }
  return sky_radiance(r, rough);
}

// ---- the camera under water ----

@vertex
fn vs_under(@builtin(vertex_index) i: u32) -> Fullscreen {
  return fullscreen(i);
}
@fragment
fn fs_under(in: Fullscreen) -> @location(0) vec4f {
  let depth = depth_at(in.uv);
  let at = world_from_depth(in.uv, max(depth, 1e-6));
  let ray = at - g.camera;
  var far = min(length(ray), 200.0);
  let dir = normalize(ray);
  if dir.y > 1e-3 {
    far = min(far, (waters.under - g.camera.y) / dir.y);
  }
  // Slow waves of light bend the picture.
  let wave = vec2f(sin(in.uv.y * 19.0 + g.time * 1.3), cos(in.uv.x * 16.0 + g.time * 1.1)) * 0.0016;
  let color = behind(clamp(in.uv + wave, vec2f(0.0), vec2f(1.0)));
  let swallowed = exp(-waters.murk * far);
  let above = max(waters.under - g.camera.y, 0.0);
  let light = ambient_light(UP) * 0.5
    + day.sun_on * day.sun_color * max(day.sun_direction.y, 0.1) * 0.12
      * (1.0 + 2.0 * pow(saturate(dot(dir, day.sun_direction)), 6.0));
  let murk = pow(exp(-waters.murk), vec3f(1.5)) * light * exp(-waters.murk * above * 0.7);
  return vec4f(color * swallowed + murk * (1.0 - swallowed), 1.0);
}
