// Streets of a European town, for pieces with `StreetFlag.europe`. After streets_paint.wgsl, whose patterns it uses.
// All paint is white. `v` is right of the way positive: traffic there runs towards the end of the stretch.

const STREET = 0u;
const AVENUE = 1u;
const HIGHWAY = 2u;
const LANE = 3u;
const TREES = 4u;
const BOULEVARD = 5u;
const ONEWAY = 6u;
const FOOTPATH = 7u;
const TRAM = 9u;
const RAMP = 10u;
const GIVE_WAY = 1u;
const STOP_LINE = 2u;
const ROUND = 3u;
const KERB = vec3f(0.34, 0.33, 0.31);

struct Way {
  kind: u32,
  start: u32, // what waits there
  end: u32,
  ring: bool,
  // Sides on which a road leaves.
  start_left: bool,
  start_right: bool,
  end_left: bool,
  end_right: bool,
}
fn way_at(at: u32) -> Way {
  let e = words[at + 5u];
  return Way((e & 0xffu) - 1u, (e >> 8u) & 3u, (e >> 10u) & 3u, (e & 0x1000u) != 0u, (e & 0x2000u) != 0u,
    (e & 0x4000u) != 0u, (e & 0x8000u) != 0u, (e & 0x10000u) != 0u);
}
fn walk_of(kind: u32) -> f32 {
  switch kind {
    case STREET, TRAM: { return 3.0; }
    case AVENUE, TREES: { return 3.2; }
    case BOULEVARD: { return 3.4; }
    case ONEWAY: { return 2.6; }
    case LANE: { return 0.9; }
    default: { return 0.0; }
  }
}
// Radius of the kerb at a corner.
fn corner_of(kind: u32) -> f32 {
  return select(4.0, 2.0, kind == LANE);
}
// Beside a crossing road, on the side of `v`: inside its setback, or -1.
fn across_road(road: Road, way: Way, v: f32) -> bool {
  let right = v > 0.0;
  return (road.start > 0.0 && road.from_start < road.start && select(way.start_left, way.start_right, right))
    || (road.end > 0.0 && road.to_end < road.end && select(way.end_left, way.end_right, right));
}

// The round end of a piece reaches no farther than the far edge of the road it meets.
fn short_of(road: Road) -> f32 {
  return select(1.0, within(road.from_start, -road.start, 1e6), road.start > 0.0)
    * select(1.0, within(road.to_end, -road.end, 1e6), road.end > 0.0);
}

