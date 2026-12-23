struct Emission {
  pos: vec3f,
  first: u32,
  vel: vec3f,
  count: u32,
  kind: u32,
  pad0: u32,
  pad1: u32,
  pad2: u32,
}
@group(1) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(1) @binding(1) var<storage, read> emissions: array<Emission>;
@group(1) @binding(2) var<storage, read_write> lists: array<u32>;
// Five indirect draws: smoke, spark, splash, rain streaks, rain splashes.
@group(1) @binding(3) var<storage, read_write> args: array<atomic<u32>>;
@group(1) @binding(4) var<uniform> sim: Sim;
@group(1) @binding(5) var scene_depth: texture_depth_2d;
@group(1) @binding(6) var<storage, read_write> drops: array<Drop>;

// How much smoke there is around, for self shadowing: a world grid that wraps.
@group(1) @binding(7) var<storage, read_write> cloud: array<atomic<u32>>;
const CLOUD = vec3i(64, 16, 64); // matches CLOUD_BYTES in index.ts
const CELL = 0.45;
const UNIT = 256.0;

fn cloud_at(c: vec3i) -> u32 {
  let w = vec3u(((c % CLOUD) + CLOUD) % CLOUD);
  return w.x + u32(CLOUD.x) * (w.y + u32(CLOUD.y) * w.z);
}
// Smoke amount around p, in puffs per cell, trilinear.
fn density(p: vec3f) -> f32 {
  let q = p / CELL - 0.5;
  let base = vec3i(floor(q));
  let f = fract(q);
  var sum = 0.0;
  for (var i = 0; i < 8; i++) {
    let o = vec3i(i & 1, (i >> 1) & 1, i >> 2);
    let w = select(1.0 - f, f, o == vec3i(1));
    sum += f32(atomicLoad(&cloud[cloud_at(base + o)])) * w.x * w.y * w.z;
  }
  return sum / UNIT;
}

@compute @workgroup_size(64)
fn splat(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if i >= sim.high_water {
    return;
  }
  let p = particles[i];
  if p.kind != 0u || p.age >= p.life {
    return;
  }
  let amount = p.clump * (1.0 - p.age / p.life);
  let q = p.pos / CELL - 0.5;
  let base = vec3i(floor(q));
  let f = fract(q);
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1) & 1, k >> 2);
    let w = select(1.0 - f, f, o == vec3i(1));
    atomicAdd(&cloud[cloud_at(base + o)], u32(amount * w.x * w.y * w.z * UNIT));
  }
}

