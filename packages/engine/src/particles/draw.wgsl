@group(1) @binding(0) var<storage, read> particles: array<Particle>;
@group(1) @binding(1) var<storage, read> lists: array<u32>;
@group(1) @binding(2) var<uniform> sim: Sim;
@group(1) @binding(3) var scene_depth: texture_depth_2d;
@group(1) @binding(4) var noise: texture_2d<f32>;
@group(1) @binding(5) var repeat: sampler;
@group(1) @binding(6) var<storage, read> drops: array<Drop>;

override KIND: u32 = 0u;

fn corner(v: u32) -> vec2f {
  var c = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
    vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0),
  );
  return c[v];
}
fn transmittance(distance: f32) -> f32 {
  return exp(-g.fog_density * distance);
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
    opacity = 0.52 * smoothstep(0.0, 0.12, p.age) * (1.0 - smoothstep(0.25, 1.0, t)) * mix(1.0, 0.55, t);
    spin = (p.seed - 0.5) * 1.6;
  } else {
    radius = p.size * (1.3 + 3.5 * t);
    opacity = 0.95 * (1.0 - t * t);
    spin = 0.0;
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
  let coarse = textureSample(noise, repeat, in.rotated * 0.27 + offset + scroll);
  let fine = textureSample(noise, repeat, in.rotated * 0.63 - offset - scroll * 1.7 + (coarse.gb - 0.5) * 0.12);
  let scene = textureLoad(scene_depth, vec2u(in.clip.xy), 0);
  var behind = 1e4;
  if scene > 0.0 {
    behind = view_distance(scene) - in.distance;
  }
  let near_fade = saturate((in.distance - 0.3) / 1.5);
  var density: f32;
  if KIND == 0u {
    // Billows: the noise eats into a round falloff, so edges stay ragged and soft.
    let lumps = coarse.r * 0.65 + fine.r * 0.35;
    density = smoothstep(0.02, 0.85, (1.0 - r2) * 1.15 + (lumps - 0.56) * 2.6) * (1.0 - smoothstep(0.6, 1.0, r2));
    density *= saturate(behind / (in.radius * 0.6));
  } else {
    // A burst of droplets with a faint mist.
    let dots = smoothstep(0.62, 0.78, textureSample(noise, repeat, in.rotated * 1.7 + offset).a);
    density = (dots + 0.08 * coarse.r) * saturate(1.0 - r2) * saturate(behind / 0.08);
  }
  let alpha = saturate(density * in.opacity) * near_fade * transmittance(in.distance);
  if alpha < 0.003 {
    discard;
  }

  let bulge = sqrt(saturate(1.0 - r2));
  let slope = (coarse.gb - 0.5) * 1.3 + (fine.gb - 0.5) * 0.9;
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
  let cavity = mix(0.35, 1.3, fine.r);
  let diffuse = mix(0.3, wrap * wrap * 0.95, directionality);
  var color = in.light * (diffuse * cavity + forward * 0.9) * 0.3 + g.ambient * (0.8 + 0.8 * n.y);
  color *= select(vec3f(0.95, 0.96, 1.0), vec3f(2.0, 2.2, 2.5), KIND == 2u);
  return weighted(color, alpha, in.distance);
}

// ---- streaks: sparks and rain, additive ----

struct Streak {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
  @location(1) color: vec3f,
}

// A screen facing quad from head to tail, never thinner than a pixel (dimmer instead).
fn streak(v: u32, head: vec3f, tail: vec3f, radius: f32, color: vec3f) -> Streak {
  let a = g.view_proj * vec4f(head, 1.0);
  let b = g.view_proj * vec4f(tail, 1.0);
  if min(a.w, b.w) < g.near * 2.0 {
    return Streak(vec4f(0.0), vec2f(0.0), vec3f(0.0));
  }
  var along = (b.xy / b.w - a.xy / a.w) * g.resolution * 0.5;
  let len = length(along);
  along = select(vec2f(0.0, 1.0), along / len, len > 1e-3);
  let pixels = radius * g.proj[1][1] * g.resolution.y * 0.5 / a.w;
  let half_width = max(pixels, 0.9);
  let c = corner(v);
  let end = c.y * 0.5 + 0.5;
  var clip = mix(a, b, end);
  let offset = (vec2f(-along.y, along.x) * c.x + along * c.y) * half_width;
  clip += vec4f(offset * 2.0 / g.resolution * clip.w, 0.0, 0.0);
  let shade = color * min(pixels / half_width, 1.0) * transmittance(a.w);
  return Streak(clip, c, shade);
}

@vertex
fn spark_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Streak {
  let p = particles[lists[sim.capacity + i]];
  let heat = 1.0 - p.age / p.life;
  var color = mix(vec3f(0.35, 0.02, 0.0), vec3f(5.0, 1.4, 0.2), smoothstep(0.0, 0.55, heat));
  color = mix(color, vec3f(18.0, 11.0, 5.0), smoothstep(0.6, 1.0, heat));
  return streak(v, p.pos, p.pos - p.vel * 0.05, p.size, color * smoothstep(0.0, 0.2, heat) * 2.0);
}

@vertex
fn rain_vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Streak {
  let d = drops[i];
  let distance = length(d.pos - g.camera);
  let fade = saturate((distance - 1.0) / 2.0) * (1.0 - smoothstep(24.0, 34.0, distance));
  return streak(v, d.pos, d.pos - vec3f(0.028, -0.4, 0.01), 0.004, d.color * fade * 1.5);
}

@fragment
fn streak_fs(in: Streak) -> @location(0) vec4f {
  let across = saturate(1.0 - in.uv.x * in.uv.x);
  let along = saturate(1.0 - pow(abs(in.uv.y), 3.0));
  return vec4f(in.color * across * along, 0.0);
}
