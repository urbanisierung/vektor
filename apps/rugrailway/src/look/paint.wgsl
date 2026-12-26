// The stuffs of a child's room. surface.wgsl of the shell is prepended. A unit is ten centimetres, so 10 "mm" here are one.

fn sat(x: f32) -> f32 {
  return clamp(x, 0.0, 1.0);
}
fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Year rings of a board: x how far through a ring, y pores, z fine fibre. Grain runs along u. */
fn grain(q: vec2f, uv: vec2f, wide: f32, seed: u32) -> vec3f {
  let w = warp2(q, 4, seed);
  let depth = 0.35 + 0.5 * noise(q, vec2i(2, 2), seed + 3u);
  let off = (uv.y - 0.5) * wide + w.x * 0.35 + 0.25 * noise(q, vec2i(2, 3), seed + 5u);
  let rad = sqrt(off * off + depth * depth) * 9.0 + 0.4 * w.y;
  let ring = fract(rad);
  let late = smoothstep(0.35, 0.85, ring) * (1.0 - smoothstep(0.92, 1.0, ring));
  let pore = smoothstep(0.15, 0.5, noise(uv, vec2i(40, 420), seed + 7u)) * (1.0 - late);
  let fine = noise(uv + vec2f(0.0, 0.01 * w.x), vec2i(5, 380), seed + 9u);
  return vec3f(late, pore, fine);
}

fn paint_floor(uv: vec2f, px: f32) -> Surf {
  // Boards of 15 cm, 8 in a repeat, their ends staggered.
  let row = i32(floor(uv.y * 8.0));
  let rr = rand4(wrap(vec2i(row, 0), vec2i(8, 1)), 1u);
  let along = uv.x + rr.x;
  let r = rand4(wrap(vec2i(i32(floor(along)), row), vec2i(1, 8)), 2u);
  let v = fract(uv.y * 8.0);
  let g = grain(uv + r.xy, vec2f(uv.x, v), 2.2, 20u + u32(r.z * 200.0));
  var colour = vec3f(0.8 + 0.28 * (r.x - 0.5)) * mix(vec3f(1.0, 0.98, 0.95), vec3f(1.06, 0.97, 0.85), r.y);
  colour *= mix(vec3f(1.0), vec3f(0.74, 0.66, 0.56), g.x * 0.8);
  colour *= 1.0 - 0.22 * g.y + 0.07 * g.z;
  colour *= 1.0 + 0.14 * fbm(uv, vec2i(3, 5), 4u, 30u);
  let edge = min(v, 1.0 - v) * 1500.0;
  let butt = min(fract(along), 1.0 - fract(along)) * 12000.0;
  let gap = max(cover(edge - 9.0, px), cover(butt - 9.0, px));
  colour = mix(colour, vec3f(0.14, 0.1, 0.07), gap * 0.9);
  let scr = scratches(uv, 14, 5.0, px, 12.0, 31u);
  let rough = 0.36 + 0.1 * g.y + 0.1 * fbm(uv, vec2i(4, 4), 4u, 32u) + 0.14 * scr + 0.4 * gap;
  return Surf(colour, 0.6, -14.0 * gap - 1.2 * g.y + 1.5 * g.x + 2.0 * noise(uv, vec2i(3, 60), 33u), rough, 1.0 - 0.4 * gap);
}

