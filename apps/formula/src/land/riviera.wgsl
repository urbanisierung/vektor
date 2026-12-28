// A town by a warm sea, in place of city.wgsl: the same names and sizes. facade: old houses of stucco, windows down to the floor behind shutters.
// boards: blocks of flats, their balconies in bands. 2 bays of 3 m by 2 storeys of 2.8 m, and 3 m of a roof.

fn box_at(p: vec2f, half: vec2f) -> f32 {
  let q = abs(p) - half;
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0);
}


// Louvred leaves of a shutter over `half`, dark between the slats.
fn louvre(c: vec3f, q: vec2f, half: vec2f, aa: f32) -> vec3f {
  let frame = cover(-box_at(q, half) - 0.05, aa);
  let slat = 0.5 + 0.5 * sin(q.y * 92.0);
  return c * mix(0.45 + 0.65 * slat, 1.0, frame);
}

// Stucco, painted often: a window down to the floor with an iron rail, one above it with a frame of stucco.
fn paint_facade(uv: vec2f, px: f32) -> Surf {
  let aa = px * 0.006;
  let grain = fbm(uv, vec2i(90), 3u, 101u);
  let patches = fbm(uv, vec2i(4), 5u, 111u);
  let runs = fbm(uv, vec2i(40, 3), 4u, 113u);
  var c = vec3f(0.9, 0.885, 0.86) * (1.0 + 0.1 * patches + 0.05 * grain);
  c = mix(c, vec3f(0.62, 0.58, 0.52), 0.4 * smoothstep(0.15, 0.55, runs + 0.3 * patches));
  let cell = vec2i(floor(uv * 2.0));
  let p = fract(uv * 2.0) * vec2f(3.0, 2.8) - vec2f(1.5, 1.4);
  var relief = 2.0 * grain;
  var rough = 0.9;
  var occ = 1.0;
  // v runs downwards: p.y grows towards the ground.
  let up = -p.y;
  // A moulding along each floor.
  let band = cover(abs(up + 1.3) - 0.09, aa);
  c = mix(c, vec3f(1.0, 0.98, 0.94), 0.75 * band);
  relief = mix(relief, 40.0, band);
  c *= 1.0 - 0.3 * smoothstep(0.16, 0.0, abs(up + 1.44) - 0.02);
  let tall = cell.y == 0;
  let half = select(vec2f(0.5, 0.82), vec2f(0.5, 1.08), tall);
  let q = vec2f(p.x, up - select(0.12, -0.12, tall));
  // A frame of stucco, a ledge over it with its shadow.
  let frame = cover(box_at(q, half + vec2f(0.13)), aa);
  c = mix(c, vec3f(0.98, 0.96, 0.92), 0.8 * frame);
  relief = mix(relief, 18.0, frame);
  let ledge = cover(box_at(q - vec2f(0.0, half.y + 0.2), vec2f(half.x + 0.24, 0.05)), aa);
  c *= 1.0 - 0.35 * cover(box_at(q - vec2f(0.0, half.y + 0.09), vec2f(half.x + 0.2, 0.05)), aa);
  c = mix(c, vec3f(1.0, 0.98, 0.94), ledge);
  relief = mix(relief, 60.0, ledge);
  let shut = cell.x == 1 && cell.y == 1;
  let hole = cover(box_at(q, half), aa);
  let green = vec3f(0.17, 0.33, 0.27);
  var glass = 0.0;
  if shut {
    let leaf = vec2f(abs(q.x) - 0.25, q.y);
    c = mix(c, louvre(green, leaf, vec2f(0.24, half.y), aa), hole);
    relief = mix(relief, 6.0 + 5.0 * sin(q.y * 92.0), hole);
  } else {
    let leaf = vec2f(abs(q.x) - half.x - 0.29, q.y);
    let open = cover(box_at(leaf, vec2f(0.25, half.y)), aa);
    c *= 1.0 - 0.3 * cover(box_at(leaf + vec2f(0.0, 0.06), vec2f(0.3, half.y)), aa) * (1.0 - open);
    c = mix(c, louvre(green, leaf, vec2f(0.25, half.y), aa), open);
    relief = mix(relief, 26.0 + 5.0 * sin(q.y * 92.0), open);
    c = mix(c, vec3f(0.62, 0.6, 0.56), hole);
    relief = mix(relief, -40.0, hole);
    occ = mix(occ, 0.75, hole);
    let bar = min(abs(abs(q.x) - 0.25) - 0.19, 1.0);
    let row = abs(fract((q.y + half.y) / 0.56) - 0.5) * 0.56 - 0.255;
    glass = cover(max(bar, max(row, box_at(q, half - vec2f(0.05)))), aa);
    let curtain = smoothstep(0.24, 0.3, abs(q.x) + 0.06 * sin(q.y * 3.0)) * step(0.5, rand4(cell, 241u).x + 0.3);
    let room = mix(vec3f(0.03, 0.038, 0.05) + 0.05 * smoothstep(-1.0, 1.0, q.y), vec3f(0.4, 0.37, 0.32), curtain);
    c = mix(c, room, glass);
    rough = mix(rough, 0.12, glass);
  }
  if tall {
    // Bars of iron before the lower part, on a slab.
    let rail = q - vec2f(0.0, -0.62);
    let bars = max(cover(abs(fract(rail.x * 9.0) - 0.5) / 9.0 - 0.012, aa) * cover(box_at(rail, vec2f(0.72, 0.42)), aa),
                   cover(abs(abs(rail.y) - 0.42) - 0.022, aa) * cover(abs(rail.x) - 0.72, aa));
    c = mix(c, vec3f(0.045, 0.05, 0.055), bars);
    relief = mix(relief, 30.0, bars);
    glass *= 1.0 - bars;
    let slab = cover(box_at(q - vec2f(0.0, -1.12), vec2f(0.8, 0.06)), aa);
    c = mix(c, vec3f(0.95, 0.93, 0.88), slab);
    relief = mix(relief, 60.0, slab);
  }
  c *= 1.0 - 0.2 * smoothstep(0.0, 0.5, noise(uv, vec2i(60, 4), 223u)) * smoothstep(0.35, 0.0, abs(up + 1.0));
  return Surf(c, glass, relief / 6.0, rough, occ);
}

