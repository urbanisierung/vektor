// Surface layers of the aircraft, see surfaces.ts; surface.wgsl of the shell is prepended.
// Tints multiply the material's colour. Indoors `occ` is low: the sky does not reach there.

// Distance to the nearest line of a set `gap` apart, in the unit of x.
fn to_line(x: f32, gap: f32) -> f32 {
  return abs(fract(x / gap + 0.5) - 0.5) * gap;
}
// Heads of rivets in a row along `along`, `off` away from it, all in mm: height 0..1.
fn rivets(along: f32, off: f32, gap: f32, radius: f32) -> f32 {
  let d = length(vec2f(to_line(along, gap), off));
  return sqrt(clamp(1.0 - d * d / (radius * radius), 0.0, 1.0));
}

fn sheet(uv: vec2f, px: f32) -> Surf {
  let mm = uv * 1000.0;
  // Frames across every 500 mm, lap joints along every 250 mm.
  let frame = to_line(mm.x, 500.0);
  let lap = to_line(mm.y - 60.0, 250.0);
  let r = max(2.4, px * 1.1);
  var head = max(rivets(mm.y, frame - 9.0, 25.0, r), rivets(mm.x, lap - 9.0, 25.0, r));
  // Between the ribs the sheet bulges a little, each field its own way.
  let field = vec2f(sin(mm.x / 500.0 * TAU * 0.5), sin((mm.y - 60.0) / 250.0 * TAU * 0.5));
  let bulge = abs(field.x * field.y) * 0.45 + 0.5 * noise(uv, vec2i(5, 7), 3u) + 0.12 * noise(uv, vec2i(23, 19), 4u);
  let seam = max(cover(frame - 0.7, px), cover(lap - 0.6, px));
  let dust = 0.5 + 0.5 * fbm(uv, vec2i(4, 9), 5u, 9u);
  var s: Surf;
  s.tint = vec3f(1.0) * (1.0 - 0.45 * seam) * (1.0 - 0.05 * dust) * (1.0 - 0.1 * head);
  s.height = 0.5;
  s.relief = bulge + head * 0.8 - seam * 0.6;
  s.rough = 0.34 + 0.1 * dust + 0.25 * seam;
  s.occ = 1.0 - 0.3 * seam;
  return s;
}
fn paint_skin(uv: vec2f, px: f32) -> Surf {
  return sheet(uv, px);
}
fn paint_skin_oily(uv: vec2f, px: f32) -> Surf {
  var s = sheet(uv, px);
  let streak = fbm(uv, vec2i(2, 60), 4u, 31u) * 0.6 + fbm(uv, vec2i(3, 17), 4u, 37u) * 0.6;
  let oil = smoothstep(0.02, 0.6, streak + 0.12);
  s.tint *= mix(vec3f(1.0), vec3f(0.26, 0.2, 0.14), 0.75 * oil);
  s.rough = mix(s.rough, 0.5, oil);
  return s;
}
fn paint_metal(uv: vec2f, px: f32) -> Surf {
  let brush = fbm(uv, vec2i(4, 190), 3u, 5u);
  let worn = fbm(uv, vec2i(6, 6), 5u, 8u);
  let k = scratches(uv, 14, 0.12, px, 0.5, 12u);
  return Surf(vec3f(0.92 + 0.08 * brush + 0.15 * k), 0.5, 0.02 * brush - 0.05 * k,
    0.38 + 0.14 * worn + 0.08 * brush, 1.0);
}
fn paint_rubber(uv: vec2f, px: f32) -> Surf {
  let grain = fbm(uv, vec2i(60, 60), 3u, 2u);
  let dust = 0.5 + 0.5 * fbm(uv, vec2i(4, 4), 4u, 6u);
  return Surf(vec3f(0.85 + 0.3 * dust), 0.5, 0.08 * grain, 0.86, 1.0);
}
