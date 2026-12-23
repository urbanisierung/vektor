// Cloth, leather, skin and hair. Tints are multiplied by the material's colour, so they stay near 1.

/** Over-and-under of a plain weave: height 0..1 and which thread is on top (0 along u, 1 along v). */
fn cl_weave(uv: vec2f, per: i32, seed: u32) -> vec3f {
  let p = uv * f32(per);
  let i = vec2i(floor(p));
  let f = fract(p) - 0.5;
  let up = f32((i.x + i.y) & 1);
  let along = select(f.x, f.y, up > 0.5);
  let across = select(f.y, f.x, up > 0.5);
  let thread = select(vec2i(wrap(i, vec2i(per)).y, 1), vec2i(wrap(i, vec2i(per)).x, 2), up > 0.5);
  let own = rand4(thread, seed).x;
  let wide = 0.36 + 0.12 * own;
  let h = sqrt(max(1.0 - (across / wide) * (across / wide), 0.0)) * (0.55 + 0.45 * cos(along * 3.14159));
  return vec3f(h, up, own);
}

/** Creases that cross each other, thin and sharp: 0 none, 1 on the fold. */
fn cl_creases(uv: vec2f, per: i32, seed: u32) -> f32 {
  let bend = 0.02 * vec2f(noise(uv, vec2i(per), seed + 5u), noise(uv, vec2i(per), seed + 6u));
  let c = worley(uv + bend, vec2i(per), seed);
  let gate = smoothstep(-0.1, 0.5, noise(uv, vec2i(per / 2 + 1), seed + 9u));
  return (1.0 - smoothstep(0.0, 0.09, c.f2 - c.f1)) * gate;
}

/** Waxed cotton: tight weave under wax that has cracked pale along the creases. */
fn paint_waxed(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3), 4u, 300u);
  let mid = fbm(uv, vec2i(17), 3u, 305u);
  let w = cl_weave(uv, 220, 310u);
  let fold = max(0.3 * cl_creases(uv, 9, 315u), 0.4 * cl_creases(uv, 23, 330u)) * smoothstep(-0.1, 0.4, noise(uv, vec2i(4), 333u));
  let rubbed = smoothstep(0.05, 0.5, mid + 0.4 * big);
  var tone = 0.86 + 0.16 * big + 0.1 * mid + 0.06 * (w.x - 0.5);
  tone += 0.28 * fold * (0.4 + 0.6 * rubbed);
  let warm = mix(vec3f(0.96, 1.0, 1.02), vec3f(1.05, 1.0, 0.92), clamp(0.5 + big, 0.0, 1.0));
  let rough = 0.6 + 0.2 * rubbed + 0.16 * fold - 0.1 * big;
  return Surf(tone * warm, 0.5, 0.1 * w.x + 0.5 * mid + 0.7 * fold + 1.2 * big, rough, 1.0 - 0.12 * (1.0 - w.x));
}

/** Woollen twill with fuzz on it. */
fn paint_wool(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(4), 3u, 340u);
  let p = uv * 96.0;
  let row = vec2f(p.x + 0.12 * noise(uv, vec2i(60), 341u), p.y);
  let diagonal = fract((row.x + row.y) * 0.5) - 0.5;
  let yarn = fract(row.y) - 0.5;
  let rib = 1.0 - 4.0 * diagonal * diagonal;
  let h = rib * (0.7 + 0.3 * (1.0 - 4.0 * yarn * yarn));
  let fuzz = noise(uv, vec2i(170, 230), 344u) * 0.5 + noise(uv, vec2i(240, 90), 345u) * 0.5;
  let fleck = rand4(wrap(vec2i(floor(p)), vec2i(96)), 346u);
  let tone = 0.62 + 0.3 * h + 0.16 * big + 0.14 * fuzz + 0.16 * (fleck.x - 0.5);
  let tint = mix(vec3f(1.0), vec3f(1.08, 1.0, 0.88), fleck.y * 0.6);
  return Surf(tone * tint, 0.5, 0.35 * h + 0.25 * fuzz, 0.95, 0.72 + 0.28 * h);
}