// Small stones in rows.
fn setts(p: vec2f) -> vec3f {
  let seen = 1.0 - smoothstep(0.05, 0.12, spot.texel);
  let row = floor(p.y / 0.16);
  let q = vec2f(p.x + 0.09 * row, p.y);
  let own = mix(0.5, hash2(vec2i(vec2f(floor(q.x / 0.18), row))), seen);
  let joint = max(lines(q.x, 0.18, 0.02), lines(p.y, 0.16, 0.02));
  return vec3f(1.0, 0.95, 0.88) * 0.12 * (0.72 + 0.4 * own + 0.35 * (grains(p, 3.0) - 0.5)) * (1.0 - 0.4 * joint);
}
fn flags_of_stone(p: vec2f) -> vec3f {
  let size = vec2f(0.6, 0.4);
  let row = floor(p.y / size.y);
  let x = p.x + 0.3 * row;
  let seen = 1.0 - smoothstep(0.12, 0.4, spot.texel);
  let own = mix(0.5, hash2(vec2i(vec2f(floor(x / size.x), row))), seen);
  let joint = max(lines(x, size.x, 0.015), lines(p.y, size.y, 0.015));
  let c = 0.23 * (0.9 + 0.2 * own + 0.3 * (grains(p, 8.0) - 0.5) + 0.1 * (grains(p, 0.7) - 0.5));
  return vec3f(0.99, 0.985, 0.96) * c * (1.0 - 0.3 * joint);
}
// How old a street's cover is, 0..1.
fn age_of(seed: u32) -> f32 {
  return hash2(vec2i(i32(seed), 77));
}
// Dark when new, grey and cracked when old, mended here and there; `q` is along and across the way.
fn tarmac(p: vec2f, q: vec2f, seed: u32) -> vec3f {
  let age = age_of(seed);
  var c = mix(0.052, 0.098, age) * (0.74 + 0.34 * grains(p, 27.0) + 0.2 * grains(p, 2.1));
  if spot.texel < 1.5 {
    let seen = 1.0 - smoothstep(0.5, 1.5, spot.texel);
    let id = i32(seed);
    // Squares cut out and filled again, darker than what is around them.
    let cell = vec2i(vec2f(floor(q.x / 11.0), floor(q.y / 2.9 + 0.5)));
    let pick = hash2(cell + vec2i(id, 5));
    if pick > 0.97 - 0.2 * age {
      let long = 1.4 + 6.0 * hash2(cell + vec2i(id, 6));
      let y = (fract(q.y / 2.9 + 0.5) - 0.5) * 2.9;
      let x = fract(q.x / 11.0) * 11.0 - 0.8;
      let wide = 0.7 + 0.6 * hash2(cell + vec2i(id, 7));
      let inside = within(x, 0.0, long) * within(y, -wide, wide);
      let seam = inside - within(x, 0.05, long - 0.05) * within(y, 0.05 - wide, wide - 0.05);
      c *= mix(1.0, select(0.72, 1.18, pick > 0.985), inside * seen) * (1.0 - 0.4 * seam * seen);
    }
    // Where a pipe was laid: a narrow strip along the way.
    let reach = vec2i(i32(floor(q.x / 47.0)), id);
    if hash2(reach + vec2i(3, 1)) > 0.62 {
      let begin = 47.0 * 0.4 * hash2(reach + vec2i(5, 1));
      let middle = 4.0 * (hash2(vec2i(id, 9)) - 0.5);
      let strip = within(fract(q.x / 47.0) * 47.0, begin, begin + 24.0) * within(q.y, middle - 0.42, middle + 0.42);
      c *= 1.0 - 0.24 * strip * seen;
    }
    // Joints of the paver.
    c *= 1.0 - 0.22 * seen * lines(q.y + 0.05, 2.9, 0.04);
    c *= 0.92 + 0.16 * mix(0.5, hash2(vec2i(floor(p * 14.0))), 1.0 - smoothstep(0.03, 0.09, spot.texel));
  }
  if spot.texel < 0.3 && age > 0.35 {
    // Cracks run where a slow noise crosses its middle; some were closed with tar.
    let bent = p + 1.1 * vec2f(noise(p * 0.8), noise(p * 0.8 + 9.0));
    let where_old = smoothstep(0.42, 0.62, noise(p * 0.07 + 3.0)) * smoothstep(0.35, 0.8, age);
    let fine = 1.0 - smoothstep(0.0, 0.012 + 0.03 * spot.texel, abs(noise(bent * 0.33) - 0.5));
    let sealed = 1.0 - smoothstep(0.018, 0.026 + 0.05 * spot.texel, abs(noise(bent.yx * 0.17 + 21.0) - 0.5));
    let fades = 1.0 - smoothstep(0.12, 0.3, spot.texel);
    c *= 1.0 - fades * where_old * max(0.5 * fine, 0.6 * sealed);
  }
  return vec3f(1.0, 0.985, 0.95) * c;
}
struct Iron {
  color: vec3f,
  there: f32,
}
// Covers of the sewers in the lanes, and gratings at the kerb where the rain goes.
fn irons(q: vec2f, half: f32, seed: u32) -> Iron {
  if spot.texel > 0.35 {
    return Iron(vec3f(0.0), 0.0);
  }
  let seen = 1.0 - smoothstep(0.2, 0.35, spot.texel);
  let cell = i32(floor(q.x / 31.0));
  let own = vec2f(hash2(vec2i(cell, i32(seed))), hash2(vec2i(i32(seed), cell + 400)));
  let o = vec2f(fract(q.x / 31.0) * 31.0 - 5.0 - 20.0 * own.x, q.y - (own.y - 0.5) * half * 1.1);
  let d = length(o);
  let lid = within(d, -1.0, 0.36);
  let rim = ring(d, 0.33, 0.035) + 0.6 * lines(o.x, 0.11, 0.04) * within(d, -1.0, 0.28);
  let g = vec2f(fract(q.x / 23.0) * 23.0 - 11.0, half - 0.24 - abs(q.y));
  let grate = within(g.x, -0.26, 0.26) * within(g.y, -0.2, 0.2);
  let slots = lines(g.x, 0.09, 0.045) * within(g.y, -0.15, 0.15);
  let c = mix(vec3f(0.085, 0.078, 0.07) * (1.0 - 0.6 * rim), vec3f(0.075, 0.07, 0.065) * (1.0 - 0.9 * slots), step(lid, grate));
  return Iron(c, max(lid, grate) * seen);
}
fn planted(p: vec2f) -> vec3f {
  return lawn(p) * vec3f(0.95, 1.05, 0.9);
}

