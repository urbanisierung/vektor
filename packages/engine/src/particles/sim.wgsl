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
// Four indirect draws: smoke, spark, splash, rain.
@group(1) @binding(3) var<storage, read_write> args: array<atomic<u32>>;
@group(1) @binding(4) var<uniform> sim: Sim;
@group(1) @binding(5) var scene_depth: texture_depth_2d;
@group(1) @binding(6) var<storage, read_write> drops: array<Drop>;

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
  if e.kind == 0u {
    p.pos = e.pos - back + rand3(&state) * vec3f(0.18, 0.08, 0.18);
    p.vel = e.vel * 0.22 + rand3(&state) * vec3f(0.6, 0.25, 0.6) + vec3f(0.0, 0.35, 0.0);
    p.life = 1.5 + 2.5 * rand(&state);
    p.size = 0.18 + 0.2 * rand(&state);
  } else if e.kind == 1u {
    p.pos = e.pos - back;
    let kick = rand(&state);
    p.vel = e.vel * (0.25 + 1.1 * kick * kick) + rand3(&state) * vec3f(2.4, 1.4, 2.4) * rand(&state)
      + vec3f(0.0, 0.3 + 2.2 * rand(&state) * rand(&state), 0.0);
    p.life = 0.15 + 1.2 * rand(&state) * rand(&state);
    p.size = 0.0018 + 0.0045 * rand(&state) * rand(&state);
  } else {
    p.pos = e.pos - back + rand3(&state) * vec3f(0.12, 0.03, 0.12);
    p.vel = e.vel * 0.3 + rand3(&state) * vec3f(1.1, 0.4, 1.1) + vec3f(0.0, 0.7 + 1.5 * rand(&state), 0.0);
    p.life = 0.25 + 0.45 * rand(&state);
    p.size = 0.05 + 0.07 * rand(&state);
  }
  particles[slot] = p;
}

// A divergence-free swirl (ABC flow), two octaves.
fn swirl(p: vec3f, t: f32) -> vec3f {
  let a = p * 1.7 + vec3f(0.0, -t * 0.6, t * 0.3);
  let b = p.zxy * 4.1 + vec3f(t * 0.9, 0.0, -t * 0.7);
  return (sin(a.zxy) + cos(a.yzx)) * 0.7 + (sin(b.zxy) + cos(b.yzx)) * 0.35;
}

struct Gathered {
  radiance: vec3f,
  weighted: vec3f,
  weight: f32,
}
fn gather(p: vec3f, sum: ptr<function, Gathered>) {
  let list = lights_near(p);
  for (var i = 0u; i < list.count; i++) {
    let s = sample_light(light_index(list, i), p);
    let lum = dot(s.radiance, vec3f(0.2126, 0.7152, 0.0722));
    (*sum).radiance += s.radiance;
    (*sum).weighted += s.to_light * lum;
    (*sum).weight += lum;
  }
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
    let drag = select(0.7, 2.2, p.kind == 2u);
    p.vel = p.vel * exp(-drag * dt) - vec3f(0.0, 9.81, 0.0) * dt;
    let before = p.pos;
    p.pos += p.vel * dt;
    if p.kind == 1u {
      collide(&p, before);
    }
  }
  // Sparks glow by themselves; the others are relit a few frames apart.
  if p.kind != 1u && (newborn || (i + g.frame) % 4u == 0u) {
    var sum = Gathered();
    gather(p.pos, &sum);
    var samples = 1.0;
    if p.kind == 0u {
      let reach = min(0.3 + p.age * 0.5, 1.0);
      gather(p.pos + vec3f(reach, 0.3, 0.0), &sum);
      gather(p.pos - vec3f(reach, 0.0, 0.0), &sum);
      samples = 3.0;
    }
    let light = sum.radiance / samples;
    let dir = sum.weighted / max(sum.weight, 1e-5);
    let blend = select(0.5, 1.0, newborn);
    p.light = mix(p.light, light, blend);
    p.ldir = mix(p.ldir, dir, blend);
  }
  particles[i] = p;
  if p.age < p.life {
    let n = atomicAdd(&args[p.kind * 4u + 1u], 1u);
    lists[p.kind * sim.capacity + n] = i;
  }
}

const RAIN_BOX = vec3f(44.0, 18.0, 44.0);
const ROOF_Y = 10.2;
const HALF_FOOTPRINT = vec2f(32.1, 22.1);

// Stateless drops in a box that follows the camera, kept only where the sky is open.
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
  let corner = g.camera + ahead * vec3f(14.0, 3.0, 14.0) - RAIN_BOX * 0.5;
  let p = corner + fract((start * RAIN_BOX + fall * g.time - corner) / RAIN_BOX) * RAIN_BOX;
  let outside = any(abs(p.xz) > HALF_FOOTPRINT);
  if p.y < 0.0 || !(outside || p.y > ROOF_Y) {
    return;
  }
  var sum = Gathered();
  gather(p, &sum);
  let n = atomicAdd(&args[13], 1u);
  drops[n] = Drop(p, 0.0, (sum.radiance * 0.3 + vec3f(0.022, 0.03, 0.048)) * (0.4 + 1.2 * rand(&state)), 0.0);
}
