@group(1) @binding(0) var<storage, read> particles: array<Particle>;
@group(1) @binding(1) var<storage, read> lists: array<u32>;
@group(1) @binding(2) var<uniform> sim: Sim;
@group(1) @binding(3) var scene_depth: texture_depth_2d;
@group(1) @binding(4) var noise: texture_2d<f32>;
@group(1) @binding(5) var repeat: sampler;
@group(1) @binding(6) var<storage, read> drops: array<Drop>;
@group(1) @binding(7) var fog: texture_3d<f32>;

override KIND: u32 = 0u;

fn corner(v: u32) -> vec2f {
  var c = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
    vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0),
  );
  return c[v];
}
// All zeros until the fog pass runs; it then carries both the scattering and the fade.
fn fog_here(position: vec4f, distance: f32) -> vec4f {
  return fog_at(fog, position.xy / g.resolution, distance);
}

// ---- smoke and splash: weighted blended order independent transparency ----

struct Puff {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
  @location(1) distance: f32,
  @location(2) radius: f32,
  @location(3) opacity: f32,
  @location(4) @interpolate(flat) key: vec4f, // radiance, shadow
  @location(5) @interpolate(flat) ldir: vec3f, // view space
  @location(6) @interpolate(flat) seed: f32,
  @location(7) rotated: vec2f,
  @location(8) @interpolate(flat) tint: vec3f,
  @location(9) @interpolate(flat) tdir: vec3f, // view space
  @location(10) @interpolate(flat) fill: vec4f, // radiance, openness
  @location(11) @interpolate(flat) spin: vec3f, // cos, sin of the noise turn; age 0..1
}

@vertex
fn puff_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Puff {
  // Splash instances carry many vertices for their droplets; the mist is the first quad only.
  if v >= 6u {
    return Puff();
  }
  let p = particles[lists[KIND * sim.capacity + i]];
  let t = p.age / p.life;
  var radius: f32;
  var opacity: f32;
  var spin: f32;
  if KIND == 0u {
    radius = p.size + (0.5 + p.seed * 0.7) * (1.0 - exp(-p.age));
    // The same smoke over more area: thin as it spreads, and as it rises off the floor.
    let spread = pow(min(0.45 / radius, 1.0), 1.15);
    let low = mix(1.0, 0.4, smoothstep(0.3, 1.5, p.pos.y - p.floor));
    opacity = 0.62 * smoothstep(0.0, 0.05, p.age) * (1.0 - smoothstep(0.35, 1.0, t)) * spread * low
      * min(p.clump, 1.4);
    spin = (p.seed - 0.5) * 1.8;
  } else {
    // Haze that swells behind the car and thins out.
    radius = p.size * (2.2 + 9.0 * sqrt(t)) * (0.7 + 0.5 * p.clump);
    opacity = 0.45 * (0.2 + p.clump) * smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.25, 1.0, t));
    spin = (p.seed - 0.5) * 1.5;
  }
  let c = corner(v);
  let view = g.view * vec4f(p.pos, 1.0);
  // Wider than tall: it hugs the floor.
  let stretch = select(vec2f(1.3, 0.65), vec2f(1.15, 0.85), KIND == 0u);
  let pos = view + vec4f(c * stretch * radius, 0.0, 0.0);
  let a = p.seed * 6.283 + p.age * spin;
  let turn = vec3f(cos(a), sin(a), t);
  let rotated = vec2f(c.x * turn.x - c.y * turn.y, c.x * turn.y + c.y * turn.x);
  return Puff(
    g.proj * pos, c, -view.z, radius, opacity, vec4f(p.light, p.shadow),
    (g.view * vec4f(p.ldir, 0.0)).xyz, p.seed, rotated, p.tint,
    (g.view * vec4f(p.tdir, 0.0)).xyz, vec4f(p.fill, p.open), turn,
  );
}

struct Blended {
  @location(0) accum: vec4f,
  @location(1) reveal: vec4f,
}
fn weighted(color: vec3f, alpha: f32, distance: f32) -> Blended {
  let w = clamp(0.03 / (1e-5 + pow(distance / 40.0, 4.0)), 0.02, 30.0);
  return Blended(vec4f(color * alpha, alpha) * w, vec4f(alpha));
}

// Light from l on a lump of smoke with normal n: soft wrapped diffuse, plus what shines through from
// behind, strongest in the thin parts.
fn scatter(n: vec3f, l: vec3f, view_ray: vec3f, thin: f32) -> f32 {
  let wrap = saturate((dot(n, l) + 0.2) / 1.2);
  let forward = pow(saturate(dot(view_ray, l)), 8.0);
  return wrap * wrap + forward * (0.3 + 3.0 * thin * thin);
}

