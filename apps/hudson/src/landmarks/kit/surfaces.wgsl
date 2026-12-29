// Surface layers of the landmarks, see surfaces.ts; surface.wgsl of the shell is prepended. v points up.
// Tints multiply the material's colour. On fronts `height` says what is a pane: 1 glass, 0 wall.

fn to_line(x: f32, gap: f32) -> f32 {
  return abs(fract(x / gap + 0.5) - 0.5) * gap;
}

struct Block {
  id: vec2i,
  edge: f32, // to the nearest joint, in units of a course
}
// Courses of blocks, every other one shifted by half.
fn blocks(uv: vec2f, per: vec2i) -> Block {
  let row = i32(floor(uv.y * f32(per.y)));
  let x = uv.x * f32(per.x) + 0.5 * f32(row & 1);
  let col = i32(floor(x));
  let f = vec2f(fract(x), fract(uv.y * f32(per.y)));
  let wide = f32(per.y) / f32(per.x);
  let d = min(min(f.x, 1.0 - f.x) * wide, min(f.y, 1.0 - f.y));
  return Block(vec2i(col % per.x, row), d);
}

fn paint_lm_granite(uv: vec2f, px: f32) -> Surf {
  let warp = vec2f(noise(uv, vec2i(40), 1u), noise(uv, vec2i(40), 2u)) * 0.0025;
  let b = blocks(uv + warp, vec2i(4, 8));
  let r = rand4(b.id, 3u);
  let joint = 1.0 - smoothstep(0.02, 0.055, b.edge);
  let grain = fbm(uv, vec2i(90), 3u, 5u);
  let rough = fbm(uv, vec2i(14), 5u, 8u);
  let rain = fbm(uv, vec2i(18, 2), 4u, 12u);
  let soot = smoothstep(0.0, 0.6, rain + 0.25);
  var s: Surf;
  s.tint = vec3f(0.78) * (0.72 + 0.42 * r.x) * (1.0 + 0.22 * grain + 0.18 * rough) * (1.0 - 0.3 * soot);
  s.tint *= mix(vec3f(1.0), vec3f(1.08, 0.98, 0.86), r.y);
  s.tint = mix(s.tint, vec3f(0.3), joint * 0.75);
  s.height = 0.5;
  s.relief = 26.0 * smoothstep(0.0, 0.16, b.edge) + 14.0 * rough + 3.0 * grain;
  s.rough = 0.9;
  s.occ = 1.0 - 0.5 * joint;
  return s;
}

fn paint_lm_limestone(uv: vec2f, px: f32) -> Surf {
  let b = blocks(uv, vec2i(3, 5));
  let r = rand4(b.id, 4u);
  let joint = cover(b.edge * 800.0 - 7.0, px);
  let cloud = fbm(uv, vec2i(5), 5u, 9u);
  let streak = smoothstep(0.05, 0.7, fbm(uv, vec2i(26, 2), 4u, 21u) + 0.1);
  let pores = fbm(uv, vec2i(110), 2u, 31u);
  var s: Surf;
  s.tint = vec3f(0.93) * (0.93 + 0.1 * r.x) * (1.0 + 0.12 * cloud + 0.06 * pores);
  s.tint *= mix(vec3f(1.0), vec3f(0.74, 0.71, 0.66), streak * 0.5);
  s.tint *= 1.0 - 0.45 * joint;
  s.height = 0.5;
  s.relief = -3.0 * joint + 0.8 * pores + 0.6 * r.y;
  s.rough = 0.84 - 0.1 * r.z;
  s.occ = 1.0 - 0.35 * joint;
  return s;
}

// A pane with what is seen of the room: a blind drawn to some height, a paler ceiling.
fn pane_look(f: vec2f, r: vec4f) -> vec3f {
  let blind = step(1.0 - r.x * r.x * 0.9, f.y) * step(0.3, r.y);
  let deep = mix(vec3f(0.035, 0.045, 0.055), vec3f(0.07, 0.075, 0.08), f.y);
  return mix(deep, vec3f(0.3, 0.29, 0.26) * (0.6 + 0.4 * r.z), blind * 0.8);
}

