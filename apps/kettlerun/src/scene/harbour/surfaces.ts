/** Surfaces that only this level has: names start with `own_`, painted by `paint_own_...` in WGSL. */
import type { SurfaceSet } from "@vektor/shell/surfaces";

const wgsl = /* wgsl */ `
/** Granite, dressed with the point: grains of quartz, feldspar and mica, and what a hundred years of rain left on it. */
fn paint_own_granite(uv: vec2f, px: f32) -> Surf {
  let grain = worley(uv, vec2i(84), 1u);
  let fine = worley(uv, vec2i(170), 2u);
  let cloud = fbm(uv, vec2i(4), 5u, 3u);
  let run = fbm(uv + vec2f(0.0, 0.1 * cloud), vec2i(11, 2), 4u, 4u);
  let kind = grain.rand.z;
  var tint = vec3f(0.6, 0.59, 0.57) * (0.82 + 0.4 * grain.rand.x);
  tint = mix(tint, vec3f(0.86, 0.85, 0.82), step(0.74, kind));
  tint = mix(tint, vec3f(0.66, 0.5, 0.42), step(0.55, kind) * step(kind, 0.68) * 0.7);
  tint = mix(tint, vec3f(0.12, 0.12, 0.14), step(0.72, fine.rand.w) * (1.0 - smoothstep(0.25, 0.5, fine.f1)));
  tint *= 0.86 + 0.42 * cloud;
  tint = mix(tint, vec3f(0.2, 0.19, 0.16), smoothstep(0.05, 0.5, run) * 0.5);
  let peck = worley(uv, vec2i(34), 5u);
  let hole = 1.0 - smoothstep(0.1, 0.5, peck.f1);
  return Surf(tint, 0.45 + 0.4 * cloud, 7.0 * cloud - 4.0 * hole + 1.5 * grain.f1, 0.46 + 0.2 * cloud - 0.14 * step(0.74, kind), 1.0 - 0.25 * hole);
}

/** Setts in staggered rows, their heads worn round, grit and water in the joints. */
fn paint_own_setts(uv: vec2f, px: f32) -> Surf {
  let bent = vec2f(fbm(uv, vec2i(7), 3u, 10u), fbm(uv, vec2i(7), 3u, 11u));
  let p = (uv + 0.012 * bent) * vec2f(8.0, 12.0);
  let line = i32(floor(p.y));
  let x = p.x + 0.5 * f32(line & 1);
  let r = rand4(wrap(vec2i(i32(floor(x)), line), vec2i(8, 12)), 12u);
  let f = vec2f(fract(x), fract(p.y)) - 0.5;
  let q = abs(f + (r.xy - 0.5) * 0.05) / vec2f(0.47 - 0.03 * r.z, 0.45 - 0.03 * r.w);
  let far = pow(pow(q.x, 4.0) + pow(q.y, 4.0), 0.25);
  let head = 1.0 - smoothstep(0.84, 1.0, far + 0.05 * noise(uv, vec2i(70), 13u));
  let dome = head * (1.0 - 0.55 * far * far);
  let grit = noise(uv, vec2i(200), 14u);
  let speck = worley(uv, vec2i(110), 15u);
  var stone = mix(vec3f(0.5, 0.51, 0.54), vec3f(0.62, 0.55, 0.48), step(0.6, r.z));
  stone = mix(stone, vec3f(0.36, 0.36, 0.4), step(0.72, r.w));
  stone *= 0.75 + 0.4 * r.x + 0.1 * grit + 0.2 * speck.rand.x;
  let earth = vec3f(0.11, 0.1, 0.085) * (1.0 + 0.4 * grit);
  return Surf(mix(earth, stone, head), 0.1 + 0.8 * dome, 26.0 * dome + 3.0 * r.y * head + grit,
    mix(0.6, 0.3 + 0.12 * r.y + 0.05 * grit, head), mix(0.45, 1.0, head));
}
`;

export const surfaces: SurfaceSet | null = {
  layers: { own_granite: 3.4, own_setts: 5.2 },
  wgsl,
};