// Flats of the last sixty years: white parapets in long bands, deep shade and glass behind, a blind here, plants there.
fn paint_boards(uv: vec2f, px: f32) -> Surf {
  let aa = px * 0.006;
  let grain = fbm(uv, vec2i(70), 3u, 181u);
  let cell = vec2i(floor(uv * 2.0));
  let p = fract(uv * 2.0) * vec2f(3.0, 2.8);
  let up = 2.8 - p.y;
  let r = rand4(cell, 311u);
  let runs = fbm(uv, vec2i(30, 3), 4u, 113u);
  // Behind: panes from floor to ceiling, a wall between two flats.
  let x = fract(uv.x) * 6.0;
  let sash = abs(fract(p.x / 1.0) - 0.5) * 1.0;
  let pane = cover(sash - 0.46, aa) * cover(abs(up - 1.5) - 0.95, aa);
  let curtain = step(0.55, rand4(vec2i(floor(uv * vec2f(6.0, 2.0))), 321u).x);
  let depth = smoothstep(2.75, 1.5, up);
  var c = mix(vec3f(0.42, 0.4, 0.37), mix(vec3f(0.05, 0.065, 0.085), vec3f(0.42, 0.4, 0.36), curtain), pane) * (0.3 + 0.7 * depth);
  var relief = -90.0;
  var glass = pane * (1.0 - curtain);
  var rough = mix(0.9, 0.12, glass);
  let wall = cover(min(x, 6.0 - x) - 0.13, aa);
  c = mix(c, vec3f(0.86, 0.84, 0.8) * (0.55 + 0.45 * depth), wall);
  relief = mix(relief, -30.0, wall);
  glass *= 1.0 - wall;
  // A blind let down half way, striped.
  let blind = step(0.68, r.x) * cover(max(abs(p.x - 1.5) - 1.3, max(2.6 - up, 0.0) + (1.45 + 0.5 * r.y - up)), aa);
  let stripe = step(0.5, fract(p.x * 2.5));
  c = mix(c, mix(vec3f(0.92, 0.86, 0.74), mix(vec3f(0.85, 0.42, 0.1), vec3f(0.22, 0.36, 0.55), step(0.5, r.z)), stripe * step(0.4, r.w)), blind);
  glass *= 1.0 - blind;
  relief = mix(relief, -10.0, blind);
  // Leaves hang over the edge.
  let green = smoothstep(0.02, 0.2, fbm(uv, vec2i(34, 30), 4u, 331u) + 0.3 * step(0.5, r.y) - 0.22 - 3.0 * abs(up - 1.08));
  let parapet = cover(max(up - 1.0, -0.22 - up), aa);
  c = mix(c, vec3f(0.95, 0.935, 0.9) * (1.0 - 0.16 * smoothstep(0.05, 0.5, runs)) * (1.0 + 0.04 * grain), parapet);
  c *= 1.0 - 0.25 * cover(abs(up - 0.02) - 0.015, aa) * parapet;
  relief = mix(relief, 60.0, parapet);
  rough = mix(rough, 0.8, parapet);
  glass *= 1.0 - parapet;
  c = mix(c, vec3f(0.12, 0.22, 0.06) * (0.7 + 0.6 * noise(uv, vec2i(160), 341u)), green);
  relief = mix(relief, 75.0, green);
  glass *= 1.0 - green;
  return Surf(c, glass, relief / 6.0, rough, mix(0.7, 1.0, parapet));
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
