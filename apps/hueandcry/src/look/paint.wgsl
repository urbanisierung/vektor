// What Palmouth is made of, seen mostly from above. surface.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}
/** 1 inside of a box around `at`, soft over `soft`. */
fn boxed(q: vec2f, at: vec2f, half: vec2f, soft: f32) -> f32 {
  let d = max(abs(q.x - at.x) - half.x, abs(q.y - at.y) - half.y);
  return 1.0 - smoothstep(-soft, soft, d);
}
fn hash1(cell: vec2f, per: vec2i, seed: u32) -> f32 {
  return rand4(wrap(vec2i(floor(cell)), per), seed).x;
}

/** Tarmac: patched, with seams and stains. */
fn paint_asphalt(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv + 0.03 * warp2(uv, 4, 1u), vec2i(3), 5u, 2u);
  let grain = noise(uv, vec2i(220), 3u);
  let patchy = smoothstep(0.1, 0.16, fbm(uv, vec2i(5), 2u, 4u));
  let seam = smoothstep(0.03, 0.0, abs(fbm(uv + 0.01 * warp2(uv, 6, 9u), vec2i(4), 4u, 5u))) * smoothstep(0.0, 0.3, fbm(uv, vec2i(3), 2u, 6u) + 0.1);
  let tint = 0.86 + 0.18 * big + 0.12 * grain - 0.12 * patchy - 0.25 * seam;
  return Surf(vec3f(tint), 0.42 + 0.7 * big, 2.2 * grain + 4.0 * big, 0.86 - 0.1 * patchy, 1.0);
}
/** Setts in bent rows. */
fn paint_setts(uv: vec2f, px: f32) -> Surf {
  let q = vec2f(uv.x * 14.0, uv.y * 18.0 + 0.6 * sin(uv.x * TAU * 2.0));
  let row = floor(q.y);
  let p = vec2f(q.x + 0.5 * (row - 2.0 * floor(row / 2.0)), q.y);
  let f = abs(fract(p) - 0.5);
  let d = 0.5 - max(f.x, f.y);
  let stone = smoothstep(0.02, 0.14, d);
  let h = hash1(p, vec2i(14, 18), 11u);
  let big = fbm(uv, vec2i(3), 4u, 12u);
  return Surf(vec3f(mix(0.45, 0.78 + 0.3 * h + 0.16 * big, stone)), 0.3 + 0.5 * stone + 0.3 * big, 14.0 * stone, 0.82, mix(0.6, 1.0, stone));
}
/** Paving stones, large ones. */
fn paint_slabs(uv: vec2f, px: f32) -> Surf {
  let q = vec2f(uv.x * 4.0, uv.y * 6.0);
  let row = floor(q.y);
  let p = vec2f(q.x + 0.5 * (row - 2.0 * floor(row / 2.0)), q.y);
  let f = abs(fract(p) - 0.5);
  let d = 0.5 - max(f.x, f.y);
  let stone = smoothstep(0.012, 0.03, d);
  let h = hash1(p, vec2i(4, 6), 21u);
  let big = fbm(uv, vec2i(4), 5u, 22u);
  return Surf(vec3f(mix(0.6, 0.84 + 0.14 * h + 0.2 * big, stone)), 0.4 + 0.3 * h + 0.3 * big, 5.0 * stone + 1.5 * big, 0.85, mix(0.75, 1.0, stone));
}
fn paint_plaster(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.04 * warp2(uv, 3, 30u), vec2i(4), 6u, 31u);
  let fine = noise(uv, vec2i(160), 32u);
  return Surf(vec3f(0.9 + 0.2 * cloud), 0.5, 2.0 * cloud + 0.5 * fine, 0.88, 1.0);
}
fn bricks(uv: vec2f, n: vec2f, seed: u32) -> vec3f {
  let q = uv * n;
  let row = floor(q.y);
  let p = vec2f(q.x + 0.5 * (row - 2.0 * floor(row / 2.0)), q.y);
  let f = abs(fract(p) - 0.5);
  let d = min((0.5 - f.x) * n.y / n.x, 0.5 - f.y);
  return vec3f(smoothstep(0.03, 0.1, d), hash1(p, vec2i(n), seed), 0.0);
}
fn paint_brick(uv: vec2f, px: f32) -> Surf {
  let b = bricks(uv, vec2f(10.0, 32.0), 41u);
  let big = fbm(uv, vec2i(3), 4u, 42u);
  return Surf(mix(vec3f(0.62, 0.6, 0.58), vec3f(0.78 + 0.32 * b.y + 0.2 * big), b.x), 0.5, 6.0 * b.x, 0.88, mix(0.7, 1.0, b.x));
}
/** Pantiles: rows that overlap, waves across. v runs up the roof. */
fn paint_tiles(uv: vec2f, px: f32) -> Surf {
  let q = vec2f(uv.x * 10.0, uv.y * 8.0);
  let h = hash1(q, vec2i(10, 8), 51u);
  let f = fract(q);
  let wave = sin(f.x * TAU) * 0.5 + 0.5;
  let step = 1.0 - f.y;
  let big = fbm(uv, vec2i(3), 4u, 52u);
  let gap = smoothstep(0.0, 0.12, f.y);
  let tint = (0.66 + 0.42 * h + 0.24 * big) * mix(0.5, 1.0, gap) * (0.8 + 0.2 * wave);
  return Surf(vec3f(tint, tint * (0.94 + 0.08 * h), tint * (0.92 + 0.1 * h)), 0.4, 26.0 * step + 22.0 * wave, 0.8, 0.7 + 0.3 * wave * gap);
}
/** Roofing felt in sheets, with ponds. */
fn paint_tar(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv + 0.05 * warp2(uv, 3, 60u), vec2i(3), 5u, 61u);
  let seam = smoothstep(0.012, 0.0, abs(fract(uv.x * 6.0) - 0.5) / 6.0 - 0.0);
  let pond = smoothstep(0.12, 0.2, big);
  let grain = noise(uv, vec2i(200), 62u);
  return Surf(vec3f(0.84 + 0.26 * big + 0.1 * grain - 0.22 * seam - 0.12 * pond), 0.5 - 0.6 * big, 3.0 * seam + grain, 0.9 - 0.2 * pond, 1.0);
}
/** Corrugated or standing seam metal. */
fn paint_sheet(uv: vec2f, px: f32) -> Surf {
  let w = sin(uv.x * TAU * 18.0) * 0.5 + 0.5;
  let rust = smoothstep(0.05, 0.4, fbm(uv + 0.04 * warp2(uv, 4, 70u), vec2i(4, 7), 5u, 71u));
  let lap = smoothstep(0.02, 0.0, abs(fract(uv.y * 2.0) - 0.5) - 0.0);
  return Surf(mix(vec3f(0.78 + 0.22 * w), vec3f(0.78, 0.5, 0.32), 0.45 * rust) * (1.0 - 0.3 * lap), 0.4, 16.0 * w, 0.55 + 0.3 * rust, 0.75 + 0.25 * w);
}
fn paint_wood(uv: vec2f, px: f32) -> Surf {
  let q = vec2f(uv.x * 12.0, uv.y);
  let board = hash1(vec2f(q.x, 0.0), vec2i(12, 1), 80u);
  let f = abs(fract(q.x) - 0.5);
  let gap = smoothstep(0.5, 0.44, f);
  let grain = noise(uv + vec2f(0.0, board), vec2i(110, 5), 81u) + 0.5 * noise(uv, vec2i(200, 9), 82u);
  return Surf(vec3f((0.72 + 0.3 * board + 0.14 * grain) * mix(0.4, 1.0, gap)), 0.4, 8.0 * gap + 1.5 * grain, 0.8, mix(0.6, 1.0, gap));
}
fn paint_leaf(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv + 0.02 * warp2(uv, 6, 90u), vec2i(11), 91u);
  let fine = worley(uv, vec2i(26), 92u);
  let big = fbm(uv, vec2i(3), 4u, 93u);
  let l = smoothstep(0.9, 0.1, c.f1) * 0.6 + smoothstep(0.9, 0.1, fine.f1) * 0.5;
  return Surf(vec3f(0.62 + 0.5 * l + 0.2 * big, 0.64 + 0.5 * l + 0.2 * big, 0.5 + 0.4 * l), 0.5, 110.0 * l, 0.8, 0.5 + 0.5 * l);
}
/** Lacquer of a car: smooth, a little dust. */
fn paint_lacquer(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(4), 4u, 100u);
  return Surf(vec3f(0.96 + 0.07 * cloud), 0.5, 0.0, 0.3 + 0.12 * cloud, 1.0);
}
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let fold = fbm(uv, vec2i(5), 4u, 110u);
  return Surf(vec3f(0.92 + 0.16 * fold), 0.5, 12.0 * fold, 0.95, 1.0);
}
fn paint_grass(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv + 0.03 * warp2(uv, 4, 120u), vec2i(4), 6u, 121u);
  let tuft = noise(uv, vec2i(90), 122u) + 0.6 * noise(uv, vec2i(190), 123u);
  let dry = smoothstep(0.1, 0.4, fbm(uv, vec2i(6), 4u, 124u));
  return Surf(mix(vec3f(0.84, 0.92, 0.7), vec3f(1.25, 1.06, 0.72), 0.5 * dry) * (0.92 + 0.26 * big + 0.16 * tuft), 0.5, 14.0 * tuft + 10.0 * big, 0.95, 0.85);
}
fn paint_earth(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv + 0.05 * warp2(uv, 4, 130u), vec2i(4), 6u, 131u);
  let pit = noise(uv, vec2i(130), 132u);
  let weed = smoothstep(0.2, 0.35, fbm(uv, vec2i(8), 4u, 133u));
  return Surf(mix(vec3f(0.88 + 0.28 * big + 0.12 * pit), vec3f(0.55, 0.68, 0.36), 0.6 * weed), 0.45 + 0.7 * big, 5.0 * pit + 6.0 * big, 0.92, 1.0);
}