// Signed distance to a window in the middle of a cell, in millimetres: below 0 inside.
fn window(f: vec2f, share: vec2f, cell: vec2f) -> f32 {
  let d = (abs(f - 0.5) - 0.5 * share) * cell;
  return max(d.x, d.y);
}

fn paint_lm_deco(uv: vec2f, px: f32) -> Surf {
  let per = vec2i(4, 4);
  let q = uv * vec2f(per);
  let id = vec2i(floor(q));
  let f = fract(q);
  let cell = vec2f(3200.0, 3700.0);
  // Two windows in a bay, a thin pier between them, a wide one beside.
  let side = select(1.0, -1.0, f.x < 0.5);
  let g = vec2f(fract(f.x * 2.0), f.y);
  let half_cell = vec2f(1600.0, 3700.0);
  let shift = g.x + side * 0.1;
  let slot = (abs(shift - 0.5) - 0.34) * half_cell.x; // the strip of windows and panels
  let w = max(slot, (abs(f.y - 0.58) - 0.27) * cell.y);
  let r = rand4(id * vec2i(2, 1) + vec2i(select(0, 1, side > 0.0), 0), 3u);
  let in_slot = cover(slot, px);
  let glass = cover(w + 45.0, px);
  let frame = cover(w, px) - glass;
  let sash = cover(abs((f.y - 0.58) * cell.y) - 22.0, px) * glass;
  let streak = smoothstep(0.0, 0.8, fbm(uv, vec2i(40, 1), 4u, 12u) + 0.15);
  let cloud = fbm(uv, vec2i(9), 4u, 7u);
  let joint = cover(to_line(f.y * cell.y, 925.0) - 5.0, px) * (1.0 - in_slot);
  let flute = sin((shift - 0.5) * 60.0) * (1.0 - cover(w, px)) * in_slot;
  var s: Surf;
  s.tint = vec3f(0.95) * (1.0 + 0.1 * cloud) * (1.0 - 0.22 * streak) * (1.0 - 0.25 * joint);
  s.tint = mix(s.tint, vec3f(0.36, 0.37, 0.38) * (0.9 + 0.2 * r.w + 0.1 * flute), in_slot);
  s.tint = mix(s.tint, vec3f(0.5, 0.5, 0.5), frame);
  s.tint = mix(s.tint, pane_look(vec2f(g.x, (f.y - 0.31) / 0.54), r), glass);
  s.tint = mix(s.tint, vec3f(0.35), sash);
  s.height = max(glass - sash, 0.0);
  s.relief = 90.0 * (1.0 - in_slot) + 18.0 * frame - 50.0 * glass + 6.0 * flute;
  s.rough = mix(mix(0.85, 0.5, in_slot), 0.08, glass - sash);
  s.occ = 1.0 - 0.25 * in_slot;
  return s;
}

fn paint_lm_curtain(uv: vec2f, px: f32) -> Surf {
  let per = vec2i(8, 4);
  let q = uv * vec2f(per);
  let id = vec2i(floor(q));
  let f = fract(q);
  let cell = vec2f(1500.0, 4100.0);
  let r = rand4(id, 6u);
  let mull = cover(to_line(q.x * cell.x, cell.x) - 32.0, px);
  let bar = cover(to_line(q.y * cell.y, cell.y) - 28.0, px);
  let transom = cover(abs(f.y * cell.y - 900.0) - 20.0, px);
  let metal = max(max(mull, bar), transom);
  let sight = cover(900.0 - f.y * cell.y, px) * (1.0 - metal); // above the parapet one sees in
  var look = pane_look(vec2f(f.x, (f.y - 0.22) / 0.78), r) * vec3f(0.85, 1.0, 1.1);
  look = mix(vec3f(0.11, 0.13, 0.145) * (0.9 + 0.2 * r.z), look, sight);
  var s: Surf;
  s.tint = mix(look, vec3f(0.42, 0.44, 0.46), metal);
  s.height = sight;
  // Every pane lies a little uneven, so that the sky breaks up in them.
  let lean = (r.xy - 0.5) * vec2f(4.5, 9.0);
  s.relief = dot(lean, f - 0.5) * (1.0 - metal) + 26.0 * metal;
  s.rough = mix(0.07 + 0.05 * (1.0 - sight), 0.4, metal);
  s.occ = 1.0;
  return s;
}

