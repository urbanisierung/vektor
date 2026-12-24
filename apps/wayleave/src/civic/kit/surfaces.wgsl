// Surface layers of the buildings with names, see stuffs.ts; surface.wgsl of the shell is prepended. v points up.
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

// A pane with what is seen of the room: a blind drawn to some height, a paler ceiling.
fn pane_look(f: vec2f, r: vec4f) -> vec3f {
  let blind = step(1.0 - r.x * r.x * 0.9, f.y) * step(0.4, r.y);
  let deep = mix(vec3f(0.03, 0.04, 0.05), vec3f(0.075, 0.08, 0.085), f.y);
  return mix(deep, vec3f(0.3, 0.29, 0.26) * (0.6 + 0.4 * r.z), blind * 0.75);
}

// Signed distance to a rectangle around `mid` in a cell, all in millimetres: below 0 inside.
fn rect(p: vec2f, mid: vec2f, half_size: vec2f) -> f32 {
  let d = abs(p - mid) - half_size;
  return max(d.x, d.y);
}

// Rain has run down here.
fn streaks(uv: vec2f, across: i32, seed: u32) -> f32 {
  return smoothstep(0.05, 0.75, fbm(uv, vec2i(across, 1), 4u, seed) + 0.1);
}

fn brick_tint(uv: vec2f, per: vec2i, course: f32, px: f32) -> vec4f {
  let b = blocks(uv, per);
  let r = rand4(b.id, 14u);
  let joint = cover(b.edge * course - 5.0, px);
  // A few burnt ones among them.
  let burnt = step(0.93, r.y) * 0.4;
  let tint = vec3f(0.85) * (0.78 + 0.36 * r.x) * (1.0 - burnt) * mix(vec3f(1.0), vec3f(1.05, 0.93, 0.85), r.z);
  return vec4f(mix(tint, vec3f(0.72), joint * 0.55), joint);
}

fn paint_cv_brick_front(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let id = vec2i(floor(q));
  let p = fract(q) * vec2f(2800.0, 3900.0);
  let r = rand4(id, 9u);
  let mid = vec2f(1400.0, 2050.0);
  let hole = cover(rect(p, mid, vec2f(640.0, 1180.0)), px);
  let glass = cover(rect(p, mid, vec2f(570.0, 1110.0)), px);
  let bars = max(cover(abs(p.y - 2250.0) - 32.0, px), cover(abs(p.x - 1400.0) - 18.0, px)) * glass;
  // Lintel with a keystone, sill, and a course of stone at every floor.
  let lintel = cover(rect(p, vec2f(1400.0, 3370.0), vec2f(830.0, 130.0)), px);
  let key = cover(rect(p, vec2f(1400.0, 3400.0), vec2f(130.0, 200.0)), px);
  let sill = cover(rect(p, vec2f(1400.0, 800.0), vec2f(800.0, 70.0)), px);
  let course = cover(to_line(p.y, 3900.0) - 90.0, px);
  let trim = max(max(lintel, key), max(sill, course)) * (1.0 - hole);
  let wall = brick_tint(uv, vec2i(48, 208), 75.0, px);
  let cloud = fbm(uv, vec2i(7), 5u, 15u);
  let run = streaks(uv, 36, 18u);
  var s: Surf;
  s.tint = wall.rgb * (1.0 + 0.14 * cloud) * (1.0 - 0.28 * run);
  // The tint of stone over red brick: more than white is not to be had, so that it is warm and pale.
  s.tint = mix(s.tint, vec3f(1.0, 1.0, 1.0) * (1.0 - 0.2 * run), trim);
  s.tint = mix(s.tint, vec3f(1.0), hole);
  s.tint = mix(s.tint, pane_look(vec2f(p.x / 2800.0, (p.y - 900.0) / 2300.0), r), glass);
  s.tint = mix(s.tint, vec3f(1.0), bars);
  s.height = max(glass - bars, 0.0);
  s.relief = (1.0 - hole) * 130.0 + 40.0 * trim - 5.0 * wall.a * (1.0 - trim) * (1.0 - hole) + 24.0 * bars;
  s.rough = mix(0.88, 0.09, s.height);
  s.occ = 1.0 - 0.25 * hole;
  return s;
}

