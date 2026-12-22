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
  @location(4) @interpolate(flat) light: vec3f,
  @location(5) @interpolate(flat) ldir: vec3f, // view space
  @location(6) @interpolate(flat) seed: f32,
  @location(7) rotated: vec2f,
}

@vertex
fn puff_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Puff {
  let p = particles[lists[KIND * sim.capacity + i]];
  let t = p.age / p.life;
  var radius: f32;
  var opacity: f32;
  var spin: f32;
  if KIND == 0u {
    radius = p.size + (0.8 + p.seed * 0.55) * (1.0 - exp(-p.age * 1.1));
    opacity = 0.42 * smoothstep(0.0, 0.12, p.age) * (1.0 - smoothstep(0.25, 1.0, t)) * mix(1.0, 0.55, t);
    spin = (p.seed - 0.5) * 1.6;
  } else {
    radius = p.size * (1.5 + 4.0 * t);
    opacity = 0.16 * (1.0 - t * t);
    spin = 0.0;
  }
  // Splash instances carry many vertices for their droplets; the mist is the first quad only.
  if v >= 6u {
    return Puff(vec4f(0.0), vec2f(0.0), 0.0, 1.0, 0.0, vec3f(0.0), vec3f(0.0), 0.0, vec2f(0.0));
  }
  let c = corner(v);
  let view = g.view * vec4f(p.pos, 1.0);
  let pos = view + vec4f(c * radius, 0.0, 0.0);
  let a = p.seed * 6.283 + p.age * spin;
  let rotated = vec2f(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a));
  let ldir = (g.view * vec4f(p.ldir, 0.0)).xyz;
  return Puff(g.proj * pos, c, -view.z, radius, opacity, p.light, ldir, p.seed, rotated);
}

struct Blended {
  @location(0) accum: vec4f,
  @location(1) reveal: vec4f,
}
fn weighted(color: vec3f, alpha: f32, distance: f32) -> Blended {
  let w = clamp(0.03 / (1e-5 + pow(distance / 40.0, 4.0)), 0.02, 30.0);
  return Blended(vec4f(color * alpha, alpha) * w, vec4f(alpha));
}

@fragment
fn puff_fs(in: Puff) -> Blended {
  let r2 = dot(in.uv, in.uv);
  let offset = vec2f(in.seed * 7.31, in.seed * 3.17);
  let scroll = vec2f(0.011, -0.023) * g.time;
  let coarse = textureSample(noise, repeat, in.rotated * 0.15 + offset + scroll);
  let fine = textureSample(noise, repeat, in.rotated * 0.34 - offset - scroll * 1.7 + (coarse.gb - 0.5) * 0.1);
  let scene = textureLoad(scene_depth, vec2u(in.clip.xy), 0);
  var behind = 1e4;
  if scene > 0.0 {
    behind = view_distance(scene) - in.distance;
  }
  let near_fade = saturate((in.distance - 0.3) / 1.5);
  var density: f32;
  if KIND == 0u {
    // Billows: the noise eats into a round falloff, so edges stay ragged and soft.
    let lumps = coarse.r * 0.75 + fine.r * 0.25;
    density = smoothstep(0.02, 0.85, (1.0 - r2) * 1.15 + (lumps - 0.54) * 2.0) * (1.0 - smoothstep(0.6, 1.0, r2));
    density *= saturate(behind / (in.radius * 0.6));
  } else {
    // A faint mist around the droplets.
    density = coarse.r * 0.7 * saturate(1.0 - r2) * saturate(behind / 0.15);
  }
  let alpha = saturate(density * in.opacity) * near_fade;
  if alpha < 0.003 {
    discard;
  }

  let bulge = sqrt(saturate(1.0 - r2));
  let slope = (coarse.gb - 0.5) * 1.1 + (fine.gb - 0.5) * 0.45;
  let n = normalize(vec3f(in.uv * 0.8 + slope, bulge + 0.25));
  let directionality = saturate(length(in.ldir));
  let l = in.ldir / max(length(in.ldir), 1e-4);
  let wrap = saturate((dot(n, l) + 0.55) / 1.55);
  let view_ray = normalize(vec3f(
    (in.clip.x / g.resolution.x * 2.0 - 1.0) / g.proj[0][0],
    (1.0 - in.clip.y / g.resolution.y * 2.0) / g.proj[1][1],
    -1.0,
  ));
  // Light behind the smoke shines through its thin parts.
  let forward = pow(saturate(dot(view_ray, l)), 5.0) * directionality * (1.0 - 0.6 * density);
  let cavity = mix(0.55, 1.25, coarse.r * 0.5 + fine.r * 0.5);
  let diffuse = mix(0.3, wrap * wrap * 0.95, directionality);
  // Lamps hang above: tops bright, undersides in their own shadow.
  let above = 0.75 + 0.45 * n.y;
  var color = in.light * (diffuse * cavity * above + forward * 0.9) * 0.34 + g.ambient * (0.8 + 0.8 * n.y);
  color *= select(vec3f(0.95, 0.96, 1.0), vec3f(2.0, 2.2, 2.5), KIND == 2u);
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
  let half_width = max(pixels, 0.7);
  let offset = (vec2f(-along.y, along.x) * c.x + along * c.y * 0.5) * half_width;
  clip += vec4f(offset * 2.0 / g.resolution * clip.w, 0.0, 0.0);
  return Streak(clip, vec2f(c.x, end), color * clamp(pixels / half_width, floor_gain, 1.0), clip.w);
}

