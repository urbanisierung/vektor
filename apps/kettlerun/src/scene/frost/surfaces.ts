/** Surfaces that only this level has: names start with `own_`, painted by `paint_own_...` in WGSL. */
import type { SurfaceSet } from "@vektor/shell/surfaces";

const wgsl = /* wgsl */ `
/** Snow that has lain for a day: soft hollows, a crust that wind has rubbed, flakes that still glitter. */
fn paint_own_snow(uv: vec2f, px: f32) -> Surf {
  let soft = fbm(uv, vec2i(3), 4u, 1u);
  let drift = fbm(uv + 0.05 * vec2f(soft, -soft), vec2i(9, 6), 4u, 2u);
  let grain = noise(uv, vec2i(120), 3u) + 0.6 * noise(uv, vec2i(230), 4u);
  let flake = worley(uv, vec2i(96), 5u);
  let spark = step(0.86, flake.rand.z) * (1.0 - smoothstep(0.12, 0.34, flake.f1));
  let clod = worley(uv + 0.02 * vec2f(drift, soft), vec2i(15), 6u);
  let lump = (1.0 - smoothstep(0.08, 0.36, clod.f1)) * step(0.7, clod.rand.w);
  let deep = 0.5 + 0.5 * soft + 0.35 * drift;
  var tint = mix(vec3f(0.78, 0.86, 0.96), vec3f(0.97, 0.98, 1.0), sat01(deep));
  tint *= 0.96 + 0.05 * grain;
  return Surf(tint, 0.5, 20.0 * soft + 13.0 * drift + 1.7 * grain + 6.0 * lump, 0.78 - 0.5 * spark, 1.0);
}
fn sat01(x: f32) -> f32 {
  return clamp(x, 0.0, 1.0);
}

/** One net of cracks: how much of the pixel is crack, thin and torn. */
fn rift(uv: vec2f, per: i32, wide: f32, seed: u32) -> f32 {
  let bent = uv + 0.05 * vec2f(fbm(uv, vec2i(5), 4u, seed + 1u), fbm(uv, vec2i(5), 4u, seed + 2u));
  let c = worley(bent, vec2i(per), seed);
  let torn = smoothstep(-0.12, 0.2, fbm(uv, vec2i(4), 3u, seed + 3u));
  return (1.0 - smoothstep(0.0, wide, c.f2 - c.f1)) * torn;
}

/** Clear ice, sawn and polished: deep blue, white cracks with a veil beside them, strings of bubbles, lines of skates. */
fn paint_own_ice(uv: vec2f, px: f32) -> Surf {
  let depth = fbm(uv, vec2i(2), 5u, 20u);
  let milk = smoothstep(0.02, 0.5, fbm(uv + 0.06 * vec2f(depth, depth), vec2i(4, 3), 5u, 21u));
  let big = rift(uv, 3, 0.035, 22u);
  let veil = rift(uv, 3, 0.3, 22u);
  let small = rift(uv, 9, 0.05, 27u);
  var tint = mix(vec3f(0.12, 0.36, 0.55), vec3f(0.3, 0.62, 0.8), sat01(0.5 + 0.9 * depth));
  tint = mix(tint, vec3f(0.62, 0.84, 0.94), 0.55 * milk + 0.28 * veil);
  // Bubbles froze on their way up: rings with a bright side.
  let w = worley(uv + 0.004 * vec2f(depth, 0.0), vec2i(26, 20), 32u);
  let r = 0.1 + 0.2 * w.rand.w;
  let has = step(0.74, w.rand.z);
  let ring = has * (1.0 - smoothstep(0.0, 0.07, abs(w.f1 - r)));
  let inner = has * (1.0 - smoothstep(r - 0.02, r, w.f1));
  tint = mix(tint, vec3f(0.8, 0.94, 1.0), 0.65 * ring + 0.22 * inner);
  let f = worley(uv, vec2i(74, 60), 33u);
  tint = mix(tint, vec3f(0.85, 0.96, 1.0), 0.7 * step(0.8, f.rand.z) * (1.0 - smoothstep(0.1, 0.26, f.f1)));
  tint = mix(tint, vec3f(0.93, 0.98, 1.0), 0.9 * big + 0.6 * small);
  let cut = scratches(uv, 5, 3.0, px, 3.6, 34u);
  tint = mix(tint, vec3f(0.85, 0.95, 1.0), 0.5 * cut);
  return Surf(tint, 0.6, 3.0 * depth - 2.0 * big - 0.8 * cut, 0.07 + 0.3 * cut + 0.16 * milk + 0.25 * big, 1.0);
}
`;

export const surfaces: SurfaceSet | null = {
  layers: { own_snow: 4.6, own_ice: 5.4 },
  wgsl,
};