fn paint_cv_plaster_front(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let id = vec2i(floor(q));
  let p = fract(q) * vec2f(2900.0, 3700.0);
  let r = rand4(id, 5u);
  let mid = vec2f(1450.0, 1950.0);
  let hole = cover(rect(p, mid, vec2f(590.0, 1050.0)), px);
  let glass = cover(rect(p, mid, vec2f(520.0, 980.0)), px);
  let bars = max(cover(abs(p.y - 2350.0) - 34.0, px), cover(abs(p.x - 1450.0) - 26.0, px)) * glass;
  let frame = cover(rect(p, mid, vec2f(790.0, 1240.0)), px) * (1.0 - hole);
  let hood = cover(rect(p, vec2f(1450.0, 3270.0), vec2f(900.0, 80.0)), px);
  let sill = cover(rect(p, vec2f(1450.0, 720.0), vec2f(870.0, 70.0)), px);
  let band = cover(to_line(p.y, 3700.0) - 110.0, px);
  let trim = max(max(frame, hood), max(sill, band)) * (1.0 - hole);
  let cloud = fbm(uv, vec2i(6), 5u, 25u);
  let grain = fbm(uv, vec2i(150), 2u, 26u);
  let run = streaks(uv, 30, 28u);
  var s: Surf;
  s.tint = vec3f(0.82) * (1.0 + 0.1 * cloud + 0.05 * grain) * (1.0 - 0.22 * run);
  s.tint = mix(s.tint, vec3f(1.0) * (1.0 - 0.15 * run), trim);
  s.tint = mix(s.tint, vec3f(0.85), hole);
  s.tint = mix(s.tint, pane_look(vec2f(p.x / 2900.0, (p.y - 900.0) / 2100.0), r), glass);
  s.tint = mix(s.tint, vec3f(0.95), bars);
  s.height = max(glass - bars, 0.0);
  s.relief = (1.0 - hole) * 110.0 + 45.0 * trim + 30.0 * hood + 1.5 * grain + 22.0 * bars;
  s.rough = mix(0.86, 0.08, s.height);
  s.occ = 1.0 - 0.2 * hole;
  return s;
}

fn paint_cv_slab_front(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let id = vec2i(floor(q));
  let p = fract(q) * vec2f(3200.0, 3400.0);
  let r = rand4(id, 7u);
  // A band of windows from post to post, a coloured board under every third.
  let hole = cover(rect(p, vec2f(1600.0, 2050.0), vec2f(1480.0, 830.0)), px);
  let glass = cover(rect(p, vec2f(1600.0, 2050.0), vec2f(1420.0, 770.0)), px);
  let bars = max(cover(abs(abs(p.x - 1600.0) - 480.0) - 35.0, px),
    cover(abs(p.y - 2420.0) - 30.0, px) * step(1080.0, p.x) * step(p.x, 2120.0)) * glass;
  let joint = cover(min(to_line(p.x, 3200.0), to_line(p.y, 3400.0)) - 12.0, px);
  let cloud = fbm(uv, vec2i(5), 5u, 35u);
  let grain = fbm(uv, vec2i(120), 3u, 36u);
  let run = streaks(uv, 40, 38u);
  // Rain runs down from the corners of the windows.
  let under = smoothstep(1250.0, 200.0, p.y) * exp(-pow(to_line(p.x - 120.0, 3200.0) / 90.0, 2.0)) * step(p.y, 1250.0);
  var s: Surf;
  s.tint = vec3f(0.9) * (0.93 + 0.12 * r.w) * (1.0 + 0.14 * cloud + 0.1 * grain) * (1.0 - 0.25 * run) * (1.0 - 0.3 * under);
  s.tint *= 1.0 - 0.5 * joint;
  s.tint = mix(s.tint, vec3f(0.75), hole);
  s.tint = mix(s.tint, pane_look(vec2f(p.x / 3200.0, (p.y - 1280.0) / 1540.0), r), glass);
  s.tint = mix(s.tint, vec3f(0.8), bars);
  s.height = max(glass - bars, 0.0);
  s.relief = (1.0 - hole) * 90.0 - 14.0 * joint + 2.5 * grain + 20.0 * bars;
  s.rough = mix(0.9, 0.08, s.height);
  s.occ = 1.0 - 0.3 * joint;
  return s;
}