fn hash(n: u32) -> u32 {
  let s = n * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rand(state: ptr<function, u32>) -> f32 {
  *state = hash(*state);
  return f32(*state >> 8u) / 16777216.0;
}
fn rand3(state: ptr<function, u32>) -> vec3f {
  return vec3f(rand(state), rand(state), rand(state)) * 2.0 - 1.0;
}

@compute @workgroup_size(64)
fn spawn(@builtin(global_invocation_id) id: vec3u) {
  let n = id.x;
  if n >= sim.total {
    return;
  }
  // The last emission that starts at or before n.
  var lo = 0u;
  var hi = sim.emissions - 1u;
  while lo < hi {
    let mid = (lo + hi + 1u) / 2u;
    if emissions[mid].first <= n {
      lo = mid;
    } else {
      hi = mid - 1u;
    }
  }
  let e = emissions[lo];
  let slot = (sim.start + n) % sim.capacity;
  var state = hash(slot ^ (g.frame * 2654435761u));
  var p: Particle;
  p.kind = e.kind;
  p.seed = rand(&state);
  // Spread along the path travelled this frame so fast emitters leave no beads.
  let back = e.vel * sim.dt * rand(&state);
  p.floor = e.pos.y - 0.2;
  if e.kind == 0u {
    p.pos = e.pos - back + rand3(&state) * vec3f(0.18, 0.08, 0.18);
    p.vel = e.vel * 0.22 + rand3(&state) * vec3f(0.6, 0.25, 0.6) + vec3f(0.0, 0.3, 0.0);
    p.life = 1.2 + 2.0 * rand(&state);
    p.size = 0.14 + 0.18 * rand(&state);
    // A tyre smokes in bursts: puffs born together share a density.
    let burst = hash(u32(g.time * 11.0) * 31u + u32(abs(e.pos.x + e.pos.z) * 0.4));
    let dense = f32(burst >> 8u) / 16777216.0;
    p.clump = 0.3 + 1.0 * dense * dense + 0.35 * rand(&state);
    p.shadow = 1.0;
    p.open = 1.0;
  } else if e.kind == 1u {
    p.pos = e.pos - back;
    // Mostly short lived crumbs, a few big grains that fly far.
    let big = select(0.0, 1.0, rand(&state) > 0.9);
    let kick = rand(&state);
    p.vel = e.vel * (0.25 + (1.1 + 0.5 * big) * kick * kick)
      + rand3(&state) * vec3f(2.6, 1.6, 2.6) * rand(&state)
      + vec3f(0.0, 0.3 + 2.4 * rand(&state) * rand(&state), 0.0);
    p.life = 0.08 + 0.6 * rand(&state) * rand(&state) + big * (0.5 + 0.7 * rand(&state));
    p.size = 0.0006 + 0.0008 * rand(&state) + 0.0012 * big;
  } else {
    // Thrown off the tyre; the faster the car, the higher the tail.
    let flat_speed = length(e.vel.xz);
    let along = e.vel.xz / max(flat_speed, 1e-3);
    let behind = along * (0.15 + 0.2 * rand(&state));
    let side = rand3(&state);
    p.pos = e.pos - back - vec3f(behind.x, 0.0, behind.y) + side * vec3f(0.08, 0.03, 0.08) + vec3f(0.0, 0.09, 0.0);
    let kick = rand(&state);
    p.vel = vec3f(e.vel.x * 0.9, e.vel.y * (0.35 + 1.1 * kick * kick), e.vel.z * 0.9)
      + rand3(&state) * vec3f(0.8, 0.35, 0.8) + vec3f(0.0, 0.3, 0.0);
    // Some leave sideways and low: the sheet a tyre pushes out. The rest make the tail.
    if rand(&state) < 0.3 {
      let out = select(-1.0, 1.0, rand(&state) > 0.5) * (0.8 + 0.25 * min(flat_speed, 12.0) * rand(&state));
      p.vel = vec3f(p.vel.x - along.y * out, p.vel.y * 0.45, p.vel.z + along.x * out);
    }
    p.life = 0.45 + 0.65 * rand(&state);
    p.size = 0.05 + 0.06 * rand(&state);
    p.clump = saturate(flat_speed / 4.5); // how hard it is thrown
  }
  particles[slot] = p;
}

// A divergence-free swirl (ABC flow), two octaves.
fn swirl(p: vec3f, t: f32) -> vec3f {
  let a = p * 1.7 + vec3f(0.0, -t * 0.6, t * 0.3);
  let b = p.zxy * 4.1 + vec3f(t * 0.9, 0.0, -t * 0.7);
  return (sin(a.zxy) + cos(a.yzx)) * 0.7 + (sin(b.zxy) + cos(b.yzx)) * 0.35;
}

struct Lamps {
  total: vec3f,
  key: vec3f,
  key_dir: vec3f,
  key_score: f32,
  key_index: u32,
  tint: vec3f,
  tint_dir: vec3f,
  tint_score: f32,
  tint_index: u32,
}
// The strongest and the most coloured lamp at p are kept apart, so that smoke has a lit side and
// picks up neon and tail lights; the rest is summed.
fn gather(p: vec3f) -> Lamps {
  var out: Lamps;
  out.key_index = 0xffffffffu;
  out.tint_index = 0xfffffffeu;
  if day.sun_on > 0.0 {
    let s = sun_light(p);
    out.total = s.radiance;
    out.key = s.radiance;
    out.key_dir = s.to_light;
    out.key_score = dot(s.radiance, vec3f(0.2126, 0.7152, 0.0722));
  }
  let list = lights_near(p);
  for (var i = 0u; i < list.count; i++) {
    let index = light_index(list, i);
    let s = sample_light(index, p);
    let lum = dot(s.radiance, vec3f(0.2126, 0.7152, 0.0722));
    out.total += s.radiance;
    if lum > out.key_score {
      out.key_score = lum;
      out.key = s.radiance;
      out.key_dir = s.to_light;
      out.key_index = index;
    }
    let peak = max(s.radiance.r, max(s.radiance.g, s.radiance.b));
    let chroma = (peak - min(s.radiance.r, min(s.radiance.g, s.radiance.b))) / max(peak, 1e-6);
    let score = peak * chroma * chroma * chroma;
    if score > out.tint_score {
      out.tint_score = score;
      out.tint = s.radiance;
      out.tint_dir = s.to_light;
      out.tint_index = index;
    }
  }
  if out.tint_index == out.key_index {
    out.tint = vec3f(0.0);
  }
  return out;
}

fn collide(p: ptr<function, Particle>, before: vec3f) {
  let clip = g.prev_view_proj * vec4f((*p).pos, 1.0);
  if clip.w <= g.near {
    return;
  }
  let ndc = clip.xy / clip.w;
  if any(abs(ndc) >= vec2f(1.0)) {
    return;
  }
  let size = vec2f(textureDimensions(scene_depth));
  let depth = textureLoad(scene_depth, vec2u(vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5) * size), 0);
  let behind = clip.w - view_distance(depth);
  if depth > 0.0 && behind > 0.0 && behind < 0.7 && (*p).vel.y < 0.0 {
    if (*p).bounced == 1u {
      (*p).age = (*p).life;
      return;
    }
    (*p).bounced = 1u;
    (*p).pos = before;
    (*p).vel *= vec3f(0.65, -0.45, 0.65);
  }
}

