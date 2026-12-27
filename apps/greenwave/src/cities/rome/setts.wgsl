// Sampietrini: cubes of basalt from the hills, laid askew, worn smooth on top, sand and dirt between them.
fn paint_rome_setts(uv: vec2f, px: f32) -> Surf {
  let bent = vec2f(noise(uv, vec2i(9), 1u), noise(uv, vec2i(9), 2u)) * 0.006;
  let p = uv + bent;
  let q = vec2f(p.x + p.y, p.x - p.y) * 23.0;
  let cell = floor(q);
  // Two cells of the turned grid are the same stone of the next repeat: wrap where the picture does.
  let back = wrap(vec2i(i32(cell.x) + i32(cell.y), i32(cell.x) - i32(cell.y)), vec2i(46));
  let r = rand4(back, 7u);
  let f = (fract(q) - 0.5) * vec2f(1.0 + 0.10 * r.x, 1.0 + 0.10 * r.y) + (r.zw - 0.5) * 0.05;
  let side = 4000.0 / 23.0 / 1.4142;
  // Rounded squares, millimetres to the edge.
  let e = abs(f) - vec2f(0.33);
  let d = (length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - 0.125) * side;
  let stone = cover(d, px);
  let grain = fbm(uv, vec2i(120), 2u, 5u);
  let wide = fbm(uv, vec2i(5), 4u, 9u);
  let worn = saturate(-d / (side * 0.35));
  var tone = mix(vec3f(0.17, 0.172, 0.178), vec3f(0.33, 0.325, 0.31), r.z * r.z);
  tone = mix(tone, vec3f(0.29, 0.25, 0.215), step(0.9, r.x));
  tone *= 1.0 + 0.25 * grain + 0.2 * wide;
  let sand = vec3f(0.085, 0.074, 0.06) * (1.0 + 0.5 * grain + 0.4 * wide);
  var s: Surf;
  s.tint = mix(sand, tone, stone);
  s.height = 0.35 + 0.3 * stone;
  s.relief = 13.0 * stone * sqrt(worn) + 1.5 * grain + 4.0 * r.w * stone;
  s.rough = mix(0.92, 0.50 - 0.1 * r.y, stone * (0.4 + 0.6 * worn));
  s.occ = mix(0.5, 1.0, saturate(0.35 + stone * (0.4 + 0.6 * worn)));
  return s;
}