fn paint_beech(uv: vec2f, px: f32) -> Surf {
  let g = grain(uv, uv, 1.3, 40u);
  // Short dark flecks: that is how one knows beech.
  let c = worley(vec2f(uv.x, uv.y) + 0.004 * warp2(uv, 9, 41u), vec2i(34, 150), 42u);
  let fleck = (1.0 - smoothstep(0.12, 0.34, c.f1)) * step(c.rand.z, 0.6);
  var colour = vec3f(0.93 + 0.1 * fbm(uv, vec2i(2, 7), 4u, 43u));
  colour *= mix(vec3f(1.0), vec3f(0.88, 0.8, 0.7), g.x * 0.7);
  colour *= mix(vec3f(1.0), vec3f(0.78, 0.68, 0.58), fleck * 0.6);
  colour *= 1.0 + 0.05 * g.z;
  // Dents from being played with.
  let d = worley(uv, vec2i(7, 7), 44u);
  let dent = (1.0 - smoothstep(0.04, 0.16, d.f1)) * step(d.rand.z, 0.35);
  let scr = scratches(uv, 6, 3.0, px, 2.4, 45u);
  colour *= 1.0 - 0.12 * dent - 0.1 * scr;
  let rough = 0.46 + 0.08 * fleck + 0.06 * g.z + 0.1 * fbm(uv, vec2i(3, 3), 3u, 46u) + 0.1 * scr;
  return Surf(colour, 0.6, 0.8 * g.x - 1.0 * fleck - 7.0 * dent - 2.0 * scr, rough, 1.0);
}

fn paint_enamel(uv: vec2f, px: f32) -> Surf {
  // Paint on wood: the grain shows a little, at some places it is rubbed off.
  let g = grain(uv, uv, 1.1, 60u);
  let brush = noise(uv + 0.01 * warp2(uv, 5, 61u), vec2i(4, 90), 62u);
  let c = worley(uv + 0.03 * warp2(uv, 14, 63u), vec2i(6, 6), 64u);
  let worn = cover((c.f1 - 0.1 * c.rand.w) * 500.0, px + 8.0) * step(c.rand.z, 0.3);
  let scr = scratches(uv, 6, 3.0, px, 3.0, 65u);
  var colour = vec3f(0.94 + 0.06 * fbm(uv, vec2i(3, 3), 4u, 66u) + 0.02 * brush);
  colour = mix(colour, vec3f(1.0, 0.93, 0.8), max(worn * 0.55, scr * 0.3));
  let rough = 0.3 + 0.06 * brush + 0.05 * g.y + 0.3 * worn + 0.12 * scr;
  return Surf(colour, 0.6, 1.6 * brush + 1.2 * g.x - 5.0 * worn - 2.0 * scr, rough, 1.0);
}

fn paint_wool(uv: vec2f, px: f32) -> Surf {
  // Knitted: columns of V, each leg a twisted yarn.
  let n = vec2f(12.0, 16.0);
  let w = uv + 0.004 * warp2(uv, 8, 80u);
  let p = w * n;
  let side = abs(fract(p.x) - 0.5) * 2.0; // 0 in the middle of the column
  let y = p.y - 0.75 * side;
  let row = floor(y);
  let t = fract(y) - 0.5;
  let leg = 1.0 - pow(abs(t) * 1.75, 2.0);
  let edge = 1.0 - pow(abs(side - 0.5) * 1.9, 4.0);
  let body = sat(leg) * sat(edge);
  let twist = sin((t * 1.5 + side * 3.0) * 7.0 + 6.0 * noise(uv, vec2i(16, 16), 81u));
  let fuzz = noise(uv, vec2i(300, 300), 82u) + 0.6 * noise(uv, vec2i(140, 140), 83u);
  let r = rand4(wrap(vec2i(i32(floor(p.x)), i32(row)), vec2i(12, 16)), 84u);
  let tone = 0.42 + 0.5 * sqrt(sat(body)) + 0.05 * twist * body + 0.1 * fuzz + 0.06 * (r.x - 0.5);
  return Surf(vec3f(tone), 0.5, 46.0 * sqrt(sat(body)) + 5.0 * twist * body + 5.0 * fuzz, 0.96, 0.5 + 0.5 * sat(body));
}