/** Linen: plain weave with thick places in the thread. */
fn paint_linen(uv: vec2f, px: f32) -> Surf {
  let w = cl_weave(uv, 130, 350u);
  let slub = max(noise(uv, vec2i(6, 130), 352u) * (1.0 - w.y), noise(uv, vec2i(130, 6), 353u) * w.y);
  let big = fbm(uv, vec2i(3), 4u, 354u);
  let crease = cl_creases(uv, 5, 355u);
  let tone = 0.8 + 0.18 * w.x + 0.1 * (w.z - 0.5) + 0.12 * slub + 0.08 * big;
  return Surf(vec3f(tone, tone * 0.99, tone * 0.96), 0.5, 0.22 * w.x + 0.15 * slub + 0.5 * crease + 0.8 * big,
    0.88, 0.75 + 0.25 * w.x);
}

/** Knitted: columns of stitches, each a V. */
fn paint_knit(uv: vec2f, px: f32) -> Surf {
  let p = uv * vec2f(34.0, 44.0);
  let x = fract(p.x) - 0.5;
  let side = abs(x);
  let y = fract(p.y + side * 1.15) - 0.5;
  let across = (side - 0.25) / 0.25;
  let round = sqrt(max(1.0 - across * across, 0.0));
  let h = round * sqrt(max(1.0 - y * y * 3.2, 0.0));
  let cell = rand4(wrap(vec2i(floor(p)), vec2i(34, 44)), 360u);
  let fibre = noise(uv, vec2i(210), 361u) * 0.5 + noise(uv, vec2i(130), 362u) * 0.5;
  let big = fbm(uv, vec2i(4), 3u, 363u);
  let tone = 0.42 + 0.5 * h + 0.14 * fibre + 0.1 * (cell.x - 0.5) + 0.12 * big;
  return Surf(vec3f(tone), 0.5, 1.5 * h + 0.3 * fibre, 0.96, 0.45 + 0.55 * h);
}

/** Pressed felt, dusty and rubbed. */
fn paint_felt(uv: vec2f, px: f32) -> Surf {
  let hair = noise(uv, vec2i(190, 70), 370u) + noise(uv, vec2i(80, 210), 371u) + noise(uv, vec2i(230), 372u);
  let big = fbm(uv, vec2i(3), 5u, 373u);
  let dust = smoothstep(0.05, 0.6, fbm(uv, vec2i(7), 4u, 378u));
  let tone = 0.86 + 0.07 * hair + 0.18 * big;
  let tint = mix(vec3f(1.0), vec3f(1.32, 1.24, 1.1), 0.4 * dust);
  return Surf(tone * tint * 0.85, 0.5, 0.16 * hair + 0.5 * big, 0.97, 1.0);
}

/** Leather: grain, creases, scuffs that show the raw hide. */
fn paint_leather(uv: vec2f, px: f32) -> Surf {
  let bend = 0.006 * vec2f(noise(uv, vec2i(40), 380u), noise(uv, vec2i(40), 381u));
  let g = worley(uv + bend, vec2i(120), 382u);
  let grain = smoothstep(0.0, 0.35, g.f2 - g.f1);
  let fold = cl_creases(uv, 9, 384u);
  let big = fbm(uv, vec2i(3), 4u, 386u);
  let worn = smoothstep(0.1, 0.55, fbm(uv, vec2i(6), 4u, 390u));
  let scuff = scratches(uv, 14, 0.25, px, 0.3, 394u);
  let tone = 0.74 + 0.16 * grain + 0.2 * big + 0.34 * worn - 0.22 * fold + 0.3 * scuff;
  let tint = mix(vec3f(1.0, 0.98, 0.95), vec3f(1.1, 1.0, 0.86), worn);
  let rough = 0.42 + 0.26 * worn + 0.12 * (1.0 - grain) + 0.2 * scuff - 0.08 * big;
  return Surf(tone * tint, 0.5, 0.18 * grain - 0.8 * fold + 0.8 * big - 0.15 * scuff, rough, 0.8 + 0.2 * grain);
}