fn paint_cv_glass_front(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let id = vec2i(floor(q));
  let p = fract(q) * vec2f(1800.0, 4100.0);
  let r = rand4(id, 6u);
  let post = cover(to_line(p.x, 1800.0) - 75.0, px);
  let floor_ = cover(rect(p, vec2f(900.0, 60.0), vec2f(1000.0, 260.0)), px);
  let bar = cover(abs(p.y - 1150.0) - 26.0, px);
  let solid = max(max(post, floor_), bar);
  let grain = fbm(uv * vec2f(1.0, 1.0), vec2i(260, 6), 3u, 45u);
  let lean = (r.xy - 0.5) * vec2f(3.0, 7.0);
  let look = pane_look(vec2f(p.x / 1800.0, p.y / 4100.0), r) * vec3f(0.85, 1.0, 1.05);
  let wood = vec3f(0.52, 0.33, 0.18) * (1.0 + 0.35 * grain);
  let plate = vec3f(0.16, 0.18, 0.19);
  var s: Surf;
  s.tint = mix(look, plate, max(floor_, bar));
  s.tint = mix(s.tint, wood, post);
  s.height = 1.0 - solid;
  s.relief = dot(lean, p / vec2f(1800.0, 4100.0) - 0.5) * (1.0 - solid) + 60.0 * post + 25.0 * max(floor_, bar);
  s.rough = mix(0.07, 0.65, solid);
  s.occ = 1.0;
  return s;
}

fn paint_cv_brick(uv: vec2f, px: f32) -> Surf {
  // 2 m: 8 stretchers of 250 by 27 courses would not tile with halves; 28 of 71 mm do.
  let wall = brick_tint(uv, vec2i(8, 28), 71.0, px);
  let cloud = fbm(uv, vec2i(3), 5u, 15u);
  let grain = fbm(uv, vec2i(90), 2u, 16u);
  var s: Surf;
  s.tint = wall.rgb * (1.0 + 0.14 * cloud + 0.12 * grain);
  s.height = 0.5;
  s.relief = -7.0 * wall.a + 1.5 * grain;
  s.rough = 0.88;
  s.occ = 1.0 - 0.3 * wall.a;
  return s;
}

fn paint_cv_stone(uv: vec2f, px: f32) -> Surf {
  let b = blocks(uv, vec2i(4, 8));
  let r = rand4(b.id, 4u);
  let joint = cover(b.edge * 500.0 - 6.0, px);
  let cloud = fbm(uv, vec2i(5), 5u, 9u);
  let pores = fbm(uv, vec2i(110), 2u, 31u);
  let run = streaks(uv, 26, 21u);
  var s: Surf;
  s.tint = vec3f(0.92) * (0.9 + 0.16 * r.x) * (1.0 + 0.12 * cloud + 0.07 * pores);
  s.tint *= mix(vec3f(1.0), vec3f(1.04, 0.98, 0.9), r.y);
  s.tint *= mix(vec3f(1.0), vec3f(0.76, 0.73, 0.68), run * 0.45);
  s.tint *= 1.0 - 0.5 * joint;
  s.height = 0.5;
  s.relief = -6.0 * joint + 0.9 * pores + 0.8 * r.z;
  s.rough = 0.84 - 0.1 * r.z;
  s.occ = 1.0 - 0.35 * joint;
  return s;
}

