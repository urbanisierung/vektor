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
  let fold = max(cl_creases(uv, 7, 315u), 0.6 * cl_creases(uv, 16, 330u));
  let rubbed = smoothstep(0.05, 0.5, mid + 0.4 * big);
  var tone = 0.86 + 0.16 * big + 0.1 * mid + 0.06 * (w.x - 0.5);
  tone += 0.28 * fold * (0.4 + 0.6 * rubbed);
  let warm = mix(vec3f(0.96, 1.0, 1.02), vec3f(1.05, 1.0, 0.92), clamp(0.5 + big, 0.0, 1.0));
  let rough = 0.5 + 0.2 * rubbed + 0.16 * fold - 0.1 * big;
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