// Fronts: four windows by four floors. v runs up. The height says what is a pane.
fn front(q: vec2f, half: vec2f, at: vec2f, bars: vec2f, wall: vec3f, frame: vec3f, sill: f32, seed: u32) -> Surf {
  let cell = floor(q);
  let f = fract(q);
  let r = rand4(wrap(vec2i(cell), vec2i(4)), seed);
  let hole = boxed(f, at, half, 0.006);
  let glass = boxed(f, at, half - vec2f(0.05, 0.035), 0.006);
  let g = (f - at) / half;
  var bar = 0.0;
  if (bars.x > 0.0) { bar = max(bar, smoothstep(0.045, 0.03, abs(fract(g.x * bars.x * 0.5 + 0.5 * bars.x) - 0.0) * 2.0 * half.x / bars.x)); }
  if (bars.y > 0.0) { bar = max(bar, smoothstep(0.03, 0.018, abs(g.y - 0.25) * half.y)); }
  let pane = glass * (1.0 - bar);
  let ledge = boxed(f, vec2f(at.x, at.y - half.y - 0.03), vec2f(half.x + 0.05, 0.025), 0.006) * sill;
  let curtain = step(0.55, r.y) * boxed(f, at + vec2f((r.z - 0.5) * half.x, 0.0), vec2f(half.x * 0.3, half.y), 0.01);
  let dark = mix(vec3f(0.075, 0.095, 0.115), vec3f(0.42, 0.38, 0.32), 0.5 * curtain);
  let tint = mix(mix(mix(wall, frame, hole), dark, pane), frame, ledge);
  return Surf(tint, pane, 60.0 * (1.0 - hole) + 45.0 * ledge + 14.0 * hole * (1.0 - pane), mix(0.88, 0.12, pane), mix(1.0, 0.8, hole));
}
fn paint_town(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let cloud = fbm(uv, vec2i(4), 5u, 140u);
  let course = smoothstep(0.03, 0.015, abs(fract(q.y) - 0.03));
  let shutter = boxed(vec2f(abs(fract(q.x) - 0.5), fract(q.y)), vec2f(0.33, 0.52), vec2f(0.07, 0.27), 0.006);
  let wall = mix(vec3f(0.74 + 0.14 * cloud + 0.1 * course), vec3f(0.3, 0.42, 0.38), shutter);
  return front(q, vec2f(0.24, 0.27), vec2f(0.5, 0.52), vec2f(2.0, 1.0), wall, vec3f(0.96), 1.0, 141u);
}
fn paint_gable(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let b = bricks(uv * 4.0 , vec2f(12.0, 40.0), 150u);
  let big = fbm(uv, vec2i(4), 4u, 151u);
  let wall = mix(vec3f(0.55), vec3f(0.66 + 0.22 * b.y + 0.16 * big), b.x);
  return front(q, vec2f(0.29, 0.31), vec2f(0.5, 0.5), vec2f(3.0, 1.0), wall, vec3f(0.98), 1.0, 152u);
}
fn paint_office(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let cloud = fbm(uv, vec2i(4), 4u, 160u);
  let fin = smoothstep(0.05, 0.03, abs(fract(q.x) - 0.5) - 0.42);
  return front(q, vec2f(0.43, 0.3), vec2f(0.5, 0.55), vec2f(2.0, 0.0), vec3f(0.7 + 0.12 * cloud) * mix(1.15, 1.0, fin), vec3f(0.62, 0.66, 0.66), 0.0, 161u);
}
fn paint_deco(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let cloud = fbm(uv, vec2i(4), 4u, 170u);
  let rib = boxed(vec2f(abs(fract(q.x) - 0.5), 0.5), vec2f(0.44, 0.5), vec2f(0.045, 1.0), 0.01);
  let zig = smoothstep(0.03, 0.01, abs(fract(q.y) - 0.09 - 0.05 * abs(fract(q.x * 3.0) - 0.5) * 2.0) - 0.012);
  let wall = mix(vec3f(0.72 + 0.12 * cloud), vec3f(0.98, 0.95, 0.86), max(rib, 0.8 * zig));
  return front(q, vec2f(0.27, 0.34), vec2f(0.5, 0.56), vec2f(2.0, 1.0), wall, vec3f(0.34, 0.36, 0.34), 0.0, 171u);
}
/** Storehouses: brick, small panes, loading doors. */
fn paint_ware(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let b = bricks(uv * 4.0, vec2f(12.0, 48.0), 180u);
  let big = fbm(uv, vec2i(4), 4u, 181u);
  let band = smoothstep(0.05, 0.03, abs(fract(q.y) - 0.06));
  let wall = mix(mix(vec3f(0.5), vec3f(0.62 + 0.22 * b.y + 0.2 * big), b.x), vec3f(0.9, 0.86, 0.76), 0.7 * band);
  let door = step(1.0, q.x) * step(q.x, 2.0);
  var s = front(q, vec2f(0.24, 0.26), vec2f(0.5, 0.54), vec2f(4.0, 1.0), wall, vec3f(0.5, 0.56, 0.5), 1.0, 182u);
  let leaf = boxed(fract(q), vec2f(0.5, 0.46), vec2f(0.3, 0.38), 0.008) * door;
  let plank = 0.7 + 0.3 * step(0.12, fract(q.x * 8.0));
  s.tint = mix(s.tint, vec3f(0.22, 0.42, 0.36) * plank, leaf);
  s.height = s.height * (1.0 - leaf);
  s.rough = mix(s.rough, 0.8, leaf);
  return s;
}
/** Shop windows with a board above them. */
fn paint_shop(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let door = step(3.0, q.x);
  let board = boxed(fract(q), vec2f(0.5, 0.88), vec2f(0.6, 0.09), 0.01);
  var s = front(q, vec2f(mix(0.45, 0.24, door), mix(0.3, 0.37, door)), vec2f(0.5, mix(0.45, 0.4, door)), vec2f(2.0, 0.0), vec3f(0.5), vec3f(0.85), 0.0, 191u);
  s.tint = mix(s.tint, vec3f(0.95), board);
  s.height = s.height * (1.0 - board);
  return s;
}
