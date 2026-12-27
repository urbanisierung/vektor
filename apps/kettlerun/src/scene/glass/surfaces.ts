/** Surfaces that only this level has: names start with `own_`, painted by `paint_own_...` in WGSL. */
import type { SurfaceSet } from "@vektor/shell/surfaces";

/** Both are laid on by the mesh's own UVs: u across the leaf, the rib in the middle, v from its tip (0) to its foot. */
const wgsl = /* wgsl */ `
/** A thick tropical leaf: a pale rib, side veins that bend to the tip, blisters between them. */
fn paint_own_leaf(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.006 * vec2f(fbm(uv, vec2i(4), 3u, 900u), fbm(uv, vec2i(4), 3u, 901u));
  let x = abs(w.x - 0.5) * 2.0;
  let side = step(0.5, w.x);
  let run = w.y * 11.0 - 2.1 * pow(x, 0.8) + 0.5 * side;
  let f = abs(fract(run) - 0.5) * 2.0;
  let vein = smoothstep(0.86, 0.985, f) * (1.0 - 0.6 * x);
  let small = abs(fract(x * 13.0 + 0.7 * noise(uv, vec2i(9), 902u)) - 0.5) * 2.0;
  let net = smoothstep(0.8, 1.0, small) * 0.35;
  let rib = 1.0 - smoothstep(0.012, 0.045 * (1.15 - uv.y) + 0.014, x);
  let cloud = fbm(uv, vec2i(3), 5u, 903u);
  let grit = noise(uv, vec2i(150), 904u);
  let speck = worley(uv, vec2i(17), 905u);
  let spot = (1.0 - smoothstep(0.08, 0.2, speck.f1)) * step(0.86, speck.rand.z);
  var tint = vec3f(0.5, 0.56, 0.48) * (1.0 + 0.3 * cloud + 0.07 * grit);
  tint += vec3f(0.07, 0.08, 0.04) * (1.0 - f);
  tint = mix(tint, vec3f(0.95, 0.94, 0.9), max(vein * 0.55, net * 0.18));
  tint = mix(tint, vec3f(1.0, 0.98, 0.9), rib * 0.85);
  tint = mix(tint, vec3f(0.75, 0.42, 0.2), spot * 0.5);
  let edge = smoothstep(0.94, 1.0, x);
  tint = mix(tint, vec3f(0.85, 0.78, 0.5), edge * 0.5);
  let puff = 1.0 - f * f;
  return Surf(tint, 0.8, 9.0 * puff - 3.0 * vein + 9.0 * rib - 1.4 * net + 1.6 * cloud, 0.36 + 0.12 * cloud + 0.1 * vein, 1.0 - 0.25 * vein);
}

/** A feather of narrow leaflets on both sides of a stalk; nothing between them. */
fn paint_own_pinna(uv: vec2f, px: f32) -> Surf {
  let n = 24.0;
  let x = abs(uv.x - 0.5) * 2.0;
  let side = step(0.5, uv.x);
  let slant = uv.y * n - 3.4 * x - 1.1 * x * x + 0.5 * side;
  let row = floor(slant);
  let r = rand4(wrap(vec2i(i32(row), i32(side)), vec2i(24, 2)), 910u);
  let f = abs(fract(slant) - 0.5 + 0.1 * (r.x - 0.5)) * 2.0;
  let long = 0.86 + 0.13 * r.y;
  let t = clamp(x / long, 0.0, 1.0);
  let wide = 0.93 * pow(max(1.0 - pow(t, 2.4), 0.0), 0.8) * smoothstep(-0.12, 0.2, t);
  let leaf = smoothstep(0.0, 0.16, wide - f) * step(x, long);
  let stalk = 1.0 - smoothstep(0.02, 0.034, x);
  let here = max(leaf, stalk);
  let rib = 1.0 - smoothstep(0.0, 0.16, f);
  let cloud = fbm(uv, vec2i(4), 4u, 911u);
  var tint = vec3f(0.62, 0.66, 0.56) * (0.86 + 0.3 * r.z + 0.25 * cloud);
  tint = mix(tint, vec3f(0.95, 0.95, 0.85), 0.35 * rib * (1.0 - t));
  tint = mix(tint, vec3f(0.9, 0.78, 0.5), 0.55 * smoothstep(0.75, 1.0, t) * r.w);
  tint = mix(tint, vec3f(0.8, 0.72, 0.42), stalk);
  return Surf(tint, here, 7.0 * (1.0 - f) * leaf + 8.0 * stalk, 0.46 + 0.1 * cloud, 0.75 + 0.25 * t);
}
`;

export const surfaces: SurfaceSet | null = { layers: { own_leaf: 1, own_pinna: 1 }, wgsl };
