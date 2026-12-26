// See surface.wgsl in the shell for the tools. Colours are linear and pale: the material's colour tints them.
// The layers count as 1 m in SIZE, so relief is divided by the metres that one repeat really covers.

/** Distance to a box, negative inside, in the units of p. */
fn sd_box(p: vec2f, half: vec2f) -> f32 {
  let q = abs(p) - half;
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0);
}

fn paint_facade(uv: vec2f, px: f32) -> Surf {
  // 2 bays of 3 m by 2 storeys of 2.8 m; p is metres from the middle of a window.
  let cell = vec2i(floor(uv * 2.0));
  let p = fract(uv * 2.0) * vec2f(3.0, 2.8) - vec2f(1.5, 1.45);
  let aa = px * 0.006;
  let grain = fbm(uv, vec2i(90), 3u, 101u);
  let patches = fbm(uv, vec2i(4), 4u, 111u);
  var c = vec3f(0.86, 0.85, 0.82) * (1.0 + 0.1 * patches + 0.07 * grain);
  var relief = 2.0 * grain;
  var rough = 0.92;
  var occ = 1.0;
  var pane = 0.0;

  // The sill throws dirt and shade below it.
  let streak = smoothstep(0.0, -0.3, p.y + 0.72) * smoothstep(-1.4, -0.75, p.y)
    * smoothstep(0.75, 0.55, abs(p.x));
  c *= 1.0 - 0.12 * streak * (0.6 + noise(uv, vec2i(60, 6), 121u));

  let surround = cover(sd_box(p, vec2f(0.70, 0.79)), aa);
  c = mix(c, vec3f(0.93, 0.92, 0.89), surround);
  relief = mix(relief, 12.0, surround);
  let frame = cover(sd_box(p, vec2f(0.60, 0.69)), aa);
  c = mix(c, vec3f(0.55, 0.50, 0.44), frame);
  relief = mix(relief, -25.0, frame);
  occ = mix(occ, 0.75, frame);
  // Two casements with a transom.
  let glass = sd_box(vec2f(abs(p.x) - 0.275, p.y + 0.16), vec2f(0.215, 0.44));
  let above = sd_box(vec2f(abs(p.x) - 0.275, p.y - 0.48), vec2f(0.215, 0.13));
  pane = cover(min(glass, above), aa);
  let sky = 0.5 + 0.5 * p.y + 0.3 * fbm(uv, vec2i(9), 3u, 131u);
  c = mix(c, mix(vec3f(0.012, 0.015, 0.02), vec3f(0.07, 0.10, 0.15), clamp(sky, 0.0, 1.0)), pane);
  relief = mix(relief, -45.0, pane);
  rough = mix(rough, 0.12, pane);

  let sill = cover(sd_box(p - vec2f(0.0, -0.82), vec2f(0.76, 0.05)), aa);
  c = mix(c, vec3f(0.48, 0.46, 0.42), sill);
  relief = mix(relief, 45.0, sill);

  // Shutters stand open beside some windows: green above, brown on one below.
  let green = cell.y == 1;
  if (green || cell.x == 1) {
    let q = vec2f(abs(p.x) - 0.96, p.y);
    let leaf = cover(sd_box(q, vec2f(0.24, 0.72)), aa);
    let slat = fract(q.y * 11.0);
    let rail = max(cover(0.17 - abs(q.x), aa), cover(0.62 - abs(q.y), aa));
    let tone = select(vec3f(0.20, 0.09, 0.045), vec3f(0.045, 0.14, 0.075), green);
    c = mix(c, tone * mix(0.6 + 0.6 * slat, 1.0, rail), leaf);
    relief = mix(relief, mix(20.0 + 14.0 * slat, 34.0, rail), leaf);
    rough = mix(rough, 0.6, leaf);
  }
  return Surf(c, pane, relief / 6.0, rough, occ);
}

fn paint_tiles(uv: vec2f, px: f32) -> Surf {
  // Ten courses of twelve tiles in 3 m, every other course half a tile along.
  let row = floor(uv.y * 10.0);
  let x = uv.x * 12.0 + 0.5 * (row % 2.0);
  let f = vec2f(fract(x), fract(uv.y * 10.0));
  let r = rand4(wrap(vec2i(i32(floor(x)), i32(row)), vec2i(12, 10)), 141u);
  // Each tile's lower edge lies on the course below, rounded.
  let lip = 0.18 * (4.0 * (f.x - 0.5) * (f.x - 0.5));
  let under = cover((f.y - lip) * 300.0, px);
  let joint = cover((min(f.x, 1.0 - f.x) * 250.0) - 5.0, px);
  let moss = smoothstep(0.15, 0.5, fbm(uv, vec2i(5), 5u, 151u));
  var c = vec3f(0.74) * (0.75 + 0.45 * r.x + 0.15 * fbm(uv, vec2i(40), 3u, 161u));
  c = mix(c, vec3f(0.45, 0.55, 0.32), 0.5 * moss);
  c *= (1.0 - 0.55 * joint) * (1.0 - 0.5 * under) * (0.8 + 0.2 * f.y);
  let relief = (25.0 * (1.0 - f.y) + 8.0 * sin(f.x * 3.14159) - 10.0 * joint) * (1.0 - under);
  return Surf(c, 0.0, relief / 3.0, 0.72 + 0.2 * moss, 1.0 - 0.4 * joint - 0.3 * under);
}

fn paint_boards(uv: vec2f, px: f32) -> Surf {
  // Sixteen upright boards in 3 m.
  let x = uv.x * 16.0;
  let i = i32(floor(x));
  let r = rand4(wrap(vec2i(i, 0), vec2i(16, 1)), 171u);
  let f = fract(x);
  let gap = cover(min(f, 1.0 - f) * 187.0 - 4.0, px);
  let end = cover(abs(torus(vec2f(uv.y - r.y, 0.0)).x) * 3000.0 - 4.0, px);
  let streak = fbm(uv + vec2f(0.0, r.z), vec2i(90, 4), 4u, 181u);
  let knot = worley(uv, vec2i(14, 6), 191u);
  let eye = smoothstep(0.14, 0.05, knot.f1) * step(0.6, knot.rand.z);
  var c = vec3f(0.66) * (0.7 + 0.5 * r.x + 0.55 * streak);
  c *= (1.0 - 0.6 * eye) * (1.0 - 0.75 * gap) * (1.0 - 0.6 * end);
  let relief = 8.0 * (1.0 - gap) + 2.0 * streak - 5.0 * end + 3.0 * r.w;
  return Surf(c, 0.0, relief / 3.0, 0.82, 1.0 - 0.45 * gap);
}