/** Hands and necks: fine lines and pores, blood under it. */
fn paint_skin(uv: vec2f, px: f32) -> Surf {
  let g = worley(uv + 0.004 * vec2f(noise(uv, vec2i(50), 400u), noise(uv, vec2i(50), 401u)), vec2i(110), 402u);
  let line = smoothstep(0.0, 0.3, g.f2 - g.f1);
  let blotch = fbm(uv, vec2i(4), 4u, 403u);
  let tone = 0.93 + 0.05 * line + 0.06 * blotch;
  let red = vec3f(1.0, 1.0 - 0.12 * blotch, 1.0 - 0.14 * blotch);
  return Surf(tone * red, 0.5, 0.05 * line, 0.52 + 0.06 * blotch, 0.93 + 0.07 * line);
}

/** Hair: strands run along v. */
fn paint_hair(uv: vec2f, px: f32) -> Surf {
  let sway = 0.03 * noise(uv, vec2i(3, 2), 410u) + 0.008 * noise(uv, vec2i(12, 5), 411u);
  let q = vec2f(uv.x + sway, uv.y);
  let fine = noise(q, vec2i(230, 2), 412u);
  let mid = noise(q, vec2i(70, 1), 413u);
  let lock = noise(q, vec2i(16, 1), 414u);
  let tone = 0.68 + 0.3 * fine + 0.24 * mid + 0.2 * lock;
  return Surf(max(tone, 0.12) * mix(vec3f(1.0), vec3f(1.15, 1.0, 0.8), clamp(0.5 + mid, 0.0, 1.0)), 0.5,
    0.35 * fine + 0.6 * mid + 1.4 * lock, 0.46 + 0.1 * fine, clamp(0.75 + 0.5 * lock + 0.3 * mid, 0.3, 1.0));
}

/** Brass and bronze that hands have polished; the green sits where they do not reach. */
fn paint_brass(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(4), 5u, 420u);
  let spot = smoothstep(0.1, 0.5, fbm(uv, vec2i(9), 4u, 426u));
  let mark = scratches(uv, 22, 0.12, px, 0.2, 430u);
  let tint = mix(vec3f(1.0), vec3f(0.42, 0.6, 0.62), 0.7 * spot) * (0.86 + 0.2 * big + 0.2 * mark);
  return Surf(tint, 0.5, 0.2 * big - 0.05 * mark + 0.15 * spot, 0.3 + 0.35 * spot + 0.12 * big + 0.1 * mark, 1.0);
}

/** Ash wood of handles, the grain along v, dark where it is held. */
fn paint_handle(uv: vec2f, px: f32) -> Surf {
  let q = vec2f(uv.x + 0.012 * noise(uv, vec2i(3, 2), 440u), uv.y);
  let ring = noise(q, vec2i(36, 1), 441u);
  let pore = smoothstep(0.35, 0.7, noise(q, vec2i(170, 7), 442u));
  let big = fbm(uv, vec2i(2, 3), 3u, 443u);
  let tone = 0.8 + 0.2 * ring + 0.2 * big - 0.3 * pore;
  return Surf(tone * vec3f(1.0, 0.96, 0.9), 0.5, 0.15 * ring - 0.2 * pore, 0.55 + 0.12 * pore, 1.0 - 0.2 * pore);
}

