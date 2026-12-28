// Takes the place of the crop where a circuit has walls that hold the hill (`Look.city` "riviera"): blocks of limestone, four courses to the repeat,
// with open joints. Pale: who uses it tints it.
fn paint_crop(uv: vec2f, px: f32) -> Surf {
  let row = floor(uv.y * 5.0);
  let off = rand4(vec2i(i32(row), 3), 700u).x;
  let x = uv.x * 3.0 + off;
  let r = rand4(wrap(vec2i(i32(floor(x)), i32(row)), vec2i(3, 5)), 701u);
  // Every other stone is cut in two.
  let cut = 0.35 + 0.3 * r.y;
  let f = fract(x);
  let halves = step(0.4, r.z);
  let side = min(min(f, 1.0 - f), mix(1.0, abs(f - cut), halves)) / 3.0;
  let v = fract(uv.y * 5.0);
  let edge = min(side, min(v, 1.0 - v) / 5.0) + 0.0016 * fbm(uv, vec2i(60), 3u, 703u);
  let stone = smoothstep(0.002, 0.0065, edge);
  let own = rand4(vec2i(i32(floor(x)) + 7 * i32(step(cut, f) * halves), i32(row)), 705u);
  let grain = fbm(uv, vec2i(48), 4u, 707u);
  let pits = smoothstep(0.35, 0.6, noise(uv, vec2i(110), 709u));
  let warm = mix(vec3f(0.82, 0.8, 0.76), vec3f(0.96, 0.9, 0.8), own.x);
  var c = warm * (0.8 + 0.26 * own.y) * (1.0 + 0.14 * grain) * (1.0 - 0.25 * pits);
  c = mix(vec3f(0.42, 0.38, 0.33), c, stone);
  // Rain has drawn dark lines down it.
  c *= 1.0 - 0.3 * smoothstep(0.1, 0.55, fbm(uv, vec2i(18, 2), 4u, 711u));
  return Surf(c, 0.0, 14.0 * stone + 5.0 * grain * stone - 4.0 * pits, 0.92, 0.6 + 0.4 * stone);
}