fn europe_walk(in: Line, road: Road) -> Paint {
  let way = way_at(in.piece);
  let d = off(in) - road.half;
  // Inside a roundabout: stones for long lorries, then grass.
  if way.ring && in.q.y < 0.0 {
    let cover = within(d, -0.5, 14.0) * within(in.q.x, -0.6, in.length + 0.6);
    var c = select(planted(in.p), setts(in.p) * 1.5, d < 1.6);
    c = mix(c, KERB, within(d, 1.6, 1.85) + within(d, 0.0, 0.15));
    return paint(c, 0.9, select(1.0, 0.3, d < 1.85), cover);
  }
  let wide = walk_of(way.kind);
  if d > wide + spot.texel || d < -0.5 - spot.texel {
    return Paint(vec4f(0.0), vec4f(0.0));
  }
  var c = flags_of_stone(in.p);
  if way.kind == LANE {
    c = setts(in.p) * 1.35;
  }
  c = mix(c, KERB, within(d, 0.0, 0.15));
  c *= 1.0 - 0.35 * within(d, 0.15, 0.2);
  return paint(c, 0.86, 0.5, band(in, road.half + wide) * short_of(road));
}

// Two rails in the ground, their middle at `c` across.
fn rails(v: f32, c: f32) -> f32 {
  return within(abs(v - c), 0.68, 0.77);
}