@fragment
fn puff_fs(in: Puff) -> Blended {
  let r2 = dot(in.uv, in.uv);
  let t = in.spin.z;
  let offset = vec2f(in.seed * 7.31, in.seed * 3.17);
  let scroll = vec2f(0.011, -0.023) * g.time;
  let at = in.rotated * 0.16 + offset + scroll;
  let coarse = textureSample(noise, repeat, at);
  let warp = (coarse.gb - 0.5) * 0.16;
  let fine = textureSample(noise, repeat, in.rotated * 0.43 - offset - scroll * 1.7 + warp);
  // Stretched noise: filaments that take over as the puff ages.
  let thread = textureSample(noise, repeat, in.rotated * vec2f(0.17, 0.75) + offset.yx + warp).r;
  let l = in.ldir / max(length(in.ldir), 1e-4);
  // The same noise a step towards the light: denser there means this spot is in its shade.
  let turned = vec2f(l.x * in.spin.x - l.y * in.spin.y, l.x * in.spin.y + l.y * in.spin.x);
  let toward = textureSample(noise, repeat, at + turned * 0.045).r;
  let scene = textureLoad(scene_depth, vec2u(in.clip.xy), 0);
  var behind = 1e4;
  if scene > 0.0 {
    behind = view_distance(scene) - in.distance;
  }
  let near_fade = saturate((in.distance - 0.3) / 1.5);
  var density: f32;
  if KIND == 0u {
    // Billows: the noise eats into a round falloff, and more so with age, opening holes.
    let lumps = coarse.r * 0.6 + fine.r * 0.4;
    // The falloff's own shape is bent by the noise, so no outline stays round.
    let bent = in.uv + (coarse.gb - 0.5) * 0.45 + (fine.gb - 0.5) * 0.25;
    let body = (1.0 - dot(bent, bent)) * 0.9 + (lumps - 0.55) * 3.2 - t * 0.5;
    density = smoothstep(-0.1, 1.15, body) * (1.0 - smoothstep(0.4, 1.0, r2));
    density *= mix(1.0, smoothstep(0.3, 0.7, thread) * 1.7, smoothstep(0.02, 0.45, t));
    density *= saturate(behind / (in.radius * 0.6));
  } else {
    // Torn haze around the droplets; the noise bends the outline so none reads as a disc.
    let bent = in.uv + (coarse.gb - 0.5) * 0.5 + (fine.gb - 0.5) * 0.3;
    let body = (1.0 - dot(bent, bent)) + (coarse.r * 0.5 + fine.r * 0.5 - 0.55) * 1.5;
    density = smoothstep(0.0, 1.3, body) * (1.0 - smoothstep(0.35, 1.0, r2))
      * mix(0.7, 1.2, smoothstep(0.3, 0.7, thread)) * saturate(behind / (in.radius * 0.7));
  }
  let alpha = saturate(density * in.opacity) * near_fade;
  if alpha < 0.003 {
    discard;
  }

  let bulge = sqrt(saturate(1.0 - r2));
  let slope = (coarse.gb - 0.5) * 1.5 + (fine.gb - 0.5) * 0.9;
  let n = normalize(vec3f(in.uv * 0.8 + slope, bulge + 0.2));
  let view_ray = normalize(vec3f(
    (in.clip.x / g.resolution.x * 2.0 - 1.0) / g.proj[0][0],
    (1.0 - in.clip.y / g.resolution.y * 2.0) / g.proj[1][1],
    -1.0,
  ));
  let thin = saturate(1.0 - density);
  let shade = saturate(1.0 - (toward - coarse.r) * 2.2);
  let cavity = mix(0.3, 1.4, smoothstep(0.25, 0.75, coarse.r * 0.45 + fine.r * 0.55));
  let tdir = in.tdir / max(length(in.tdir), 1e-4);
  let key = in.key.rgb * scatter(n, l, view_ray, thin) * (0.08 + 0.92 * in.key.a) * shade * (0.3 + 0.7 * shade);
  let tint = in.tint * scatter(n, tdir, view_ray, thin) * (0.5 + 0.5 * in.key.a) * 1.8;
  let around = (in.fill.rgb * 0.16 + ambient_light(n) * (1.0 + 0.8 * n.y)) * mix(0.2, 1.0, in.fill.a * in.fill.a);
  var color = (key * 0.9 + tint * 0.65 + around * 0.8) * cavity;
  if KIND == 2u {
    // Water throws light on: bright against a lamp, red in the tail lights' glow.
    let glint = pow(saturate(dot(view_ray, l)), 4.0);
    color = color * vec3f(1.8, 2.0, 2.3) + in.key.rgb * glint * 0.5 + in.tint * 0.6
      + (ambient_light(n) + vec3f(0.025, 0.03, 0.038)) * 1.5;
  } else {
    color *= vec3f(0.97, 0.98, 1.0);
  }
  let haze = fog_here(in.clip, in.distance);
  return weighted(color * (1.0 - haze.a) + haze.rgb, alpha, in.distance);
}

