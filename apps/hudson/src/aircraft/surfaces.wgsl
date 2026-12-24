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

// Painted sheet: lap joints with soft flush rivets, shallow oil-canning between them, light dirt.
fn sheet(uv: vec2f, px: f32) -> Surf {
  let mm = uv * 1000.0;
  let frame = to_line(mm.x - 40.0, 500.0);
  let lap = to_line(mm.y - 60.0, 500.0);
  let r = max(2.6, px * 1.2);
  // Rivets thinner than a texel fade instead of growing.
  var head = max(rivets(mm.y, frame - 11.0, 31.25, r), rivets(mm.x, lap - 11.0, 31.25, r)) * min(1.0, 2.4 / r);
  head *= 0.6 + 0.4 * (0.5 + noise(uv, vec2i(31, 31), 2u));
  let field = vec2f(sin((mm.x - 40.0) / 500.0 * TAU * 0.5), sin((mm.y - 60.0) / 250.0 * TAU * 0.5));
  let bulge = abs(field.x * field.y) * 0.5 + 0.45 * noise(uv, vec2i(5, 7), 3u) + 0.1 * noise(uv, vec2i(17, 13), 4u);
  let seam = max(cover(frame - 0.8, px), cover(lap - 0.7, px));
  let dust = saturate(0.5 + fbm(uv, vec2i(4, 9), 5u, 9u));
  let runs = smoothstep(0.15, 0.6, fbm(uv, vec2i(3, 90), 3u, 14u));
  let speck = smoothstep(0.55, 0.75, fbm(uv, vec2i(180, 180), 2u, 21u));
  var s: Surf;
  s.tint = vec3f(1.0) * (1.0 - 0.3 * seam) * (1.0 - 0.07 * dust * dust) * (1.0 - 0.035 * runs) * (1.0 - 0.045 * head)
    * (1.0 - 0.18 * speck * dust);
  s.tint *= mix(vec3f(1.0), vec3f(1.0, 0.985, 0.955), dust * 0.6);
  s.height = 0.5;
  s.relief = bulge + head * 0.3 - seam * 0.45 + 0.012 * noise(uv, vec2i(260, 260), 6u);
  s.rough = 0.36 + 0.1 * dust + 0.2 * seam + 0.06 * speck;
  s.occ = 1.0 - 0.2 * seam;
  return s;
}
fn paint_skin(uv: vec2f, px: f32) -> Surf {
  return sheet(uv, px);
}
fn paint_skin_oily(uv: vec2f, px: f32) -> Surf {
  var s = sheet(uv, px);
  let streak = fbm(uv, vec2i(2, 48), 4u, 31u) * 0.7 + fbm(uv, vec2i(4, 15), 4u, 37u) * 0.5;
  let oil = smoothstep(0.0, 0.75, streak);
  let drops = smoothstep(0.5, 0.8, fbm(uv, vec2i(30, 140), 3u, 44u));
  s.tint *= mix(vec3f(1.0), vec3f(0.26, 0.2, 0.13), saturate(0.85 * oil + 0.55 * drops));
  s.tint *= mix(vec3f(1.0), vec3f(0.82, 0.79, 0.73), smoothstep(-0.3, 0.5, fbm(uv, vec2i(3, 5), 4u, 51u)));
  s.rough = mix(s.rough, 0.55, oil);
  return s;
}
fn paint_chipped(uv: vec2f, px: f32) -> Surf {
  var s = sheet(uv, px);
  let ragged = uv + vec2f(noise(uv, vec2i(90, 90), 61u), noise(uv, vec2i(90, 90), 62u)) * 0.006;
  let c = worley(ragged, vec2i(55, 55), 63u);
  let where_ = saturate(0.45 + fbm(uv, vec2i(7, 7), 4u, 64u));
  let chip = step(c.rand.z, 0.22 * where_) * cover((c.f1 - 0.05 - 0.2 * c.rand.w * c.rand.w) * 18.0, px);
  let bare = step(0.6, c.rand.w);
  let bug = worley(uv, vec2i(34, 34), 67u);
  let splat = step(bug.rand.z, 0.2) * cover((length(bug.d * vec2f(1.0, 0.45)) - 0.07 * bug.rand.w) * 29.0, px);
  s.tint = mix(s.tint, mix(vec3f(0.3, 0.34, 0.2), vec3f(0.42, 0.42, 0.45), bare), chip);
  s.tint = mix(s.tint, vec3f(0.2, 0.13, 0.06), splat * 0.8);
  s.relief -= chip * 0.25;
  s.rough = mix(s.rough, 0.6, max(chip, splat));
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
fn paint_heat(uv: vec2f, px: f32) -> Surf {
  let along = fract(uv.x + 0.22 * fbm(uv, vec2i(3, 5), 4u, 71u));
  let hot = 0.5 - 0.5 * cos(along * TAU);
  var tint = mix(vec3f(0.75, 0.68, 0.55), vec3f(0.62, 0.42, 0.24), smoothstep(0.15, 0.45, hot));
  tint = mix(tint, vec3f(0.34, 0.2, 0.36), smoothstep(0.45, 0.65, hot));
  tint = mix(tint, vec3f(0.18, 0.24, 0.42), smoothstep(0.65, 0.85, hot));
  let soot = smoothstep(0.0, 0.5, fbm(uv, vec2i(9, 9), 5u, 74u));
  return Surf(mix(tint, vec3f(0.09, 0.07, 0.06), soot * 0.8), 0.5, 0.05 * soot, 0.36 + 0.35 * soot, 1.0);
}
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let weave = sin(uv.x * 160.0 * TAU) * sin(uv.y * 160.0 * TAU);
  let soft = saturate(1.0 - px * 0.6);
  let worn = fbm(uv, vec2i(5, 5), 4u, 81u);
  return Surf(vec3f(0.95 + 0.2 * worn + 0.06 * weave * soft), 0.5, 0.25 * weave * soft + 0.3 * worn, 0.85, 1.0);
}
