// The buildings' prepass, and that of pieces near the end of their distances: two shapes of a building, or a building and the ground,
// share the pixels by a noise that moves every frame. `fadeOf` in cityplan.ts mirrors it.
@fragment
fn fs_prepass(in: Varying) -> Prepass {
  return prepassed(in);
}

override REACH: f32;
override BLEND: f32;
fn gone(distance: f32, end: f32) -> f32 {
  return clamp((distance / end - (1.0 - BLEND)) / BLEND, 0.0, 1.0);
}
@fragment
fn fs_blend(in: Varying) -> Prepass {
  let away = length(in.world - g.camera);
  let pixel = in.clip.xy + 5.588238 * f32(g.frame % 64u);
  let noise = fract(52.9829189 * fract(dot(pixel, vec2f(0.06711056, 0.00583715))));
  let range = in.range * REACH;
  let out = prepassed(in);
  let there = solid(in);
  if (range.x > 0.0 && noise >= gone(away, range.x)) || noise < gone(away, range.y)
    || noise >= there {
    discard;
  }
  return out;
}