/** Rime over whatever is under it: feathers of ice with bare places between them. */
fn paint_rime(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv + 0.01 * vec2f(noise(uv, vec2i(30), 450u), noise(uv, vec2i(30), 451u)), vec2i(26), 452u);
  let a = atan2(c.d.y, c.d.x) + c.rand.z * TAU;
  let star = pow(abs(cos(a * 3.0)), 6.0) * (1.0 - smoothstep(0.1, 0.8, c.f1));
  let grain = noise(uv, vec2i(150), 455u) * 0.5 + noise(uv, vec2i(240), 456u) * 0.5;
  let cloud = fbm(uv, vec2i(4), 4u, 457u);
  let ice = clamp(0.5 + 0.55 * star + 0.5 * cloud + 0.35 * grain, 0.0, 1.0);
  return Surf(mix(vec3f(0.34, 0.36, 0.4), vec3f(0.92, 0.97, 1.0), ice), 0.5, 0.6 * ice + 0.4 * grain,
    mix(0.75, 0.42, ice), 0.7 + 0.3 * ice);
}

/** Distance to a stroke from a to b. */
fn cl_line(p: vec2f, a: vec2f, b: vec2f) -> f32 {
  let d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0));
}

/**
 * A face as `paint` in head.ts unrolls it. Millimetres on a plane in front of the eyes: x to the right,
 * y up from between them. `age` 0 smooth .. 1 weathered, `man` 0 .. 1 stubble and heavier brows.
 */
