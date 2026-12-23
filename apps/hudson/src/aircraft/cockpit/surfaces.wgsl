// Surface layers of the cockpits, see surfaces.ts. Keep `occ` low: the open sky does not reach in here.
fn paint_leather(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv, vec2i(90), 3u);
  let crease = smoothstep(0.0, 0.25, c.f2 - c.f1);
  let worn = 0.5 + 0.5 * fbm(uv, vec2i(4), 5u, 9u);
  return Surf(vec3f(0.7 + 0.3 * worn) * (0.75 + 0.25 * crease), 0.5, 0.25 * crease, 0.45 + 0.2 * worn, 0.4);
}