fn europe_road(in: Line, road: Road) -> Paint {
  let way = way_at(in.piece);
  let u = road.from_start;
  let v = in.q.y;
  let a = abs(v);
  let p = in.p;
  let along = vec2f(u, v);
  if road.kind == 9u { // a path: fine gravel, or light stones
    let soft = road.half - 0.35 + 0.5 * (grains(p, 1.4) - 0.5);
    let cover = band(in, soft + 0.2);
    let gravel = vec3f(0.21, 0.18, 0.135) * (0.75 + 0.35 * grains(p, 6.0) + 0.3 * grains(p, 0.3));
    return paint(select(gravel, flags_of_stone(p) * 1.1, chance(road, 1u) > 0.6), 0.93, 0.6, cover);
  }
  if way.kind == 8u || road.kind == 10u {
    let rail = rails(v, 0.0);
    let sleeper = lines(u, 0.61, 0.24) * within(a, -2.0, 1.3);
    var c = mix(ballast(p), vec3f(0.075, 0.058, 0.045), sleeper);
    c = mix(c, vec3f(0.24, 0.2, 0.17), rail);
    return paint(c, mix(0.95, 0.4, rail), 0.6, band(in, road.half));
  }
  let kind = way.kind;
  let half = road.half;
  let paved = walk_of(kind) > 0.0;

  // The kerb rounds the corner where another road leaves.
  let right = v > 0.0;
  var fillet = 0.0;
  var curb = 0.0;
  let r = corner_of(kind);
  let rim = half;
  for (var side = 0; side < 2; side++) {
    let back = select(road.end, road.start, side == 0);
    let arm = select(select(way.end_left, way.end_right, right), select(way.start_left, way.start_right, right), side == 0);
    let x = select(road.to_end, u, side == 0) - back;
    let e = a - rim;
    let round = select(way.end, way.start, side == 0) == ROUND;
    if paved && !way.ring && !round && back > 0.0 && arm && x >= 0.0 && x < r && e > -0.3 && e < r {
      let out = distance(vec2f(x, e), vec2f(r, r)) - r;
      let inside = saturate(out / spot.texel + 0.5);
      fillet = max(fillet, inside);
      curb = max(curb, within(out, -0.15, 0.0));
    }
  }
  var edge = half;
  if kind == LANE {
    edge = half - 0.2 + 0.4 * (grains(p, 2.0) - 0.5);
  }
  let cover = max(band(in, edge) * short_of(road), max(fillet, curb));
  if cover <= 0.0 {
    return Paint(vec4f(0.0), vec4f(0.0));
  }

  var c = tarmac(p, along, road.seed);
  var rough = 0.88;
  var soft = 0.0;
  let open = !across_road(road, way, v);
  // Clear of junctions, for what stands in the road.
  let mid = within(u, road.start + select(0.0, 9.0, road.start > 0.0), 1e6)
    * within(road.to_end, road.end + select(0.0, 9.0, road.end > 0.0), 1e6);
  let inside = within(a, -1.0, half);
  // Polished and dark where wheels run.
  if spot.texel < 0.8 && kind != LANE && kind != TRAM {
    let lane = select(select(3.0, 3.5, kind == HIGHWAY), min(half, 3.8), half < 6.5);
    let bed = select(select(0.0, 0.6, kind == AVENUE), 3.5, kind == BOULEVARD);
    let from_middle = select(bed, 1.35, kind == HIGHWAY);
    let q = (fract(max(a - from_middle, 0.0) / lane) - 0.5) * lane;
    let track = exp(-pow((abs(q) - 0.8) * 3.0, 2.0));
    c *= 1.0 - 0.13 * track * grains(p, 5.0) * 2.0 * (1.0 - smoothstep(0.3, 0.8, spot.texel));
  }

  // Oil and rubber where everybody waits.
  if spot.texel < 1.0 {
    let waits = max(select(0.0, 1.0 - smoothstep(4.0, 26.0, u - road.start), way.start >= 1u && road.start > 0.0 && v < 0.0),
      select(0.0, 1.0 - smoothstep(4.0, 26.0, road.to_end - road.end), way.end >= 1u && road.end > 0.0 && v > 0.0));
    c *= 1.0 - 0.3 * waits * smoothstep(0.3, 0.7, grains(p, 1.6)) * exp(-pow((abs(a - 0.5 * min(half, 7.0)) - 0.2) * 0.9, 2.0));
  }

  switch kind {
    case LANE: {
      if chance(road, 2u) > 0.45 {
        c = setts(p);
      } else {
        c *= 1.15;
      }
    }
    case AVENUE: {
      if chance(road, 31u) > 0.4 {
        let bed = within(a, -1.0, 0.75) * mid;
        c = mix(c, mix(planted(p), KERB, within(a, 0.6, 0.75)), bed);
        soft = bed;
      }
      c = mix(c, setts(p) * 0.85, within(a, 6.45, half) * mid);
    }
    case HIGHWAY: {
      let shoulder = within(a, half - 2.3, half);
      c = mix(c, c * 1.3, shoulder);
      let bed = within(a, -1.0, 1.1);
      c = mix(c, mix(planted(p) * 0.85, KERB * 0.8, within(a, 0.9, 1.1)), bed);
      c = mix(c, vec3f(0.42, 0.43, 0.45), within(a, -1.0, 0.16));
      c = mix(c, vec3f(0.12), within(a, -1.0, 0.16) * lines(u, 4.0, 0.3));
      soft = bed * 0.7;
      rough = 0.8;
    }
    case TREES: {
      let park = within(a, half - 2.2, half) * mid;
      var bay = setts(p) * 0.85;
      let pit = lines(u, 11.0, 1.5) * within(a, half - 1.9, half - 0.35);
      let tree = mix(vec3f(0.06, 0.048, 0.032), planted(p), smoothstep(0.35, 0.65, grains(p, 0.7)));
      bay = mix(bay, tree, pit);
      c = mix(c, bay, park);
    }
    case ONEWAY: {
      if !way.ring {
        c = mix(c, setts(p) * 0.85, within(v, half - 2.1, half) * mid);
      }
    }
    case BOULEVARD: {
      let bed = within(a, -1.0, 3.5) * mid;
      let grass = chance(road, 32u) > 0.45;
      var track = select(flags_of_stone(p) * 0.75, planted(p), grass);
      let on = within(a, 0.75, 2.45);
      track = mix(track, select(setts(p) * 0.9, track * vec3f(1.15, 0.9, 0.75), grass), on * 0.6);
      track = mix(track, KERB, within(a, 3.3, 3.5));
      c = mix(c, track, bed);
      soft = select(0.2, 0.9, grass) * bed;
      c = mix(c, setts(p) * 0.85, within(a, 9.7, half) * mid);
      let steel = max(rails(v, 1.6), rails(v, -1.6));
      c = mix(c, vec3f(0.3, 0.29, 0.28), steel);
      rough = mix(rough, 0.35, steel);
    }
    case TRAM: {
      let cobbled = chance(road, 33u) > 0.5;
      c = mix(c, setts(p) * 0.85, within(a, 0.6, 2.6) * f32(cobbled));
      let steel = max(rails(v, 1.6), rails(v, -1.6));
      c = mix(c, vec3f(0.3, 0.29, 0.28), steel);
      rough = mix(rough, 0.35, steel);
    }
    default: {}
  }
  // A gutter of three rows of stones.
  if paved && kind != LANE && open {
    let gutter = within(a, half - 0.3, half) * (1.0 - fillet);
    c = mix(c, setts(p.yx) * 1.2, gutter * inside);
  }
  if paved && kind != LANE && soft < 0.1 {
    let iron = irons(along, rim, road.seed);
    c = mix(c, iron.color, iron.there);
    rough = mix(rough, 0.55, iron.there);
  }
  if curb > 0.0 && a > rim - 0.05 {
    c = mix(c, KERB, curb);
  }
  return paint(c, rough, soft, cover);
}