fn paint_linen(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.0025 * warp2(uv, 20, 100u);
  let p = w * 110.0;
  let i = vec2i(floor(p));
  let f = fract(p);
  let over = ((i.x + i.y) & 1) == 0;
  let across = select(f.x, f.y, over) - 0.5;
  let thread = sqrt(max(1.0 - 3.6 * across * across, 0.0));
  let yarn = select(noise(w, vec2i(110, 6), 101u), noise(w, vec2i(6, 110), 102u), over);
  let slub = noise(w, vec2i(9, 70), 103u) + noise(w, vec2i(70, 9), 104u);
  let tone = 0.72 + 0.2 * thread + 0.16 * yarn + 0.07 * slub + 0.06 * fbm(uv, vec2i(3, 3), 4u, 105u);
  return Surf(vec3f(tone), 0.5, 4.0 * thread + 3.0 * yarn + 2.0 * slub, 0.92, sat(0.75 + 0.25 * thread));
}

fn star(p: vec2f) -> f32 {
  // Five points: distance from the outline, below 0 inside.
  let a = atan2(p.x, p.y);
  let s = abs(fract(a / TAU * 5.0 + 0.5) - 0.5) * 2.0;
  return length(p) - mix(1.0, 0.45, s);
}

fn paint_wall(uv: vec2f, px: f32) -> Surf {
  // Paper with small stars, printed with a little gold in the grey.
  let n = 4;
  let p = uv * f32(n);
  let i = vec2i(floor(p));
  var ink = 0.0;
  for (var k = 0; k < 2; k++) {
    let o = f32(k) * 0.5;
    let q = p + o;
    let r = rand4(wrap(vec2i(floor(q)), vec2i(n)), 120u + u32(k));
    let at = fract(q) - 0.5 - 0.14 * (r.xy - 0.5);
    let a = r.z * 1.2;
    let turned = vec2f(at.x * cos(a) - at.y * sin(a), at.x * sin(a) + at.y * cos(a));
    let size = 0.06 + 0.035 * r.w;
    ink = max(ink, cover(star(turned / size) * size * 8000.0 / f32(n), px));
  }
  let pulp = noise(uv, vec2i(200, 200), 122u) + noise(uv, vec2i(420, 90), 123u);
  let tone = 0.93 + 0.03 * fbm(uv, vec2i(3, 3), 4u, 124u) + 0.02 * pulp;
  let colour = mix(vec3f(tone), vec3f(1.0, 0.97, 0.88), ink * 0.85);
  return Surf(colour, 0.5, 1.6 * pulp + 3.0 * ink, 0.86 - 0.3 * ink, 1.0);
}

fn paint_plaster(uv: vec2f, px: f32) -> Surf {
  let pim = worley(uv + 0.002 * warp2(uv, 60, 140u), vec2i(260, 260), 141u);
  let bumps = max(0.0, 1.0 - pim.f1 * 1.5) * pim.rand.z;
  let tone = 0.92 + 0.05 * fbm(uv, vec2i(3, 3), 5u, 142u) + 0.02 * bumps;
  return Surf(vec3f(tone), 0.5, 6.0 * bumps + 8.0 * fbm(uv, vec2i(7, 7), 3u, 143u), 0.88, 1.0);
}

fn paint_pages(uv: vec2f, px: f32) -> Surf {
  // A block of paper seen from its edge: v goes through the sheets.
  let lines = noise(uv, vec2i(3, 260), 160u) + 0.7 * noise(uv, vec2i(7, 480), 161u);
  let tone = 0.84 + 0.13 * lines + 0.05 * fbm(uv, vec2i(3, 2), 4u, 162u);
  return Surf(vec3f(tone) * vec3f(1.0, 0.97, 0.9), 0.5, 8.0 * lines, 0.9, 0.9);
}

fn finish_rug(uv: vec2f, px: f32, picture: vec4f) -> Surf {
  // Tufts in rows, trodden here and there.
  let c = worley(uv + 0.002 * warp2(uv, 30, 180u), vec2i(300, 214), 181u);
  let tuft = 1.0 - smoothstep(0.0, 0.75, c.f1);
  let lie = fbm(uv, vec2i(6, 5), 5u, 182u);
  let tone = 0.62 + 0.5 * tuft + 0.2 * (c.rand.x - 0.5) + 0.24 * lie;
  return Surf(picture.rgb * tone, 0.5, 60.0 * tuft + 20.0 * lie, 0.97, 0.55 + 0.45 * tuft);
}
