import type { SurfaceSet } from "../surfaces";

export const PITCH: SurfaceSet = {
  layers: { turf: 2 },
  wgsl: `
fn paint_turf(uv: vec2f, px: f32) -> Surf {
  let blades = noise(uv, vec2i(180, 90), 3u) * 0.5 + 0.5;
  let clumps = fbm(uv, vec2i(9, 9), 4u, 7u) * 0.5 + 0.5;
  let tone = 0.62 + 0.5 * blades * clumps;
  return Surf(vec3f(tone, tone, tone * 0.9), blades, 14.0 * blades, 0.78, 0.7 + 0.3 * blades);
}`,
};
