/** Surfaces that only this level has: names start with `own_`, painted by `paint_own_...` in WGSL. */
import type { SurfaceSet } from "@vektor/shell/surfaces";

const wgsl = /* wgsl */ `
/** The moon, whole: seas, bright highlands, craters with rays. Its disc has the middle of the picture as its own. */
fn paint_own_moon(uv: vec2f, px: f32) -> Surf {
  let p = (uv - 0.5) * 2.0;
  let bend = vec2f(fbm(uv, vec2i(5), 5u, 1u), fbm(uv, vec2i(5), 5u, 2u));
  let q = uv + 0.05 * bend;
  let wide = fbm(q, vec2i(3), 5u, 3u);
  let fine = fbm(uv, vec2i(14), 5u, 4u);
  // Mostly on the upper left, as one knows it.
  let seas = smoothstep(-0.02, 0.2, wide + 0.16 * dot(p, vec2f(-0.55, 0.6)) + 0.05 * fine);
  var tint = mix(vec3f(0.95, 0.93, 0.88), vec3f(0.42, 0.45, 0.52), seas * 0.85);
  tint *= 0.92 + 0.3 * fine;
  let pits = worley(uv + 0.004 * bend, vec2i(13), 5u);
  let small = worley(uv, vec2i(34), 6u);
  let ring = smoothstep(0.1, 0.16, pits.f1) * (1.0 - smoothstep(0.17, 0.28, pits.f1)) * step(0.55, pits.rand.z);
  let floor_ = (1.0 - smoothstep(0.06, 0.14, pits.f1)) * step(0.55, pits.rand.z);
  tint *= 1.0 + 0.22 * ring - 0.2 * floor_ - 0.16 * (1.0 - smoothstep(0.1, 0.3, small.f1)) * step(0.6, small.rand.z);
  let c = p - vec2f(0.12, -0.62);
  let far = length(c);
  let around = atan2(c.y, c.x);
  let rays = smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(around * 9.0 + 3.0 * bend.x)) * exp(-far * 3.2);
  tint += vec3f(0.3, 0.3, 0.28) * (rays * 0.7 + exp(-far * far * 500.0));
  // Not quite full.
  tint *= mix(0.45, 1.0, smoothstep(-1.02, -0.45, p.x + 0.12 * p.y));
  return Surf(clamp(tint, vec3f(0.0), vec3f(1.0)), 0.5, 0.0, 1.0, 1.0);
}
`;

export const surfaces: SurfaceSet | null = { layers: { own_moon: 1 }, wgsl };