// Cast in forms: panels of 2.5 m by 1.25 m, each a little different, holes of the ties, a line of rust below some.
fn paint_cv_concrete(uv: vec2f, px: f32) -> Surf {
  let q = uv * vec2f(2.0, 4.0);
  let id = vec2i(floor(q));
  let p = fract(q) * vec2f(2500.0, 1250.0);
  let r = rand4(id, 56u);
  let seam = cover(min(to_line(p.x, 2500.0), to_line(p.y, 1250.0)) - 7.0, px);
  let tie = vec2f(to_line(p.x - 420.0, 1660.0), to_line(p.y - 310.0, 630.0));
  let hole = cover(length(tie) - 22.0, px);
  let boards = 0.5 + 0.5 * sin(p.y / 1250.0 * 6.2832 * 6.0);
  let cloud = fbm(uv, vec2i(3), 6u, 51u);
  let grain = fbm(uv, vec2i(130), 2u, 52u);
  let run = streaks(uv, 18, 53u);
  let drip = exp(-pow(tie.x / 26.0, 2.0)) * step(0.7, r.y) * smoothstep(1100.0, 200.0, p.y);
  var s: Surf;
  s.tint = vec3f(0.92) * (0.86 + 0.14 * r.x) * (1.0 + 0.2 * cloud + 0.08 * grain) * (1.0 - 0.32 * run);
  s.tint *= (1.0 - 0.45 * seam) * (1.0 - 0.6 * hole) * (1.0 - 0.05 * boards);
  s.tint = mix(s.tint, s.tint * vec3f(0.85, 0.62, 0.45), drip * 0.6);
  s.height = 0.5 + 0.3 * cloud;
  s.relief = 1.2 * grain - 7.0 * seam - 16.0 * hole + 1.5 * boards;
  s.rough = 0.8 + 0.12 * cloud;
  s.occ = 1.0 - 0.35 * max(seam, hole);
  return s;
}

fn paint_cv_plain(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(3), 6u, 51u);
  let grain = fbm(uv, vec2i(130), 2u, 52u);
  let run = streaks(uv, 18, 53u);
  // Where paint or plaster has come off and dirt has gone in.
  let worn = smoothstep(0.42, 0.62, fbm(uv, vec2i(11), 5u, 55u) + 0.25 * cloud);
  var s: Surf;
  s.tint = vec3f(0.9) * (1.0 + 0.2 * cloud + 0.08 * grain) * (1.0 - 0.2 * run) * (1.0 - 0.24 * worn);
  s.height = 0.5 + 0.3 * cloud;
  s.relief = 1.2 * grain - 1.5 * worn;
  s.rough = 0.8 + 0.12 * cloud;
  s.occ = 1.0;
  return s;
}

fn paint_cv_sheet(uv: vec2f, px: f32) -> Surf {
  // Eight ribs to a repeat, a lap at its end.
  let x = fract(uv.x * 8.0);
  let rib = smoothstep(0.12, 0.2, x) * (1.0 - smoothstep(0.42, 0.5, x));
  let lap = 1.0 - smoothstep(0.0, 0.006, abs(uv.y - 0.5));
  let cloud = fbm(uv, vec2i(4), 5u, 61u);
  let run = streaks(uv, 32, 62u);
  let bolt = smoothstep(0.02, 0.012, length((fract(uv * vec2f(8.0, 4.0)) - vec2f(0.31, 0.12)) * vec2f(0.25, 0.5)));
  var s: Surf;
  s.tint = vec3f(0.9) * (1.0 + 0.1 * cloud) * (0.86 + 0.14 * rib) * (1.0 - 0.18 * run) * (1.0 - 0.35 * lap);
  s.tint *= 1.0 - 0.4 * bolt;
  s.height = 0.5;
  s.relief = 34.0 * rib - 3.0 * lap;
  s.rough = 0.48 + 0.15 * cloud + 0.12 * run;
  s.occ = 1.0 - 0.18 * (1.0 - rib);
  return s;
}

