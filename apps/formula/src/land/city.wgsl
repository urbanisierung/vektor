// See surface.wgsl in the shell for the tools. Colours are linear and pale: the material's colour tints them. The same names and sizes as in
// houses/surfaces.wgsl: 2 bays of 3 m by 2 storeys of 2.8 m, and 3 m of a roof.

fn box_at(p: vec2f, half: vec2f) -> f32 {
  let q = abs(p) - half;
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0);
}

// The window of a cell, on whatever wall `s` is. No two of the four are alike.
fn window_on(s: Surf, uv: vec2f, px: f32) -> Surf {
  let cell = vec2i(floor(uv * 2.0));
  let p = fract(uv * 2.0) * vec2f(3.0, 2.8) - vec2f(1.5, 1.45);
  let aa = px * 0.006;
  var c = s.tint;
  var relief = s.relief;
  var rough = s.rough;
  var occ = s.occ;
  // Wide with four panes that slide, one with bars, a small one of a bathroom, a door to a balcony.
  var half = vec2f(0.78, 0.55);
  var at = vec2f(0.0, 0.1);
  if cell.x == 1 && cell.y == 0 { half = vec2f(0.34, 0.3); at = vec2f(0.45, 0.42); }
  if cell.x == 0 && cell.y == 1 { half = vec2f(0.6, 0.55); at = vec2f(-0.2, 0.1); }
  if cell.x == 1 && cell.y == 1 { half = vec2f(0.62, 0.98); at = vec2f(0.1, -0.32); }
  let q = p - at;
  // Rain washes dirt out of the corners of the sill.
  let streak = smoothstep(0.0, -0.25, q.y + half.y) * smoothstep(-1.5, -0.3, q.y) * smoothstep(0.28, 0.0, abs(abs(q.x) - half.x));
  c *= 1.0 - 0.34 * streak * (0.4 + noise(uv, vec2i(70, 5), 221u));
  let hole = cover(box_at(q, half + vec2f(0.05)), aa);
  c = mix(c, vec3f(0.3, 0.29, 0.28), hole);
  relief = mix(relief, -30.0, hole);
  occ = mix(occ, 0.7, hole);
  let leaves = select(2.0, 4.0, half.x > 0.7);
  let w = 2.0 * half.x / leaves;
  let sash = abs(fract((q.x + half.x) / w) - 0.5) * w;
  let glass = cover(max(box_at(q, half - vec2f(0.03)), sash - 0.5 * w + 0.035), aa);
  let sky = 0.5 + 0.5 * q.y + 0.4 * fbm(uv, vec2i(7), 3u, 231u);
  let curtain = step(0.45, rand4(cell + vec2i(i32(floor((q.x + half.x) / w)), 0), 241u).x);
  let room = mix(vec3f(0.018, 0.022, 0.028), mix(vec3f(0.08, 0.1, 0.13), vec3f(0.2, 0.18, 0.15), curtain), clamp(sky, 0.0, 1.0));
  c = mix(c, room, glass);
  relief = mix(relief, -38.0, glass);
  rough = mix(rough, 0.14, glass);
  let sill = cover(box_at(q + vec2f(0.0, half.y + 0.06), vec2f(half.x + 0.1, 0.035)), aa);
  c = mix(c, vec3f(0.5, 0.48, 0.44), sill);
  relief = mix(relief, 30.0, sill);
  var pane = glass;
  if cell.x == 0 && cell.y == 1 {
    let bars = cover(abs(fract(q.x * 8.0) - 0.5) / 8.0 - 0.009, aa) * cover(box_at(q, half), aa);
    c = mix(c, vec3f(0.55, 0.55, 0.53), bars);
    pane *= 1.0 - bars;
  }
  // A box for the cold air beside the small one.
  if cell.x == 1 && cell.y == 0 {
    let unit_ = cover(box_at(p - vec2f(-0.6, -0.35), vec2f(0.36, 0.25)), aa);
    let fan = cover(abs(length(p - vec2f(-0.68, -0.35)) - 0.12) - 0.06, aa);
    c = mix(c, mix(vec3f(0.72, 0.71, 0.67), vec3f(0.12), 0.8 * fan), unit_);
    relief = mix(relief, 40.0, unit_);
  }
  return Surf(c, pane, relief, rough, occ);
}