fn paint_lm_brick(uv: vec2f, px: f32) -> Surf {
  let per = vec2i(4, 4);
  let q = uv * vec2f(per);
  let id = vec2i(floor(q));
  let f = fract(q);
  let cell = vec2f(2700.0, 3500.0);
  let r = rand4(id, 9u);
  let w = window(vec2f(f.x, f.y - 0.06), vec2f(0.44, 0.54), cell);
  let hole = cover(w, px);
  let glass = cover(w + 55.0, px);
  let cross_ = max(cover(abs((f.y - 0.56) * cell.y) - 24.0, px), cover(abs((f.x - 0.5) * cell.x) - 14.0, px)) * glass;
  // Lintel and sill.
  let y = (f.y - 0.56) * cell.y;
  let near_x = (abs(f.x - 0.5) - 0.27) * cell.x;
  let trim = cover(max(near_x, min(abs(y - 1050.0) - 110.0, abs(y + 1010.0) - 65.0)), px) * (1.0 - hole);
  // Bricks of 200 by 67 mm, too small to be told apart from afar: courses fade by themselves in the mips.
  let b = blocks(uv, vec2i(54, 208));
  let br = rand4(b.id, 14u);
  let joint = cover(b.edge * 67.0 - 5.0, px) * (1.0 - trim);
  let cloud = fbm(uv, vec2i(7), 5u, 15u);
  let streak = smoothstep(0.1, 0.8, fbm(uv, vec2i(30, 1), 4u, 18u) + 0.1);
  var s: Surf;
  s.tint = vec3f(0.85) * (0.82 + 0.3 * br.x) * (1.0 + 0.16 * cloud) * (1.0 - 0.25 * streak);
  s.tint = mix(s.tint, vec3f(0.75), joint * 0.45);
  s.tint = mix(s.tint, vec3f(1.0, 0.97, 0.9), trim);
  s.tint = mix(s.tint, vec3f(0.55), hole);
  s.tint = mix(s.tint, pane_look(vec2f(f.x, (f.y - 0.29) / 0.54), r), glass);
  s.tint = mix(s.tint, vec3f(0.6), cross_);
  s.height = max(glass - cross_, 0.0);
  s.relief = (1.0 - hole) * 120.0 + 25.0 * trim - 4.0 * joint * (1.0 - hole) + 20.0 * cross_;
  s.rough = mix(0.88, 0.09, glass - cross_);
  s.occ = 1.0 - 0.2 * hole;
  return s;
}

fn paint_lm_steel(uv: vec2f, px: f32) -> Surf {
  let mm = uv * 2000.0;
  let seam = min(to_line(mm.x, 1000.0), to_line(mm.y, 500.0));
  let r = max(13.0, px * 1.2);
  let a = vec2f(to_line(mm.y, 100.0), to_line(mm.x, 1000.0) - 45.0);
  let b = vec2f(to_line(mm.x, 100.0), to_line(mm.y, 500.0) - 45.0);
  let head = sqrt(clamp(1.0 - min(dot(a, a), dot(b, b)) / (r * r), 0.0, 1.0));
  let line = cover(seam - 3.0, px);
  let run = fbm(uv, vec2i(24, 3), 5u, 7u);
  let patch_ = fbm(uv, vec2i(6), 5u, 11u);
  let rust = smoothstep(0.42, 0.75, patch_ + 0.35 * run + 0.25 * line) * 0.8;
  var s: Surf;
  s.tint = vec3f(0.92) * (1.0 + 0.12 * patch_) * (1.0 - 0.2 * smoothstep(0.0, 0.7, run)) * (1.0 - 0.4 * line);
  s.tint = mix(s.tint, vec3f(0.42, 0.24, 0.14), rust);
  s.height = 0.5;
  s.relief = 9.0 * head - 3.0 * line + 0.7 * patch_;
  s.rough = 0.52 + 0.2 * rust + 0.1 * patch_;
  s.occ = 1.0 - 0.3 * line;
  return s;
}