fn paint_cv_tiles(uv: vec2f, px: f32) -> Surf {
  let per = vec2i(10, 8);
  let q = uv * vec2f(per);
  let row = i32(floor(q.y));
  let x = q.x + 0.5 * f32(row & 1);
  let f = vec2f(fract(x), fract(q.y));
  let r = rand4(vec2i(i32(floor(x)) % per.x, row), 71u);
  let round = 1.0 - pow(abs(f.x * 2.0 - 1.0), 2.5);
  let gap = 1.0 - smoothstep(0.0, 0.07, min(f.x, 1.0 - f.x));
  let moss = smoothstep(0.25, 0.8, fbm(uv, vec2i(6), 5u, 72u) + 0.3 * (1.0 - f.y));
  var s: Surf;
  s.tint = vec3f(0.86) * (0.72 + 0.42 * r.x) * mix(vec3f(1.0), vec3f(1.05, 0.88, 0.75), r.y * 0.7);
  s.tint *= 1.0 - 0.55 * gap;
  s.tint *= 0.72 + 0.28 * smoothstep(0.0, 0.18, 1.0 - f.y);
  s.tint = mix(s.tint, vec3f(0.42, 0.55, 0.3) * 0.6, moss * 0.35);
  s.height = 0.5;
  // Each lies over the one below it.
  s.relief = 14.0 * round + 34.0 * (1.0 - f.y);
  s.rough = 0.78 + 0.1 * r.z;
  s.occ = 1.0 - 0.4 * gap;
  return s;
}

fn paint_cv_gravel(uv: vec2f, px: f32) -> Surf {
  let a = worley(uv, vec2i(48), 81u);
  let b = worley(uv, vec2i(110), 82u);
  let stone = smoothstep(0.62, 0.1, a.f1);
  let cloud = fbm(uv, vec2i(4), 5u, 83u);
  var s: Surf;
  s.tint = vec3f(0.85) * (0.55 + 0.45 * mix(b.rand.x, a.rand.x, 0.6)) * (0.65 + 0.4 * stone) * (1.0 + 0.3 * cloud);
  s.height = 0.4 + 0.3 * stone;
  s.relief = 13.0 * stone + 4.0 * smoothstep(0.6, 0.1, b.f1);
  s.rough = 0.92;
  s.occ = 0.7 + 0.3 * stone;
  return s;
}

fn paint_cv_wood(uv: vec2f, px: f32) -> Surf {
  // Sixteen boards, upright.
  let x = uv.x * 16.0;
  let id = i32(floor(x));
  let r = rand4(vec2i(id, 0), 91u);
  let gap = cover(to_line(x * 150.0, 150.0) - 5.0, px);
  let end = cover(abs(fract(uv.y + r.x) - 0.5) * 2400.0 - 3.0, px);
  let grain = fbm(uv + vec2f(0.0, r.y), vec2i(180, 5), 4u, 92u);
  let knot = worley(uv, vec2i(16, 5), 93u);
  let eye = smoothstep(0.12, 0.03, knot.f1) * step(0.7, knot.rand.y);
  let grey = smoothstep(0.0, 0.7, fbm(uv, vec2i(6, 2), 4u, 94u) + 0.2);
  var s: Surf;
  s.tint = vec3f(0.88) * (0.78 + 0.34 * r.z) * (1.0 + 0.35 * grain) * (1.0 - 0.45 * eye);
  s.tint = mix(s.tint, vec3f(dot(s.tint, vec3f(0.33))) * vec3f(0.95, 1.1, 1.35), grey * 0.35);
  s.tint *= 1.0 - 0.75 * max(gap, end);
  s.height = 0.5;
  s.relief = -9.0 * max(gap, end) + 1.6 * grain;
  s.rough = 0.8;
  s.occ = 1.0 - 0.45 * gap;
  return s;
}