// Along the way from the tail `x`, and `y` to the driver's right. `turn`: 0 ahead, -1 left, 1 right.
fn arrow(x: f32, y: f32, turn: f32) -> f32 {
  if turn == 0.0 {
    let head = 0.42 * saturate(1.0 - (x - 1.8) / 1.0);
    return within(x, 0.0, 1.8) * within(y, -0.09, 0.09) + within(x, 1.8, 2.8) * within(y, -head, head);
  }
  let s = y * turn;
  let head = 0.45 * saturate(1.0 - (s - 0.45) / 0.55);
  return within(x, 0.0, 1.7) * within(s, -0.09, 0.09) + within(x, 1.52, 1.7) * within(s, -0.09, 0.45)
    + within(s, 0.45, 1.0) * within(x, 1.61 - head, 1.61 + head);
}

// Boxes for parked cars beside the kerb.
fn bays(u: f32, a: f32, inner: f32, outer: f32) -> f32 {
  return within(a, inner - 0.1, inner) * lines(u, 2.0, 1.0) + lines(u, 6.0, 0.1) * within(a, inner, outer);
}

fn europe_marks(in: Line, road: Road) -> Paint {
  let way = way_at(in.piece);
  let kind = way.kind;
  let u = road.from_start;
  let left = road.to_end;
  let v = in.q.y;
  let a = abs(v);
  let half = road.half;
  let own = within(in.q.x, 0.0, in.length) * within(v, -half, half);
  if own <= 0.0 || spot.texel > 2.1 || kind == LANE || kind == FOOTPATH || kind == 8u {
    return Paint(vec4f(0.0), vec4f(0.0));
  }
  let worn = 0.6 + 0.4 * smoothstep(0.25, 0.6, grains(in.p, 1.1) * 0.6 + 0.4 * grains(in.p, 14.0));
  let one = kind == ONEWAY || kind == RAMP;
  let paved = walk_of(kind) > 0.0;
  // Where lines along the way begin: behind the crossing and the line one waits at.
  let clear_start = select(0.0, road.start + select(1.0, 6.0, way.start != 0u || way.start_left || way.start_right), road.start > 0.0);
  let clear_end = select(0.0, road.end + select(1.0, 6.0, way.end != 0u || way.end_left || way.end_right), road.end > 0.0);
  let open = within(u, clear_start, 1e6) * within(left, clear_end, 1e6);
  // Solid on the last metres before a junction.
  let near = (road.start > 0.0 && u < road.start + 22.0) || (road.end > 0.0 && left < road.end + 22.0);
  let dash = select(lines(u, 9.0, 3.0), 1.0, near);
  var white = 0.0;
  // The width traffic has on one side, from the middle out.
  var inner = 0.0;
  var outer = half;

  switch kind {
    case STREET, TRAM: {
      white = within(a, -1.0, 0.06) * dash;
    }
    case TREES: {
      outer = half - 2.2;
      white = within(a, -1.0, 0.06) * dash + lines(u, 5.5, 0.1) * within(a, outer, half) * (1.0 - lines(u, 11.0, 1.7));
    }
    case AVENUE: {
      inner = 0.75;
      if chance(road, 31u) <= 0.4 {
        white = within(a, 0.09, 0.2);
      } else {
        white = within(a, 0.95, 1.07);
      }
      outer = 6.45;
      white += within(a, 3.5, 3.62) * dash + bays(u, a, outer, half);
    }
    case BOULEVARD: {
      inner = 3.5;
      outer = 9.7;
      white = within(a, 3.7, 3.82) + within(a, 6.5, 6.62) * dash + bays(u, a, outer, half);
    }
    case HIGHWAY: {
      inner = 1.1;
      white = within(a, 1.35, 1.55) + within(a, half - 2.5, half - 2.2) + within(a, 4.8, 4.95) * lines(u, 18.0, 6.0);
    }
    case RAMP: {
      white = within(a, half - 0.55, half - 0.35);
      white += arrow(fract(u / 45.0) * 45.0 - 20.0, v, 0.0);
    }
    case ONEWAY: {
      if way.ring {
        white = within(a, half - 0.35, half - 0.22) * lines(u, 2.0, 1.0) + within(v, -half + 0.2, -half + 0.34);
      } else {
        outer = half - 2.1;
        white = within(v, outer - 0.1, outer) + lines(u, 5.5, 0.1) * within(v, outer, half);
        white += arrow(fract(u / 32.0) * 32.0 - 14.0, v + 1.0, 0.0);
      }
    }
    default: {}
  }
  white *= open;

  if paved {
    for (var side = 0; side < 2; side++) {
      let at_start = side == 0;
      let code = select(way.end, way.start, at_start);
      let back = select(road.end, road.start, at_start);
      if back <= 0.0 {
        continue;
      }
      let x = select(left, u, at_start) - back;
      // Across, to the right of who comes to this end.
      let y = select(v, -v, at_start);
      if code != 0u {
        // A crossing: bars along the way. Not over the bed of a boulevard's trams.
        white += within(x, 1.0, 4.0) * lines(v, 1.0, 0.5) * within(a, -1.0, half - 0.45);
      }
      let lane = select(within(y, inner + 0.15, outer - 0.3), within(v, -half + 0.3, outer - 0.3), one);
      if code == STOP_LINE {
        white += within(x, 4.9, 5.25) * lane;
      } else if code == GIVE_WAY && half > 3.6 {
        // Teeth, pointing at who comes.
        let tooth = 0.5 * saturate(1.0 - (x - 4.8) / 0.65);
        white += within(x, 4.8, 5.45) * lines(v, 0.75, tooth) * lane;
      } else if code == GIVE_WAY {
        white += within(x, 4.9, 5.15) * lines(v, 0.9, 0.5) * lane;
      } else if code == ROUND {
        white += within(x, 4.8, 5.2) * lines(v, 0.9, 0.55) * lane;
      }
      if code == STOP_LINE && (kind == AVENUE || kind == BOULEVARD) {
        for (var k = 0; k < 2; k++) {
          // Painted to be read by who drives towards the junction.
          let t = select(15.0, 35.0, k == 1) - x;
          let near = select(5.0, 2.1, kind == AVENUE);
          let l = y - near;
          let r = y - near - 3.0;
          let turns_left = select(way.end_left, way.start_right, at_start);
          let turns_right = select(way.end_right, way.start_left, at_start);
          white += select(arrow(t, l, 0.0), arrow(t, l, -1.0), turns_left);
          white += arrow(t, r, 0.0) + select(0.0, arrow(t, r, 1.0), turns_right);
        }
      }
    }
  }
  return paint(WHITE * 1.05, 0.75, 0.0, saturate(white) * worn * own);
}