fn paint_lm_copper(uv: vec2f, px: f32) -> Surf {
  let mm = uv * 5000.0;
  let sheet = to_line(mm.y + 30.0 * noise(uv, vec2i(5), 1u), 1250.0);
  let up = to_line(mm.x + 40.0 * noise(uv, vec2i(5), 2u), 1000.0);
  let seam = cover(min(sheet, up) - 6.0, px);
  let cloud = fbm(uv, vec2i(4), 6u, 3u);
  let run = fbm(uv, vec2i(30, 2), 5u, 8u);
  let dark = smoothstep(0.12, 0.8, run + 0.4 * cloud);
  var s: Surf;
  s.tint = vec3f(0.86, 0.95, 0.9) * (1.0 + 0.2 * cloud);
  s.tint = mix(s.tint, vec3f(0.42, 0.44, 0.36), dark * 0.55);
  s.tint *= 1.0 - 0.3 * seam;
  s.height = 0.5;
  s.relief = 5.0 * cloud - 3.0 * seam + 1.5 * run;
  s.rough = 0.72 + 0.12 * cloud;
  s.occ = 1.0 - 0.2 * seam;
  return s;
}

fn paint_lm_road(uv: vec2f, px: f32) -> Surf {
  let mm = uv * 14400.0;
  let lane = to_line(mm.x, 3600.0);
  let edge = min(mm.x, 14400.0 - mm.x);
  let dash = step(fract(uv.y * 1.0), 0.25);
  let inner = cover(lane - 60.0, px) * dash * step(1800.0, edge);
  let outer = cover(abs(edge - 160.0) - 60.0, px);
  let wear = fbm(uv, vec2i(12, 30), 4u, 2u);
  let mark = max(inner, outer) * (0.75 + 0.35 * wear);
  let grain = fbm(uv, vec2i(200), 2u, 5u);
  let cloud = fbm(uv, vec2i(6, 3), 5u, 9u);
  let wheel = exp(-pow((abs(to_line(mm.x - 1800.0, 3600.0)) - 850.0) / 330.0, 2.0));
  let joint = cover(to_line(mm.y, 7200.0) - 35.0, px);
  var s: Surf;
  s.tint = vec3f(0.17) * (1.0 + 0.3 * cloud + 0.4 * grain) * (1.0 - 0.18 * wheel);
  s.tint = mix(s.tint, vec3f(0.06), joint * 0.8);
  s.tint = mix(s.tint, vec3f(0.8), clamp(mark, 0.0, 1.0));
  s.height = 0.5;
  s.relief = 2.0 * grain - 8.0 * joint;
  s.rough = 0.85 - 0.12 * wheel;
  s.occ = 1.0;
  return s;
}

