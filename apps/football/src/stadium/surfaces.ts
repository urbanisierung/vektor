import type { SurfaceSet } from "../surfaces";

export const STADIUM: SurfaceSet = {
  layers: { concrete: 4 },
  wgsl: `
fn paint_concrete(uv: vec2f, px: f32) -> Surf {
  let clouds = fbm(uv, vec2i(5, 5), 5u, 11u) * 0.5 + 0.5;
  let pores = noise(uv, vec2i(220, 220), 5u) * 0.5 + 0.5;
  let tone = 0.75 + 0.3 * clouds;
  return Surf(vec3f(tone), clouds, 1.2 * pores, 0.8 + 0.1 * pores, 1.0);
}`,
};