fn cl_face(uv: vec2f, age: f32, man: f32) -> Surf {
  let side = 2.0 * uv.x - 1.0;
  let az = sign(side) * (1.0 - sqrt(1.0 - abs(side))) * 3.14159265;
  let el = (uv.y - 0.5) * 3.14159265;
  let d = vec3f(sin(az) * cos(el), sin(el), cos(az) * cos(el));
  let ahead = smoothstep(0.1, 0.35, d.z);
  let q = 92.0 * d.xy / max(d.z, 0.1);
  let p = vec2f(abs(q.x), q.y);
  let blotch = fbm(uv, vec2i(9), 4u, 500u);
  let wide = fbm(uv, vec2i(4), 3u, 505u);
  let pores = worley(uv, vec2i(190), 510u);
  let pore = smoothstep(0.0, 0.45, pores.f1);
  var tint = vec3f(0.95 + 0.05 * wide);
  var relief = 0.05 * pore;
  var rough = 0.5 + 0.06 * blotch;

  // Blood: cheeks, nose, chin, ears; a little yellow on the forehead.
  let cheek = exp(-dot((p - vec2f(43.0, -24.0)) / vec2f(17.0, 13.0), (p - vec2f(43.0, -24.0)) / vec2f(17.0, 13.0)));
  let nose = exp(-dot((p - vec2f(0.0, -33.0)) / vec2f(12.0, 9.0), (p - vec2f(0.0, -33.0)) / vec2f(12.0, 9.0)));
  let chin = exp(-dot((p - vec2f(0.0, -87.0)) / vec2f(18.0, 10.0), (p - vec2f(0.0, -87.0)) / vec2f(18.0, 10.0)));
  let red = clamp((0.55 * cheek + 0.5 * nose + 0.25 * chin) * (1.0 + 0.9 * blotch) + 0.12 * blotch * (1.0 + age), 0.0, 1.0) * ahead;
  tint *= mix(vec3f(1.0), vec3f(1.0, 0.68, 0.62), red);
  // Round the eyes the skin is thin and dark.
  let e = (p - vec2f(39.0, -1.0)) / vec2f(23.0, 13.0);
  let hollow = exp(-dot(e, e)) * ahead;
  tint *= mix(vec3f(1.0), vec3f(0.76, 0.68, 0.7), hollow * (0.6 + 0.35 * age));

  // Freckles where the sun gets to; spots with age.
  let f = worley(uv + 0.003 * vec2f(noise(uv, vec2i(80), 515u), noise(uv, vec2i(80), 516u)), vec2i(85), 517u);
  let patch_ = clamp(cheek + 1.2 * nose + 0.25, 0.0, 1.0);
  let freckle = (1.0 - smoothstep(0.1, 0.3, f.f1)) * step(f.rand.z, 0.42 * patch_) * ahead;
  tint *= mix(vec3f(1.0), vec3f(0.74, 0.56, 0.44), freckle * (0.55 - 0.2 * man));

  // Lips.
  let mouth = -65.3;
  let cy = q.y - mouth;
  let half_ = 24.0;
  let x = clamp(p.x / half_, 0.0, 1.0);
  let top = (6.4 - 1.6 * exp(-pow(p.x / 3.2, 2.0))) * pow(1.0 - x * x, 0.75);
  let low = -8.4 * pow(1.0 - x * x, 0.65);
  let soft = 1.2;
  let lip = smoothstep(low - soft, low + soft, cy) * (1.0 - smoothstep(top - soft, top + soft, cy)) * (1.0 - smoothstep(0.93, 1.0, x)) * ahead;
  let chap = noise(uv, vec2i(260, 26), 520u);
  tint = mix(tint, tint * vec3f(0.84, 0.48, 0.46) * (1.0 + 0.08 * chap), lip * (0.85 - 0.35 * man - 0.25 * age));
  rough -= 0.14 * lip;
  relief += 0.1 * chap * lip;
  let gap = (1.0 - smoothstep(0.5, 1.7, abs(cy + 0.5 - 1.2 * x * x))) * (1.0 - smoothstep(0.9, 1.08, p.x / half_)) * ahead;
  tint *= mix(vec3f(1.0), vec3f(0.3, 0.17, 0.17), gap);

  // Lashes: a dark edge along the slit, heavier above and outside.
  let ex = (p.x - 39.0) / 17.6;
  let arc = sqrt(max(1.0 - ex * ex, 0.0));
  let upper = q.y - 6.2 * pow(arc, 1.25) - 1.1 * ex;
  let lower = q.y + 5.0 * pow(arc, 1.25) - 1.1 * ex;
  let near = 1.0 - smoothstep(1.0, 1.12, abs(ex));
  let lash = max((1.0 - smoothstep(0.4, 1.7 + 0.8 * max(ex, 0.0), abs(upper))) * near,
    0.45 * (1.0 - smoothstep(0.3, 1.2, abs(lower))) * near) * ahead;
  tint *= mix(vec3f(1.0), vec3f(0.12, 0.09, 0.08), lash);

  // Brows: short hairs that lean outwards.
  let t = clamp((p.x - 15.0) / 41.0, 0.0, 1.0);
  let line_ = 20.5 + 6.5 * sin(t * 2.3) - 4.5 * t * t - 2.5 * man;
  let thick = (4.0 + 1.6 * man) * (1.0 - 0.72 * t) * smoothstep(-0.02, 0.1, (p.x - 14.0) / 41.0);
  let inside = 1.0 - smoothstep(0.55, 1.15, abs(q.y - line_) / max(thick, 0.2));
  let hairs = 0.5 + 0.5 * sin((p.x * 0.75 - (q.y - line_) * 0.85 * (1.0 - t)) * 4.4 + 5.0 * noise(uv, vec2i(120), 525u));
  let brow = inside * step(p.x, 58.0) * (0.45 + 0.55 * hairs) * ahead;
  tint = mix(tint, vec3f(0.17, 0.11, 0.075) * (1.0 + 2.2 * age), brow * (0.72 + 0.15 * man));
  relief += 0.12 * brow * hairs;

  // Stubble.
  let jaw = smoothstep(-46.0, -58.0, q.y - 0.28 * p.x) * (1.0 - lip) * smoothstep(-0.35, 0.05, d.z);
  let dots = worley(uv, vec2i(230), 530u);
  tint *= mix(vec3f(1.0), vec3f(0.62, 0.62, 0.66), man * jaw * (0.45 + 0.7 * (1.0 - smoothstep(0.1, 0.4, dots.f1))));

  // Lines of age: forehead, between the brows, crow's feet, under the eyes.
  if (age > 0.0) {
    let wave = 2.2 * noise(uv, vec2i(22, 9), 535u);
    let rows = 1.0 - smoothstep(0.0, 0.32, abs(fract((q.y + wave - 0.02 * p.x * p.x) / 8.5) - 0.5));
    let brow_lines = rows * smoothstep(33.0, 40.0, q.y) * smoothstep(74.0, 60.0, q.y) * smoothstep(48.0, 20.0, p.x);
    let frown = (1.0 - smoothstep(0.4, 1.5, cl_line(p, vec2f(6.0, 14.0), vec2f(7.5, 26.0))));
    let from_ = p - vec2f(58.0, 0.0);
    let ang = atan2(from_.y, from_.x);
    let crow = (1.0 - smoothstep(0.0, 0.3, abs(fract(ang * 2.6 + 0.12 * wave) - 0.5))) * smoothstep(2.0, 6.0, from_.x) * smoothstep(20.0, 9.0, length(from_)) * step(abs(ang), 0.95);
    let bag = 1.0 - smoothstep(0.4, 2.0, abs(length((p - vec2f(38.0, 1.0)) / vec2f(21.0, 14.5)) - 1.0) * 14.0);
    let fine = 1.0 - smoothstep(0.0, 0.18, pores.f2 - pores.f1);
    let lines = clamp(brow_lines + frown + crow + bag * step(q.y, -4.0) * 0.7, 0.0, 1.0) * ahead;
    tint *= 1.0 - age * (0.2 * lines + 0.05 * fine);
    relief -= age * (1.0 * lines + 0.12 * fine);
  }
  return Surf(tint, 0.5, relief, rough, 1.0 - 0.5 * gap);
}
fn paint_face(uv: vec2f, px: f32) -> Surf { return cl_face(uv, 0.0, 0.0); }
fn paint_faceman(uv: vec2f, px: f32) -> Surf { return cl_face(uv, 0.35, 1.0); }
fn paint_faceold(uv: vec2f, px: f32) -> Surf { return cl_face(uv, 1.0, 0.35); }