@compute @workgroup_size(64)
fn simulate(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if i >= sim.high_water {
    return;
  }
  var p = particles[i];
  if p.age >= p.life {
    return;
  }
  let newborn = p.age == 0.0;
  let dt = sim.dt;
  p.age += dt;
  if p.age >= p.life {
    particles[i] = p;
    return;
  }
  if p.kind == 0u {
    // Exponential drag keeps every time step stable.
    p.vel = p.vel * exp(-1.7 * dt) + vec3f(0.0, 0.45, 0.0) * dt;
    let turbulence = swirl(p.pos, g.time) * vec3f(0.42, 0.2, 0.42) * min(p.age * 1.5, 1.0);
    p.pos += (p.vel + turbulence) * dt;
  } else {
    // Spray is mostly mist: it hangs, where sparks fall.
    let drag = select(0.7, 2.6, p.kind == 2u);
    let fall = select(9.81, 2.6, p.kind == 2u);
    p.vel = p.vel * exp(-drag * dt) - vec3f(0.0, fall, 0.0) * dt;
    let before = p.pos;
    p.pos += p.vel * dt;
    if p.kind == 1u {
      collide(&p, before);
    }
  }
  // Sparks glow by themselves; the others are relit a few frames apart.
  if p.kind != 1u && (newborn || (i + g.frame) % 4u == 0u) {
    let lamps = gather(p.pos);
    let blend = select(0.5, 1.0, newborn);
    p.light = mix(p.light, lamps.key, blend);
    p.ldir = mix(p.ldir, lamps.key_dir, blend);
    p.tint = mix(p.tint, lamps.tint, blend);
    p.tdir = mix(p.tdir, lamps.tint_dir, blend);
    p.fill = mix(p.fill, max(lamps.total - lamps.key - lamps.tint, vec3f(0.0)), blend);
    if p.kind == 0u {
      // March the cloud towards the key light, and upwards for the light from all around.
      var through = 0.0;
      for (var k = 1; k <= 4; k++) {
        through += density(p.pos + lamps.key_dir * (f32(k) * 0.4 - 0.1));
      }
      let above = density(p.pos + vec3f(0.0, 0.4, 0.0)) + density(p.pos + vec3f(0.0, 0.9, 0.0));
      p.shadow = mix(p.shadow, exp(-0.8 * through), blend);
      p.open = mix(p.open, exp(-0.3 * (above + density(p.pos))), blend);
    }
  }
  particles[i] = p;
  if p.age < p.life {
    let n = atomicAdd(&args[p.kind * 4u + 1u], 1u);
    lists[p.kind * sim.capacity + n] = i;
  }
}