// Plaster, painted once, long ago.
fn paint_facade(uv: vec2f, px: f32) -> Surf {
  let grain = fbm(uv, vec2i(90), 3u, 101u);
  let patches = fbm(uv, vec2i(4), 5u, 111u);
  let runs = fbm(uv, vec2i(40, 3), 4u, 113u);
  var c = vec3f(0.84, 0.83, 0.8) * (1.0 + 0.16 * patches + 0.06 * grain);
  // Mould where water runs down.
  c = mix(c, vec3f(0.36, 0.35, 0.32), 0.55 * smoothstep(0.12, 0.5, runs + 0.3 * patches));
  // Where it came off one sees the mortar.
  let off = smoothstep(0.33, 0.36, fbm(uv, vec2i(5), 5u, 117u));
  c = mix(c, vec3f(0.42, 0.38, 0.33), off);
  // The edge of the floor slab.
  let slab = cover(abs(fract(uv.y * 2.0 + 0.5) - 0.5) * 2.8 - 0.05, px * 0.006);
  c *= 1.0 - 0.18 * slab;
  var s = window_on(Surf(c, 0.0, 2.0 * grain - 5.0 * off, 0.92, 1.0), uv, px);
  s.relief /= 6.0;
  return s;
}

// Hollow red blocks in grey mortar that nobody plastered, between a frame of concrete.
fn paint_boards(uv: vec2f, px: f32) -> Surf {
  let aa = px * 0.006;
  let m = uv * vec2f(6.0, 5.6);
  let row = floor(m.y / 0.2);
  let x = m.x / 0.3 + 0.5 * (row % 2.0);
  let r = rand4(wrap(vec2i(i32(floor(x)), i32(row)), vec2i(20, 28)), 171u);
  let f = vec2f(fract(x) * 0.3, fract(m.y / 0.2) * 0.2);
  let joint = cover(min(min(f.x, 0.3 - f.x), min(f.y, 0.2 - f.y)) - 0.009, aa);
  let grain = fbm(uv, vec2i(90), 3u, 181u);
  // Ribs run along each block.
  let rib = 0.5 + 0.5 * sin(f.y * 190.0);
  var c = mix(vec3f(0.5, 0.17, 0.075), vec3f(0.62, 0.27, 0.13), r.x) * (0.86 + 0.14 * rib + 0.1 * grain);
  c = mix(c, vec3f(0.36, 0.33, 0.29), joint);
  // Mortar that ran over the blocks.
  c = mix(c, vec3f(0.4, 0.35, 0.3), 0.6 * smoothstep(0.1, 0.4, fbm(uv, vec2i(9, 6), 5u, 187u)));
  let frame = max(cover(abs(fract(uv.y * 2.0 + 0.5) - 0.5) * 2.8 - 0.13, aa), cover(abs(fract(uv.x + 0.5) - 0.5) * 6.0 - 0.1, aa));
  c = mix(c, vec3f(0.4, 0.385, 0.36) * (1.0 + 0.25 * grain), frame);
  var s = window_on(Surf(c, 0.0, mix(6.0 * (1.0 - joint) + 2.0 * rib, 12.0, frame), 0.95, 1.0 - 0.3 * joint), uv, px);
  s.relief /= 6.0;
  return s;
}

// Half round clay tiles, laid hollow and round in turns: ten rows of fifteen in 3 m, bleached and stained.
fn paint_tiles(uv: vec2f, px: f32) -> Surf {
  let x = uv.x * 15.0;
  let y = uv.y * 8.0;
  let r = rand4(wrap(vec2i(i32(floor(x)), i32(floor(y))), vec2i(15, 8)), 141u);
  let wave = cos((fract(x) - 0.5) * 6.28318);
  let lap = fract(y);
  let edge = cover((lap - 0.06) * 375.0, px);
  let stain = smoothstep(0.05, 0.45, fbm(uv, vec2i(6), 5u, 151u));
  var c = vec3f(0.78) * (0.72 + 0.5 * r.x);
  c = mix(c, vec3f(0.34, 0.36, 0.34), 0.6 * stain);
  c *= (0.62 + 0.38 * smoothstep(-1.0, 0.4, wave)) * (1.0 - 0.45 * edge);
  return Surf(c, 0.0, (12.0 * wave + 9.0 * (1.0 - lap)) / 3.0, 0.85, 0.75 + 0.25 * smoothstep(-1.0, 0.2, wave));
}
