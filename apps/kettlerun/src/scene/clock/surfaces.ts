/** Surfaces that only this level has: names start with `own_`, painted by `paint_own_...` in WGSL. */
import type { SurfaceSet } from "@vektor/shell/surfaces";

export const surfaces: SurfaceSet | null = {
  // The first covers one dial, at the mesh's own uv.
  layers: { own_opal: 13, own_brass: 3.2 },
  wgsl: `
/** A dial of milk glass with the sun behind it: clouds in the glass, panes, dust that has settled below. */
fn paint_own_opal(uv: vec2f, px: f32) -> Surf {
  let p = (uv - 0.5) * 2.0;
  let r = length(p);
  let milk = fbm(uv, vec2i(5), 5u, 90u);
  let fine = fbm(uv + 0.02 * vec2f(milk, -milk), vec2i(23), 4u, 91u);
  let sun = exp(-3.4 * dot(p - vec2f(0.3, 0.42), p - vec2f(0.3, 0.42)));
  let wide = exp(-0.75 * dot(p - vec2f(0.2, 0.3), p - vec2f(0.2, 0.3)));
  var light = 0.2 + 0.42 * wide + 0.42 * sun;
  light *= 1.0 + 0.2 * milk + 0.1 * fine;
  // Every pane between two bars has a tone of its own.
  let turn = atan2(p.x, p.y) / TAU + 1.0;
  let sector = i32(floor(turn * 12.0 + 0.5)) % 12;
  let ring = select(select(2, 1, r < 0.88), 0, r < 0.62);
  let pane = rand4(vec2i(sector, ring), 92u);
  light *= 0.9 + 0.2 * pane.x;
  // Shade along the edge, soot and dust low down.
  light *= 1.0 - 0.5 * smoothstep(0.78, 1.02, r);
  light *= 1.0 - 0.34 * smoothstep(0.1, -0.95, p.y + 0.14 * milk);
  let specks = worley(uv, vec2i(46), 93u);
  light *= 1.0 - 0.3 * (1.0 - smoothstep(0.05, 0.22, specks.f1)) * step(0.8, specks.rand.z);
  let deep = vec3f(1.0, 0.5, 0.17);
  let pale = vec3f(1.0, 0.86, 0.58);
  let tone = mix(deep, pale, smoothstep(0.22, 0.95, light));
  return Surf(tone * light, 0.5, 0.4 * fine, 0.35, 1.0);
}

/** Brass that is polished where hands reach: fine rings of the cloth, brown in the low places. */
fn paint_own_brass(uv: vec2f, px: f32) -> Surf {
  let warped = uv + 0.01 * vec2f(fbm(uv, vec2i(4), 3u, 94u), fbm(uv, vec2i(4), 3u, 95u));
  let cloud = fbm(warped, vec2i(3), 5u, 96u);
  let brush = noise(uv, vec2i(3, 190), 97u) + 0.6 * noise(uv, vec2i(120, 4), 98u);
  let old = smoothstep(0.08, 0.44, cloud + 0.2 * noise(uv, vec2i(40), 99u));
  let spot = worley(warped, vec2i(17), 100u);
  let fleck = (1.0 - smoothstep(0.06, 0.26, spot.f1)) * step(0.72, spot.rand.z);
  let scr = scratches(uv, 6, 2.0, px, 3.2, 101u);
  var tint = vec3f(0.95 + 0.05 * brush);
  tint = mix(tint, vec3f(0.5, 0.36, 0.24), old * 0.62);
  tint = mix(tint, vec3f(0.24, 0.17, 0.12), fleck * 0.6);
  return Surf(tint, 0.5, 0.5 * brush - 1.4 * scr - 1.2 * fleck, 0.27 + 0.27 * old + 0.2 * fleck + 0.06 * brush, 1.0);
}
`,
};
