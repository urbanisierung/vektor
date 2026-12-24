import type { SurfaceSet } from "../surfaces";

export const PITCH: SurfaceSet = {
  layers: { turf: 1.2 },
  wgsl: `
/** Mown grass from above: five storeys of blades, each a bent stroke, the upper ones over the lower. */
fn paint_turf(uv: vec2f, px: f32) -> Surf {
  var top = 0.0;
  var tone = vec3f(0.16, 0.2, 0.13); // the thatch between them
  tone *= 0.7 + 0.6 * (noise(uv, vec2i(220), 5u) * 0.5 + 0.5);
  var crest = 0.0;
  let clump = fbm(uv, vec2i(14), 4u, 21u) * 0.5 + 0.5;
  for (var storey = 0u; storey < 5u; storey++) {
    let per = vec2i(74 + 6 * i32(storey));
    let mm = 1200.0 / f32(per.x);
    let p = uv * vec2f(per);
    let at = vec2i(floor(p));
    for (var y = -2; y <= 2; y++) {
      for (var x = -2; x <= 2; x++) {
        let cell = at + vec2i(x, y);
        let r = rand4(wrap(cell, per), 40u + storey);
        let q = rand4(wrap(cell, per), 80u + storey);
        let a = r.z * TAU;
        let dir = vec2f(cos(a), sin(a));
        let d = (p - vec2f(cell) - r.xy) * mm; // millimetres
        let len = 14.0 + 15.0 * r.w;
        let t = dot(d, dir) / len;
        if (t < 0.0 || t > 1.0) { continue; }
        let bend = (q.x - 0.5) * 9.0 * t * t;
        let off = dot(d, vec2f(-dir.y, dir.x)) - bend;
        let half = (1.1 + 0.8 * q.y) * (1.0 - pow(t, 3.0)) + 0.15;
        let over = cover(abs(off) - half, max(px, 0.4));
        let height = (0.2 * f32(storey) + 0.16 * q.z + 0.2) * (0.35 + 0.65 * sin(t * 2.6)) * (0.75 + 0.5 * clump);
        if (over > 0.4 && height > top) {
          top = height;
          let rib = 1.0 - 0.22 * exp(-off * off * 6.0);
          let shade = 0.32 + 0.68 * smoothstep(0.1, 0.95, height);
          var c = mix(vec3f(0.62, 0.72, 0.5), vec3f(0.95, 0.88, 0.8), q.w);
          if (r.x > 0.93) { c = vec3f(1.0, 0.86, 0.95); }
          tone = c * shade * rib * (0.75 + 0.35 * t);
          crest = off / half;
        }
      }
    }
  }
  return Surf(tone, clamp(top, 0.0, 1.0), 5.0 * top + 0.35 * crest, 0.8, 0.45 + 0.55 * top);
}`,
};