// A wall of dolomite, 400 m wide and 500 m high in one picture: beds one above the other, chimneys and cracks, dark water streaks, and
// yellow and rust where rock broke off below the middle and rain does not reach.
fn paint_lm_dolomite(uv: vec2f, px: f32) -> Surf {
  let sway = 0.006 * noise(uv, vec2i(4, 3), 3u) + 0.0015 * noise(uv, vec2i(23, 11), 4u);
  let y = uv.y + sway;
  // The nearest joint between two thick beds, which are of different heights.
  let p = y * 34.0;
  let row = i32(floor(p));
  var joint = 9.0;
  var bed = row;
  for (var k = -1; k <= 1; k++) {
    let id = wrap(vec2i(0, row + k), vec2i(1, 34));
    let edge = f32(row + k) + 0.8 * rand4(id, 5u).x;
    if (edge <= p) { bed = id.y; }
    joint = min(joint, abs(p - edge));
  }
  let r = rand4(vec2i(0, bed), 7u);
  let thin = noise(vec2f(uv.x, y), vec2i(5, 170), 9u);
  let lean = uv.x + 0.007 * noise(uv, vec2i(9, 7), 11u) + 0.002 * noise(uv, vec2i(40, 30), 12u);
  // Chimneys run up and down, sway, and end somewhere.
  let c = (lean + 0.012 * noise(uv, vec2i(6, 5), 13u)) * 26.0;
  var deep = 0.0;
  for (var k = -1; k <= 1; k++) {
    let q = rand4(wrap(vec2i(i32(floor(c)) + k, 0), vec2i(26, 1)), 17u);
    let there = smoothstep(-0.15, 0.2, noise(vec2f(q.y, uv.y), vec2i(9, 4), 19u));
    deep = max(deep, there * (1.0 - smoothstep(0.02, 0.05 + 0.13 * q.z, abs(c - floor(c) - f32(k) - q.x))));
  }
  let fine = 1.0 - smoothstep(0.0, 0.12, abs(noise(vec2f(lean, uv.y), vec2i(64, 9), 14u)));
  let gate = smoothstep(-0.1, 0.35, noise(uv, vec2i(8, 9), 15u));
  let crack = max(deep * 0.85, fine * gate * 0.32);
  let ledge = (1.0 - smoothstep(0.03, 0.2, joint)) * smoothstep(-0.35, 0.25, noise(uv, vec2i(13, 34), 16u));
  let lumps = fbm(uv, vec2i(26, 34), 6u, 21u);
  let grain = fbm(uv, vec2i(150, 180), 3u, 27u);
  let cloud = fbm(uv, vec2i(3, 4), 5u, 31u);
  let run = fbm(vec2f(lean, uv.y), vec2i(58, 3), 4u, 41u);
  let wet = smoothstep(0.08, 0.5, run + 0.35 * noise(uv, vec2i(7, 5), 43u));
  let fallen = fbm(vec2f(uv.x, y), vec2i(5, 5), 4u, 51u) + 0.2 * cos(TAU * (uv.y - 0.36)) + 0.08 * (r.x - 0.5);
  let yellow = smoothstep(0.1, 0.3, fallen);
  let rust = smoothstep(0.12, 0.45, fbm(vec2f(lean, y), vec2i(19, 9), 5u, 57u)) * yellow;
  var s: Surf;
  s.tint = vec3f(0.8, 0.79, 0.765) * (0.9 + 0.18 * r.y) * (1.0 + 0.28 * cloud + 0.22 * lumps + 0.2 * grain + 0.1 * thin);
  s.tint = mix(s.tint, s.tint * vec3f(1.2, 0.97, 0.66), yellow * 0.8);
  s.tint = mix(s.tint, s.tint * vec3f(1.0, 0.68, 0.42), rust * 0.75);
  s.tint *= 1.0 - 0.5 * wet * (1.0 - 0.6 * yellow);
  s.tint = mix(s.tint, vec3f(0.92, 0.9, 0.85), 0.35 * ledge);
  s.tint *= 1.0 - 0.6 * crack;
  s.tint *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.05, joint));
  s.height = 0.5;
  s.relief = 1500.0 * lumps + 420.0 * grain + 260.0 * thin + 700.0 * smoothstep(0.0, 0.3, joint) + 500.0 * r.z - 1700.0 * crack;
  s.rough = 0.93;
  s.occ = 1.0 - 0.55 * crack - 0.2 * (1.0 - smoothstep(0.0, 0.1, joint));
  return s;
}
