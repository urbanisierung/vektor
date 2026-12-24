// Says where each record's thing is now, whether the eye can see it, and in which detail; the survivors go to
// their shape's part of the instance buffer, and are counted in its draw's arguments.
const BLOCK = 90.0; // CROWD_BLOCK
const NONE = 0xffffffffu;
const TAU = 6.2831853;

struct Frame {
  planes: array<vec4f, 6>,
  eye: vec3f,
  time: f32,
  dt: f32,
  night: f32,
  brakes: f32,
  keeps: f32,
  kept: array<vec4f, 48>, // CROWD_KEEP
}
struct Record {
  from_: vec3f,
  s: f32,
  to: vec3f,
  info: u32,
}
struct Lane {
  speed: f32,
  gap: f32,
  density: f32,
  stop: f32,
  things: vec4u,
  upto: vec3f,
  row: f32,
}
struct Thing {
  shapes: vec4u, // three levels and the lamp
  to: vec4f,
  tints: u32,
  colours: array<u32, 8>,
}
struct Range {
  first: u32,
  capacity: u32,
}
struct Arguments {
  index_count: u32,
  instance_count: atomic<u32>,
  first_index: u32,
  base_vertex: u32,
  first_instance: u32,
}
struct Instance {
  x: f32,
  y: f32,
  z: f32,
  colour: u32,
  dir: vec2f,
  moved: f32,
  size: f32,
}
@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var<storage, read> lanes: array<Lane>;
@group(0) @binding(2) var<storage, read> things: array<Thing>;
@group(0) @binding(3) var<storage, read> ranges: array<Range>;
@group(0) @binding(4) var<storage, read_write> arguments: array<Arguments>;
@group(0) @binding(5) var<storage, read_write> instances: array<Instance>;
@group(0) @binding(6) var<storage, read> records: array<Record>;

fn hash(a: u32, b: u32) -> f32 {
  var h = a * 374761393u + b * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return f32((h ^ (h >> 16u)) >> 8u) / 16777216.0;
}

fn emit(shape: u32, instance: Instance) {
  let n = atomicAdd(&arguments[shape].instance_count, 1u);
  if n < ranges[shape].capacity {
    instances[ranges[shape].first + n] = instance;
  }
}

fn seen(at: vec3f, radius: f32) -> bool {
  for (var i = 0u; i < 6u; i++) {
    if dot(frame.planes[i].xyz, at) + frame.planes[i].w < -radius {
      return false;
    }
  }
  return true;
}

// `dir` is where it heads, `key` its own number, for its colour. `pace`: for things in a lane the share of its speed, else -1.
fn show(id: u32, at: vec3f, dir: vec2f, moved: f32, size: f32, key: u32, pace: f32) {
  let thing = things[id];
  let away = frame.eye - at;
  let far = length(away);
  // Wide enough for the longest ship, and for shadows that reach in from outside.
  let radius = select(30.0, 250.0, thing.to.x > 8000.0);
  if far > max(max(thing.to.x, thing.to.y), max(thing.to.z, thing.to.w)) || !seen(at, radius) {
    return;
  }
  if pace >= 0.0 {
    for (var i = 0u; i < u32(frame.keeps); i++) {
      let d = at.xz - frame.kept[i].xy;
      if dot(d, d) < frame.kept[i].z * frame.kept[i].z {
        return;
      }
    }
  }
  var colour = 0xffffffu;
  if thing.tints > 0u {
    colour = thing.colours[min(u32(hash(key, 11u) * f32(thing.tints)), thing.tints - 1u)];
  }
  // Its chance goes along for skin, hair and trousers.
  colour = (colour & 0xffffffu) | (u32(hash(key, 29u) * 255.99) << 24u);
  for (var level = 0u; level < 3u; level++) {
    if thing.shapes[level] != NONE && far <= thing.to[level] {
      emit(thing.shapes[level], Instance(at.x, at.y, at.z, colour, dir, moved, size));
      break;
    }
  }
  // Brake lamps, seen from behind: brighter than 1 burns by day, see crowd_draw.wgsl.
  if frame.brakes > 0.0 && pace >= 0.0 && pace < 0.7 && thing.shapes.w != NONE && far < 260.0
    && dot(dir, away.xz) < 0.0 {
    let end = dir * -2.3;
    let side = vec2f(-dir.y, dir.x) * 0.6;
    let glow = 2.0 + 0.55 * smoothstep(0.7, 0.6, pace);
    emit(thing.shapes.w, Instance(at.x + end.x + side.x, at.y + 0.8, at.z + end.y + side.y, 0x0a14ffu, dir, moved, glow));
    emit(thing.shapes.w, Instance(at.x + end.x - side.x, at.y + 0.8, at.z + end.y - side.y, 0x0a14ffu, dir, moved, glow));
  }
  // Head lamps towards you, tail lamps away from you. Far off only some are lit, and they fade: else the
  // lamps of whole boroughs, each at least a pixel, run together into one carpet.
  if frame.night > 0.02 && thing.shapes.w != NONE && far <= thing.to.w
    && hash(key, 17u) < mix(1.0, 0.22, smoothstep(900.0, 4500.0, far)) {
    let ahead = dot(dir, away.xz) > 0.0;
    let end = dir * select(-2.3, 2.3, ahead) * size;
    let tone = select(0x0a14ffu, 0xd2ecffu, ahead);
    // Tail lamps are the weaker ones.
    let bright = select(0.45, 1.0, ahead) * (1.0 - 0.85 * smoothstep(2000.0, thing.to.w, far));
    if frame.brakes > 0.0 && far < 260.0 {
      // Near enough to tell the two lamps of a car.
      let side = vec2f(-dir.y, dir.x) * 0.6;
      let glow = 2.0 + 0.35 * bright;
      emit(thing.shapes.w, Instance(at.x + end.x + side.x, at.y + 0.72, at.z + end.y + side.y, tone, dir, moved, glow));
      emit(thing.shapes.w, Instance(at.x + end.x - side.x, at.y + 0.72, at.z + end.y - side.y, tone, dir, moved, glow));
    } else {
      emit(thing.shapes.w, Instance(at.x + end.x, at.y + 0.75, at.z + end.y, tone, dir, moved, bright));
    }
  }
}