// ---- streaks: sparks, droplets and rain, additive ----

struct Streak {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f, // across -1..1, along 0 tail to 1 head
  @location(1) color: vec3f,
  @location(2) distance: f32,
}

// A screen facing quad from tail to head, tapered towards the tail. Never thinner than a pixel:
// what is lost in width is taken from the brightness, so thin streaks do not crawl or turn square.
fn streak(v: u32, head: vec3f, tail: vec3f, radius: f32, color: vec3f, floor_gain: f32) -> Streak {
  let a = g.view_proj * vec4f(tail, 1.0);
  let b = g.view_proj * vec4f(head, 1.0);
  if min(a.w, b.w) < g.near * 2.0 {
    return Streak(vec4f(0.0), vec2f(0.0), vec3f(0.0), 0.0);
  }
  var along = (b.xy / b.w - a.xy / a.w) * g.resolution * 0.5;
  let len = length(along);
  along = select(vec2f(0.0, 1.0), along / len, len > 1e-3);
  let c = corner(v);
  let end = c.y * 0.5 + 0.5;
  var clip = mix(a, b, end);
  let pixels = radius * mix(0.35, 1.0, end) * g.proj[1][1] * g.resolution.y * 0.5 / clip.w;
  let half_width = max(pixels, 0.6);
  let offset = (vec2f(-along.y, along.x) * c.x + along * c.y * 0.5) * half_width;
  clip += vec4f(offset * 2.0 / g.resolution * clip.w, 0.0, 0.0);
  return Streak(clip, vec2f(c.x, end), color * clamp(pixels / half_width, floor_gain, 1.0), clip.w);
}

@vertex
fn spark_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Streak {
  let p = particles[lists[sim.capacity + i]];
  let t = p.age / p.life;
  // White hot for an instant, then orange cooling to a dull red.
  var color = mix(vec3f(16.0, 5.5, 0.8), vec3f(2.5, 0.25, 0.02), smoothstep(0.25, 0.95, t));
  color = mix(vec3f(34.0, 24.0, 12.0), color, smoothstep(0.0, 0.08, p.age));
  color *= (0.6 + 1.6 * p.seed * p.seed) * (1.0 - smoothstep(0.75, 1.0, t));
  // The exposure time of a camera, never reaching back past the birth.
  let tail = p.pos - p.vel * min(0.012 + 0.06 * p.seed * p.seed, p.age);
  // A glowing grain blooms: it keeps some brightness however thin it gets.
  return streak(v, p.pos, tail, p.size * 1.25, color, 0.8);
}

// Many droplets per splash particle, fanned out from it: narrow sideways spread for each, wide in
// speed, so they draw as fine lines rather than grain.
@vertex
fn spray_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Streak {
  let p = particles[lists[2u * sim.capacity + i]];
  let k = f32(v / 6u) + p.seed * 61.0;
  let h = fract(sin(vec3f(k * 12.9898, k * 78.233, k * 37.719)) * 43758.5453);
  let spread = (h - 0.5) * vec3f(1.3, 0.9, 1.3) * (0.35 + p.clump);
  let vel = p.vel * (0.6 + 0.8 * h.z) + spread;
  var pos = p.pos + spread * (0.22 + p.age * 0.9) + p.vel * p.age * (h.z - 0.5) * 0.9;
  // What has landed is gone.
  let flying = saturate((pos.y - p.floor - 0.1) / 0.08);
  let t = p.age / p.life;
  let forward = pow(saturate(dot(normalize(pos - g.camera), p.ldir)), 6.0);
  let lamps = p.light * (0.3 + 2.5 * forward) + p.tint * 0.7 + p.fill * 0.15;
  // Most are fine; a few fat ones carry the look.
  let big = select(0.0, 1.0, h.y > 0.9);
  let color = (lamps + ambient_light(vec3f(0.0, 1.0, 0.0)) + vec3f(0.09, 0.11, 0.15))
    * (0.14 + 0.5 * h.x * h.x + 0.4 * big) * (1.0 - t * t) * flying;
  let radius = 0.001 + 0.0014 * h.y + 0.002 * big;
  return streak(v % 6u, pos, pos - vel * min(0.04, p.age), radius, color, 0.3);
}

