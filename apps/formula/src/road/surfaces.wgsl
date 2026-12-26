// See surface.wgsl in the shell for the tools. Colours are linear, as measured in daylight.

fn paint_asphalt(uv: vec2f, px: f32) -> Surf {
  // Stones of 4 to 8 mm in bitumen, worn flat on top.
  let c = worley(uv, vec2i(260), 11u);
  let stone = smoothstep(0.62, 0.3, c.f1);
  let patches = fbm(uv, vec2i(3), 4u, 21u);
  let tone = mix(0.030, 0.085, c.rand.x) * stone + 0.022;
  let warm = mix(vec3f(0.95, 0.98, 1.04), vec3f(1.05, 1.0, 0.93), c.rand.y);
  return Surf(warm * tone * (1.0 + 0.25 * patches), 0.3 + 0.5 * stone, 1.4 * stone, 0.82 - 0.12 * stone, mix(0.7, 1.0, stone));
}

fn paint_turf(uv: vec2f, px: f32) -> Surf {
  let patches = fbm(uv, vec2i(3), 4u, 31u);
  let blades = 0.5 + 0.5 * fbm(uv, vec2i(120), 3u, 41u);
  let c = mix(vec3f(0.045, 0.085, 0.014), vec3f(0.12, 0.17, 0.036), clamp(blades + 0.5 * patches, 0.0, 1.0));
  return Surf(c, blades, 18.0 * blades, 0.9, mix(0.5, 1.0, blades));
}

fn paint_gravel(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv, vec2i(70), 51u);
  let dome = sqrt(clamp(1.0 - c.f1 * c.f1 * 1.5, 0.0, 1.0));
  let tone = mix(vec3f(0.30, 0.27, 0.22), vec3f(0.52, 0.47, 0.39), c.rand.x);
  return Surf(tone * (0.35 + 0.65 * dome), dome, 14.0 * dome, 0.85, 0.35 + 0.65 * dome);
}

fn paint_concrete(uv: vec2f, px: f32) -> Surf {
  let patches = fbm(uv, vec2i(4), 5u, 61u);
  let fine = noise(uv, vec2i(190), 71u);
  return Surf(vec3f(0.42, 0.41, 0.38) * (1.0 + 0.2 * patches + 0.08 * fine), 0.5, 0.6 * fine, 0.8, 1.0);
}