@vertex
fn spark_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Streak {
  let p = particles[lists[sim.capacity + i]];
  let t = p.age / p.life;
  // White for an instant, then orange cooling to a dull red.
  var color = mix(vec3f(6.0, 1.7, 0.2), vec3f(1.0, 0.1, 0.01), smoothstep(0.2, 0.9, t));
  color = mix(vec3f(10.0, 7.0, 4.0), color, smoothstep(0.0, 0.07, p.age));
  color *= (0.35 + 1.3 * p.seed * p.seed) * (1.0 - smoothstep(0.7, 1.0, t));
  // The exposure time of a camera, never reaching back past the birth.
  let tail = p.pos - p.vel * min(0.08, p.age);
  // A glowing grain blooms: it keeps some brightness however thin it gets.
  return streak(v, p.pos, tail, p.size, color, 0.35);
}

// Many droplets per splash particle, flying apart from it.
@vertex
fn spray_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Streak {
  let p = particles[lists[2u * sim.capacity + i]];
  let k = f32(v / 6u) + p.seed * 61.0;
  let h = fract(sin(vec3f(k * 12.9898, k * 78.233, k * 37.719)) * 43758.5453);
  let spread = (h - 0.5) * vec3f(2.2, 1.6, 2.2);
  var pos = p.pos + spread * (0.06 + p.age * 0.9);
  pos.y = max(pos.y, p.pos.y - 0.06);
  let vel = p.vel + spread * 0.9;
  let t = p.age / p.life;
  let color = (p.light * 0.07 + g.ambient * 0.6 + vec3f(0.008, 0.01, 0.014)) * (0.4 + h.x) * (1.0 - t * t);
  return streak(v % 6u, pos, pos - vel * min(0.035, p.age), 0.0025 + 0.003 * h.y, color, 0.0);
}

@vertex
fn rain_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Streak {
  let d = drops[i];
  let distance = length(d.pos - g.camera);
  let fade = saturate((distance - 1.0) / 2.0) * (1.0 - smoothstep(24.0, 34.0, distance));
  return streak(v, d.pos, d.pos - vec3f(0.035, -0.5, 0.013), 0.0035, min(d.color * 1.3, vec3f(0.55)) * fade, 0.0);
}

@fragment
fn streak_fs(in: Streak) -> @location(0) vec4f {
  let across = saturate(1.0 - in.uv.x * in.uv.x);
  let along = smoothstep(0.0, 0.7, in.uv.y) * saturate((1.0 - in.uv.y) * 8.0 + 0.3);
  return vec4f(in.color * across * along * (1.0 - fog_here(in.clip, in.distance).a), 0.0);
}