@vertex
fn rain_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Streak {
  let d = drops[i];
  let distance = length(d.pos - g.camera);
  let fade = saturate((distance - 0.8) / 1.5) * (1.0 - smoothstep(17.0, 24.0, distance));
  // Close to the lens they smear into long soft strokes.
  let near = 1.0 - smoothstep(2.5, 9.0, distance);
  let whole = d.len * (1.0 + 0.6 * near);
  // Who drives fast flies into them: they come out of the distance, longer and fainter.
  let tail = d.pos - vec3f(0.08, -1.0, 0.03) * whole + sim.flight.xyz;
  let thin = sqrt(whole / (whole + length(sim.flight.xyz)));
  let color = min(d.color, vec3f(0.6)) * (1.0 - 0.65 * near) * fade * thin;
  return streak(v, d.pos, tail, 0.0028 + 0.01 * near, color, 0.35);
}

@fragment
fn streak_fs(in: Streak) -> @location(0) vec4f {
  let across = saturate(1.0 - in.uv.x * in.uv.x);
  let along = smoothstep(0.0, 0.7, in.uv.y) * saturate((1.0 - in.uv.y) * 8.0 + 0.3);
  return vec4f(in.color * across * along * (1.0 - fog_here(in.clip, in.distance).a), 0.0);
}

// ---- rain splashes: a ring on the ground and a crown of droplets, additive ----

/** As in sim.wgsl. */
const SPLASH = 0.28;

struct Splash {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f, // ring: from its centre; droplet: as a streak
  @location(1) color: vec3f,
  @location(2) distance: f32,
  @location(3) @interpolate(flat) ring: f32, // radius of the ring 0..1 of the quad; 0: a droplet
}

@vertex
fn splash_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Splash {
  let d = drops[sim.rain_count - 1u - i];
  let t = d.splash;
  let fade = 1.0 - smoothstep(11.0, 16.0, length(d.pos - g.camera));
  let k = f32(v / 6u) + d.len * 917.0; // one random set per splash
  let h = fract(sin(vec3f(k * 12.9898, k * 78.233, k * 37.719)) * 43758.5453);
  // Water flashes the sky and lamps back, so it never goes quite dark.
  let glow = (min(d.color, vec3f(0.6)) + vec3f(0.02, 0.025, 0.034)) * fade;
  if v < 6u {
    let c = corner(v);
    let reach = 0.08 + 0.035 * h.x;
    let at = d.pos + vec3f(c.x, 0.0, c.y) * reach + vec3f(0.0, 0.008, 0.0);
    let clip = g.view_proj * vec4f(at, 1.0);
    let radius = 0.3 + 0.65 * sqrt(t);
    return Splash(clip, c, glow * 0.8 * (1.0 - t) * (1.0 - t), clip.w, radius);
  }
  // The crown: thrown out and up, back down within the first part of the splash.
  let age = t * SPLASH;
  let up = 0.6 + 0.7 * h.y;
  let angle = (f32(v / 6u) + h.x) * 1.047;
  let vel = vec3f(cos(angle), 0.0, sin(angle)) * (0.25 + 0.45 * h.z) + vec3f(0.0, up, 0.0);
  let life = up / 4.9;
  let head = d.pos + vel * age - vec3f(0.0, 4.9 * age * age, 0.0);
  let tail = head - (vel - vec3f(0.0, 9.81 * age, 0.0)) * 0.022;
  let alive = max(1.0 - age / min(life, 0.45 * SPLASH), 0.0);
  let s = streak(v % 6u, head, max(tail, vec3f(-1e5, d.pos.y, -1e5)), 0.0035, glow * 4.0 * alive, 0.5);
  return Splash(s.clip, s.uv, s.color, s.distance, 0.0);
}

@fragment
fn splash_fs(in: Splash) -> @location(0) vec4f {
  var shape: f32;
  let r = length(in.uv);
  let pixel = fwidth(r); // derivatives only in uniform control flow
  if in.ring > 0.0 {
    // A thin soft ring, widened to at least a pixel.
    let width = max(0.05, pixel * 0.7);
    shape = saturate(1.0 - abs(r - in.ring) / width) * min(0.05 / width + 0.35, 1.0);
  } else {
    shape = saturate(1.0 - in.uv.x * in.uv.x) * smoothstep(0.0, 0.7, in.uv.y)
      * saturate((1.0 - in.uv.y) * 8.0 + 0.3);
  }
  return vec4f(in.color * shape * (1.0 - fog_here(in.clip, in.distance).a), 0.0);
}
