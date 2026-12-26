@group(1) @binding(0) var<storage, read_write> plumes: array<Plume>;
@group(1) @binding(1) var<storage, read> sources: array<Source>;
@group(1) @binding(2) var<storage, read_write> lists: array<u32>;
@group(1) @binding(3) var<storage, read_write> args: array<atomic<u32>>;
@group(1) @binding(4) var<uniform> tick: Step;
@group(1) @binding(5) var<storage, read> looks: array<Look>;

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
  if n >= tick.total {
    return;
  }
  // The last source that starts at or before n.
  var lo = 0u;
  var hi = tick.sources - 1u;
  while lo < hi {
    let mid = (lo + hi + 1u) / 2u;
    if sources[mid].first <= n {
      lo = mid;
    } else {
      hi = mid - 1u;
    }
  }
  let e = sources[lo];
  let look = looks[e.look];
  let slot = (tick.start + n) % tick.capacity;
  var state = hash(slot ^ (g.frame * 2654435761u));
  var p: Plume;
  p.look = e.look;
  p.seed = rand(&state);
  p.floor = e.floor;
  p.reach = 0.0;
  // How dense its source was, for as long as it lives.
  p.pad.x = e.thick;
  if look.form == 2u {
    // It hangs where it was made and joins the one of the frame before.
    p.pos = e.pos;
    p.vel = e.vel;
    p.reach = tick.dt * 1.15;
    p.life = look.life;
  } else {
    // All along the way of this frame, so that a fast source leaves no beads.
    let back = e.vel * tick.dt * rand(&state);
    p.pos = e.pos - back + rand3(&state) * look.size * 0.5;
    p.vel = e.vel * look.carry * (0.6 + 0.8 * rand(&state)) + rand3(&state) * look.spread;
    if look.form == 1u {
      p.vel.y = abs(p.vel.y) * 1.5 + look.spread * 0.4 * rand(&state);
    }
    p.life = look.life * (0.55 + 0.45 * rand(&state));
  }
  plumes[slot] = p;
}

// A slow roll of the air, two sizes of it.
fn swirl(p: vec3f, t: f32) -> vec3f {
  let a = p * 0.55 + vec3f(0.0, -t * 0.5, t * 0.3);
  let b = p.zxy * 1.7 + vec3f(t * 0.7, 0.0, -t * 0.6);
  return (sin(a.zxy) + cos(a.yzx)) * 0.7 + (sin(b.zxy) + cos(b.yzx)) * 0.35;
}

@compute @workgroup_size(64)
fn simulate(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if i >= tick.high_water {
    return;
  }
  var p = plumes[i];
  if p.age >= p.life {
    return;
  }
  let look = looks[p.look];
  let newborn = p.age == 0.0;
  let dt = tick.dt;
  p.age += dt;
  if look.form == 0u {
    p.vel = p.vel * exp(-look.drag * dt) + vec3f(0.0, look.rise, 0.0) * dt;
    // The air of the wake rolls it, less and less.
    let roll = swirl(p.pos, g.time) * vec3f(1.0, 0.5, 1.0) * look.spread * 0.6 * min(p.age * 2.0, 1.0);
    p.pos += (p.vel + roll) * dt;
    p.pos.y = max(p.pos.y, p.floor);
  } else if look.form == 1u {
    p.vel = p.vel * exp(-look.drag * dt) - vec3f(0.0, 9.81, 0.0) * dt;
    p.pos += p.vel * dt;
    if p.pos.y < p.floor && p.vel.y < 0.0 {
      p.pos.y = p.floor;
      p.vel *= vec3f(0.55, -0.35, 0.55);
    }
  }
  if newborn || (i + g.frame) % 4u == 0u {
    var total = vec3f(0.0);
    var best = 0.0;
    if day.sun_on > 0.0 {
      let s = sun_light(p.pos);
      total = s.radiance;
      best = dot(s.radiance, vec3f(0.2126, 0.7152, 0.0722));
      p.toward = s.to_light;
    }
    let list = lights_near(p.pos);
    for (var k = 0u; k < list.count; k++) {
      let s = sample_light(light_index(list, k), p.pos);
      let lum = dot(s.radiance, vec3f(0.2126, 0.7152, 0.0722));
      total += s.radiance;
      if lum > best {
        best = lum;
        p.toward = s.to_light;
      }
    }
    p.light = mix(p.light, total, select(0.5, 1.0, newborn));
  }
  plumes[i] = p;
  if p.age < p.life {
    // Clouds in the first list, thin things in the second.
    let list = min(look.form, 1u);
    let n = atomicAdd(&args[list * 4u + 1u], 1u);
    lists[list * tick.capacity + n] = i;
  }
}
