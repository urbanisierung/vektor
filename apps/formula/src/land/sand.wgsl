
// Takes the place of the crop where a circuit lies in sand (`Look.sand`): blown sand, grey as the crop is, tinted by who uses it. Mean about 0.6.
fn paint_crop(uv: vec2f, px: f32) -> Surf {
  let bent = uv.y * 11.0 + 1.6 * fbm(uv, vec2i(3), 3u, 600u) + 0.35 * fbm(uv, vec2i(9), 3u, 603u);
  let wave = 0.5 + 0.5 * sin(TAU * bent + 0.7 * sin(TAU * bent));
  let soft = 0.5 + 0.5 * fbm(uv, vec2i(3), 4u, 601u);
  let grain = noise(uv, vec2i(200), 602u);
  // The wind draws ripples only here and there.
  let drawn = smoothstep(0.35, 0.7, soft);
  let high = clamp(0.3 + 0.32 * wave * drawn + 0.3 * soft + 0.06 * grain, 0.0, 1.0);
  var c = mix(vec3f(0.5, 0.49, 0.47), vec3f(0.68, 0.68, 0.67), high) * (1.0 + 0.12 * grain);
  let p = worley(uv, vec2i(41), 610u);
  let shell = step(0.93, p.rand.w) * smoothstep(0.2, 0.12, p.f1);
  c = mix(c, mix(vec3f(0.85), vec3f(0.24, 0.22, 0.2), step(0.45, p.rand.z)), shell);
  return Surf(c, high, 9.0 * high + 3.0 * shell, 0.95, 1.0);
}