/** Four eyeballs seen from the front: hazel, grey, brown, blue. */
fn paint_eye(uv: vec2f, px: f32) -> Surf {
  let q = vec2i(floor(vec2f(uv.x, 1.0 - uv.y) * 2.0));
  let p = (fract(uv * 2.0) - 0.5) * 2.0 * 1.8;
  let r = length(p);
  let a = atan2(p.y, p.x) / TAU + 0.5;
  let ring = vec2f(a, r);
  let which = q.x + 2 * q.y;
  var iris = vec3f(0.2, 0.13, 0.045);
  if (which == 1) { iris = vec3f(0.2, 0.24, 0.25); }
  if (which == 2) { iris = vec3f(0.1, 0.045, 0.02); }
  if (which == 3) { iris = vec3f(0.12, 0.21, 0.32); }
  let fibre = noise(ring, vec2i(70, 5), 540u) * 0.6 + noise(ring, vec2i(150, 8), 541u) * 0.4;
  let inner = exp(-pow((r - 0.22) / 0.1, 2.0));
  iris *= 1.0 + 0.75 * fibre + 0.8 * inner * vec3f(1.2, 0.9, 0.5);
  iris *= 1.0 - 0.75 * smoothstep(0.38, 0.5, r);
  let vein = smoothstep(0.72, 0.95, 1.0 - abs(noise(uv, vec2i(18), 545u) + 0.4 * noise(uv, vec2i(50), 546u))) * smoothstep(0.6, 1.3, r);
  var white = mix(vec3f(0.78, 0.74, 0.7), vec3f(0.7, 0.36, 0.3), 0.35 * vein + 0.3 * smoothstep(0.8, 1.6, r));
  var c = mix(iris, white, smoothstep(0.47, 0.53, r));
  c = mix(vec3f(0.006), c, smoothstep(0.17, 0.2, r));
  return Surf(c, 0.5, 0.0, 0.09, 1.0);
}