const RAIN_BOX = vec3f(26.0, 12.0, 26.0);
const ROOF_Y = 10.2;
const HALF_FOOTPRINT = vec2f(32.1, 22.1);
/** How long a splash is seen, in seconds; draw.wgsl has the same. */
const SPLASH = 0.28;

// The cover is drawn with back faces, so it holds the underside of the top slab: add its thickness
// (SLAB in the level).
const COVER_SLAB = 0.3;

// Height of what rain hits below p, from the rain cover; the ground where there is none.
fn surface_under(p: vec3f) -> f32 {
  let q = (p.xz - shadows.cover_min.xz) / shadows.cover_size.xz;
  if any(q < vec2f(0.0)) || any(q >= vec2f(1.0)) {
    return 0.0;
  }
  let height = textureLoad(rain_cover, vec2u(q * vec2f(textureDimensions(rain_cover))), 0);
  return max(shadows.cover_min.y + height * shadows.cover_size.y + COVER_SLAB, 0.0);
}

// Stateless drops in a box that follows the camera, kept only where the sky is open. A drop that has
// just passed through a surface near the camera is shown as its splash.
@compute @workgroup_size(64)
fn rain(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if i >= sim.rain_count {
    return;
  }
  var state = hash(i + 7u);
  let start = vec3f(rand(&state), rand(&state), rand(&state));
  if rand(&state) > g.rain {
    return;
  }
  let fall = vec3f(1.1, -12.0 - 4.0 * rand(&state), 0.4);
  // Centre the box a little ahead of the camera.
  let ahead = -vec3f(g.view[0].z, g.view[1].z, g.view[2].z);
  let corner = g.camera + ahead * vec3f(11.0, 3.0, 11.0) - RAIN_BOX * 0.5;
  var p = corner + fract((start * RAIN_BOX + fall * g.time - corner) / RAIN_BOX) * RAIN_BOX;
  var splash = 0.0;
  var open = 1.0;
  if shadows.cover_size.x > 0.0 {
    let ground = surface_under(p);
    if p.y < ground {
      let since = (ground - p.y) / -fall.y;
      if since > SPLASH || distance(p, g.camera) > 16.0 {
        return;
      }
      splash = max(since / SPLASH, 0.01);
      p = vec3f(p.x - fall.x * since, ground + 0.015, p.z - fall.z * since);
    } else {
      open = rain_at(p);
      if open < 0.05 {
        return;
      }
    }
  } else if p.y < 0.0 || (all(abs(p.xz) <= HALF_FOOTPRINT) && p.y <= ROOF_Y) {
    return;
  }
  let lamps = gather(p);
  // Drops are little lenses: far brighter with the lamp behind them than lit from the camera's side.
  let forward = pow(saturate(dot(normalize(p - g.camera), lamps.key_dir)), 6.0);
  let lit = lamps.total * 0.45 + lamps.key * forward * 6.0 + vec3f(0.06, 0.078, 0.11);
  // Falling drops fill `drops` from the front, splashes from the back: each has its own draw.
  var n: u32;
  if splash > 0.0 {
    n = sim.rain_count - 1u - atomicAdd(&args[17], 1u);
  } else {
    n = atomicAdd(&args[13], 1u);
  }
  drops[n] = Drop(p, splash, lit * (0.4 + 1.2 * rand(&state)) * open, 0.22 + 0.35 * rand(&state));
}