@compute @workgroup_size(64)
fn cs_place(@builtin(global_invocation_id) global: vec3u) {
  if global.x >= arrayLength(&records) {
    return;
  }
  let record = records[global.x];
  let place = record.info & 0xffffu;
  let id = (record.info >> 16u) & 0xffu;
  let motion = record.info >> 24u;
  if motion == 0u {
    let lane = lanes[id];
    let along = record.to - record.from_;
    let span = length(along.xz);
    if span <= 0.0 {
      return;
    }
    // At lights they bunch up, more and then less.
    let most = lane.stop * BLOCK / TAU;
    let now = most * (0.74 + 0.2 * sin(frame.time * 0.14));
    let driven = lane.speed * frame.time;
    let k = i32(ceil((record.s - most - driven) / lane.gap)) + i32(place);
    let q = f32(k) * lane.gap + driven;
    let phase = fract(q / BLOCK) * TAU;
    let at = q - now * sin(phase) - record.s;
    if at < 0.0 || at >= span {
      return;
    }
    let key = bitcast<u32>(k) * 31u + id;
    var taken = key;
    if lane.row > 0.0 {
      // Coupled: a whole row comes or none of it, with two places between rows.
      let row = floor(f32(k) / (lane.row + 2.0));
      if f32(k) - row * (lane.row + 2.0) >= lane.row {
        return;
      }
      taken = bitcast<u32>(i32(row)) * 31u + id;
    }
    if hash(taken, 3u) >= lane.density {
      return;
    }
    let pick = hash(key, 7u);
    var n = 0u;
    while n < 3u && pick >= lane.upto[n] {
      n++;
    }
    let pace = 1.0 - now * TAU / BLOCK * cos(phase);
    let moved = lane.speed * frame.dt * pace;
    show(lane.things[n], record.from_ + along * (at / span), along.xz / span, moved, 1.0, key, pace);
  } else if motion == 1u {
    let dir = vec2f(cos(record.to.x), sin(record.to.x));
    show(id, record.from_, dir, record.to.z, record.to.y, u32(record.s * 16777216.0),
      // One that drives says so, and whether it brakes.
      select(select(1.0, 0.4, place == 2u), -1.0, place == 0u));
  } else {
    let radius = max(record.to.x, 0.1);
    let turn = record.s * TAU + frame.time * record.to.y / radius;
    let spot = vec3f(cos(turn), 0.0, sin(turn)) * radius;
    let swoop = record.to.z * sin(turn * 2.0 + record.s * 40.0);
    show(id, record.from_ + spot + vec3f(0.0, swoop, 0.0), vec2f(-sin(turn), cos(turn)),
      record.to.y * frame.dt, 1.0, u32(record.s * 16777216.0), -1.0);
  }
}

// A shape that had more to draw than room draws what it has room for.
@compute @workgroup_size(1)
fn cs_clamp() {
  for (var i = 0u; i < arrayLength(&ranges); i++) {
    let count = atomicLoad(&arguments[i].instance_count);
    atomicStore(&arguments[i].instance_count, min(count, ranges[i].capacity));
  }
}
