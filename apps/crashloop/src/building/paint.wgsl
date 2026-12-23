// Surface layers of the building, in the order of SURFACES in materials.ts. surface.wgsl is prepended.
// Tints multiply the material's colour (about 0.85 on average).

fn sat(x: f32) -> f32 {
  return clamp(x, 0.0, 1.0);
}

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Short fibres or hairs at any angle, one per cell: coverage, and a shade in y. */
fn fibres(uv: vec2f, per: i32, halfW: f32, px: f32, size: f32, seed: u32) -> vec2f {
  let p = uv * f32(per);
  let i = vec2i(floor(p));
  var best = vec2f(0.0, 0.5);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let n = i + vec2i(x, y);
      let r = rand4(wrap(n, vec2i(per)), seed);
      let q = rand4(wrap(n, vec2i(per)), seed + 1u);
      let d = p - vec2f(n) - r.xy;
      let a = r.z * TAU + 2.0 * (q.y - 0.5) * d.x;
      let dir = vec2f(cos(a), sin(a));
      let len = 0.35 + 0.55 * r.w;
      let t = clamp(dot(d, dir), -len, len);
      let mm = length(d - dir * t) * size * 1000.0 / f32(per);
      let k = cover(mm - halfW, px) * (1.0 - 0.6 * abs(t) / len);
      if (k > best.x) {
        best = vec2f(k, q.x);
      }
    }
  }
  return best;
}

/** A black vein where a warped field crosses zero; returns coverage with a soft bruise around it. */
fn vein(n: f32, w: f32, soft: f32) -> f32 {
  return 1.0 - smoothstep(w, w + soft, abs(n));
}

fn marble(uv: vec2f, px: f32) -> Surf {
  // 1 m slabs, each cut from another place of the block.
  let slab = wrap(vec2i(floor(uv * 4.0)), vec2i(4));
  let r = rand4(slab, 3u);
  let q = uv + r.xy;
  let w1 = warp2(q, 3, 10u);
  let w2 = warp2(q, 11, 20u);
  let w3 = warp2(q, 37, 30u);
  // Sheared, so that the veins run diagonally.
  let s = vec2f(q.x + q.y, q.y) + 0.22 * w1 + 0.05 * w2 + 0.012 * w3;

  // Main veins: width varies along them and they fade in and out.
  let a = noise(s, vec2i(3, 2), 40u) + 0.3 * noise(s, vec2i(7, 5), 41u);
  let swell = sat(0.5 + 1.3 * noise(q + 0.1 * w2, vec2i(5, 5), 42u));
  let live = smoothstep(-0.4, 0.1, noise(q, vec2i(3, 3), 43u));
  let wa = 0.006 + 0.085 * swell * swell * swell;
  let main = vein(a, wa * 0.55, wa * 0.8) * live;
  let bruise = vein(a, wa, wa * 3.0 + 0.1) * live;
  // Broken stone inside the wide parts.
  let chips = worley(s + 0.02 * w3, vec2i(46, 46), 44u);
  let breccia = sat((chips.f2 - chips.f1) * 3.0 - 0.15) * sat(swell * 2.2 - 1.0);

  // Branches, thinner the farther they are from a main vein.
  let t = vec2f(q.x, q.y - q.x) + 0.14 * w1 + 0.045 * w2 + 0.014 * w3;
  let b = noise(t, vec2i(7, 6), 45u) + 0.3 * noise(t, vec2i(17, 15), 46u);
  let near = vein(a, 0.05, 0.3);
  let branch = vein(b, 0.008, 0.032) *
    sat(near * 1.4 + smoothstep(0.1, 0.45, noise(q, vec2i(4, 4), 47u)) * 0.8);
  let c = noise(s + 0.01 * w3, vec2i(19, 17), 48u);
  let hair = vein(c, 0.004, 0.036) * sat(near + smoothstep(0.15, 0.5, noise(q, vec2i(6, 6), 49u)));

  let cloud = fbm(q + 0.1 * w1, vec2i(4, 4), 5u, 50u);
  let mist = fbm(s + 0.05 * w2, vec2i(9, 9), 4u, 51u);
  let grain = noise(uv, vec2i(520, 520), 52u);

  var tone = 0.94 + cloud * 0.2 - 0.22 * smoothstep(0.0, 0.35, mist) + grain * 0.025 +
    (r.z - 0.5) * 0.08;
  tone *= 1.0 - 0.34 * bruise;
  tone = mix(tone, 0.06 + 0.55 * breccia, main * 0.96);
  tone *= 1.0 - 0.75 * branch;
  tone *= 1.0 - 0.45 * hair;
  let hue = mix(vec3f(1.02, 1.0, 0.965), vec3f(0.955, 0.99, 1.03), sat(0.5 + 2.0 * mist + main));

  let g = abs(uv * 4.0 - round(uv * 4.0)) * 1000.0; // mm
  let d = min(g.x, g.y);
  let joint = cover(d - 1.1, px);
  let lip = cover(d - 4.0, px);
  var colour = hue * sat(tone);
  colour = mix(colour, vec3f(0.3, 0.28, 0.25) * (1.0 + 0.3 * grain), joint);
  let rough = 0.09 + 0.035 * sat(main + branch) + 0.02 * mist + 0.4 * joint;
  let relief = -0.7 * joint - 0.12 * lip - 0.03 * main + 0.012 * cloud;
  return Surf(colour, 0.6, relief, rough, 1.0 - 0.25 * joint);
}

fn plaster(uv: vec2f, px: f32) -> Surf {
  // Roller stipple: fine pimples in faint lanes.
  let w = 0.002 * warp2(uv, 90, 60u);
  let pim = worley(uv + w, vec2i(520, 520), 61u);
  let bumps = max(0.0, 1.0 - pim.f1 * 1.5) * (0.4 + 0.6 * pim.rand.z);
  let mid = noise(uv, vec2i(150, 150), 62u);
  let lane = noise(uv + 0.004 * warp2(uv, 6, 63u), vec2i(15, 2), 64u);
  let cloud = fbm(uv, vec2i(3, 3), 5u, 65u);
  let trowel = fbm(uv, vec2i(9, 9), 3u, 66u);
  let tone = 0.87 + cloud * 0.075 + lane * 0.016 + mid * 0.012 + bumps * 0.035;
  let relief = bumps * 0.55 + mid * 0.3 + trowel * 0.9 + lane * 0.12;
  return Surf(vec3f(1.0, 0.995, 0.985) * tone, 0.6, relief, 0.86 + 0.05 * lane - 0.04 * bumps, 1.0);
}

fn steel(uv: vec2f, px: f32) -> Surf {
  let wob = vec2f(0.0, 0.0015 * noise(uv, vec2i(5, 9), 70u));
  let brush = noise(uv + wob, vec2i(5, 460), 71u) * 0.55 + noise(uv + wob, vec2i(11, 250), 72u) * 0.35 +
    noise(uv + wob, vec2i(3, 110), 73u) * 0.3 + noise(uv, vec2i(40, 512), 74u) * 0.25;
  let cloud = fbm(uv, vec2i(3, 3), 4u, 75u);
  let smear = fbm(uv + 0.08 * warp2(uv, 4, 76u), vec2i(4, 4), 5u, 77u);
  let smudge = smoothstep(0.12, 0.5, smear) * 0.45;
  // Finger marks: clusters of soft ovals.
  let f = worley(uv + 0.01 * warp2(uv, 20, 78u), vec2i(14, 11), 79u);
  let ridge = 0.6 + 0.4 * sin(f.f1 * 150.0 + 5.0 * noise(uv, vec2i(60, 60), 80u));
  let print = sat(1.0 - f.f1 * 3.2) * step(f.rand.z, 0.12) * ridge;
  let nick = scratches(uv, 9, 0.35, px, 1.0, 81u);
  let tone = 0.86 + brush * 0.1 + cloud * 0.04 - 0.08 * smudge - 0.06 * print + 0.14 * nick;
  let hue = mix(vec3f(0.985, 0.995, 1.015), vec3f(1.0, 0.95, 0.89), smudge);
  let rough = 0.32 + brush * 0.11 + cloud * 0.02 + 0.1 * smudge + 0.14 * print - 0.1 * nick;
  return Surf(hue * tone, 0.7, brush * 0.02 - nick * 0.02, rough, 1.0);
}

fn oak(uv: vec2f, px: f32) -> Surf {
  // 16 boards of 150 mm, lengths staggered, butt joints.
  let row = i32(floor(uv.y * 16.0));
  let rr = rand4(wrap(vec2i(row, 0), vec2i(16, 1)), 90u);
  let along = uv.x * 2.0 + rr.x;
  let id = wrap(vec2i(i32(floor(along)), row), vec2i(2, 16));
  let r = rand4(id, 91u);
  let r2 = rand4(id, 92u);
  let v = fract(uv.y * 16.0); // across the board
  let y = (v - 0.5) * 150.0; // mm
  let u = fract(along) * 1200.0; // mm
  let q = uv + r.xy * 7.0;
  let wav = warp2(q, 7, 93u);

  // Knots bend the grain around them.
  var knot = 0.0;
  var bend = 0.0;
  var halo = 0.0;
  if (r2.x < 0.55) {
    let c = vec2f(200.0 + 800.0 * r2.y, (r2.z - 0.5) * 90.0);
    let d = vec2f((u - c.x) * 0.55, y - c.y);
    let size = 5.0 + 11.0 * r2.w * r2.w;
    let l = length(d) + 2.5 * noise(uv, vec2i(150, 150), 94u);
    knot = cover(l - size, px + 2.0);
    halo = 1.0 - smoothstep(size, size * 2.2, l);
    bend = sign(d.y) * size * 1.3 * exp(-abs(d.x) / (size * 4.0)) * exp(-abs(d.y) / (size * 2.5));
  }

  // Growth rings cut at a slant through a log under the board: cathedrals and straight grain.
  let depth = 12.0 + 90.0 * r.z + (r.w - 0.5) * 0.09 * (u - 600.0) + 30.0 * noise(q, vec2i(3, 3), 95u);
  let off = y - bend + (r2.y - 0.5) * 90.0 + wav.x * 22.0;
  let rad = sqrt(off * off + depth * depth) + 3.0 * noise(q, vec2i(40, 40), 96u) + wav.y * 3.0;
  let ring = fract(rad / (5.5 + 4.0 * r.y));
  let late = smoothstep(0.45, 0.82, ring) * (1.0 - smoothstep(0.9, 1.0, ring));
  // Open pores in the early wood, stretched along the grain.
  let pore = smoothstep(0.12, 0.45, noise(vec2f(uv.x, uv.y + bend / 2400.0), vec2i(260, 900), 97u)) *
    (1.0 - smoothstep(0.15, 0.55, ring));
  let fine = noise(uv + vec2f(0.0, 0.004 * wav.x), vec2i(14, 1000), 98u);
  // Medullary flecks.
  let fleck = smoothstep(0.3, 0.6, noise(uv + vec2f(uv.y * 3.0, 0.0), vec2i(90, 500), 99u)) *
    smoothstep(0.05, 0.35, noise(q, vec2i(9, 9), 100u));

  var tone = 0.8 + (r.x - 0.5) * 0.36 + fbm(q, vec2i(3, 12), 4u, 101u) * 0.22;
  var colour = vec3f(tone) * mix(vec3f(1.0, 0.99, 0.97), vec3f(1.08, 0.97, 0.82), r.y);
  colour *= mix(vec3f(1.0), vec3f(0.7, 0.63, 0.54), late);
  colour *= 1.0 - 0.34 * pore + fine * 0.1;
  colour = mix(colour, colour * vec3f(1.28, 1.22, 1.12), fleck * 0.55);
  colour *= mix(vec3f(1.0), vec3f(0.65, 0.55, 0.45), halo * (1.0 - knot));
  let core = 0.16 + 0.14 * sat(0.5 + 1.5 * noise(uv, vec2i(300, 300), 102u));
  colour = mix(colour, vec3f(core, core * 0.75, core * 0.55), knot);

  let edge = min(v, 1.0 - v) * 150.0;
  let butt = min(fract(along), 1.0 - fract(along)) * 1200.0;
  let gap = max(cover(edge - 0.9, px), cover(butt - 0.9, px));
  let chamfer = sat(1.0 - min(edge, butt) / 5.0);
  colour = mix(colour, vec3f(0.12, 0.09, 0.07), gap * 0.9);
  let scr = scratches(uv, 17, 0.4, px, 2.4, 103u);
  colour = mix(colour, vec3f(1.0, 0.95, 0.85), scr * 0.14);

  let relief = -1.6 * gap - 0.6 * chamfer * chamfer - 0.07 * pore + 0.04 * late +
    (rr.y - 0.5) * 0.3 + noise(uv, vec2i(6, 40), 104u) * 0.25;
  let rough = 0.3 + 0.12 * pore + 0.05 * fine + 0.12 * scr +
    0.08 * fbm(uv, vec2i(5, 5), 3u, 105u) + 0.4 * gap;
  return Surf(colour, 0.55 + 0.2 * r.z, relief, rough, 1.0 - 0.4 * gap);
}

fn duct(uv: vec2f, px: f32) -> Surf {
  // Spangle: zinc crystals of a few centimetres, each with its own lustre and feathering.
  let jag = warp2(uv, 40, 120u);
  let c = worley(uv + 0.011 * jag, vec2i(38, 38), 121u);
  let ang = c.rand.x * TAU;
  let dir = vec2f(cos(ang), sin(ang));
  let across = dot(c.d, vec2f(-dir.y, dir.x));
  let along = dot(c.d, dir);
  let feather = sin((along * 0.6 + abs(across)) * 26.0 + 4.0 * noise(uv, vec2i(200, 200), 122u)) *
    exp(-abs(across) * 1.5);
  let edge = 1.0 - smoothstep(0.0, 0.07, c.f2 - c.f1);
  let cloud = fbm(uv, vec2i(3, 3), 4u, 123u);
  var tone = 0.8 + 0.12 * c.rand.z + 0.09 * feather + cloud * 0.12 + edge * 0.06;
  var colour = vec3f(tone) * mix(vec3f(0.97, 0.99, 1.03), vec3f(1.02, 1.0, 0.96), c.rand.w);
  var rough = 0.36 + 0.09 * c.rand.y + 0.04 * feather;

  // Dust lies in soft drifts, with specks and a few wiped streaks.
  let d = fbm(uv + 0.04 * jag, vec2i(5, 5), 6u, 124u);
  let speck = noise(uv, vec2i(500, 500), 125u);
  var dust = smoothstep(-0.05, 0.42, d) * (0.75 + 0.5 * speck);
  dust *= 1.0 - 0.8 * smoothstep(0.1, 0.4, noise(vec2f(uv.x + uv.y, uv.y), vec2i(9, 2), 126u));
  dust = sat(dust) * 0.6;
  colour = mix(colour, vec3f(0.78, 0.72, 0.62) * (1.0 + 0.3 * speck), dust * 0.65);
  rough = mix(rough, 0.82, dust);
  let nick = scratches(uv, 8, 0.45, px, 1.5, 127u);
  colour *= 1.0 + 0.2 * nick;
  let white = smoothstep(0.25, 0.55, fbm(uv, vec2i(11, 11), 4u, 128u));
  colour = mix(colour, vec3f(0.92), white * 0.06);
  rough += 0.07 * white;
  return Surf(colour, 0.6, edge * 0.03 + cloud * 0.6 - nick * 0.05, rough, 1.0);
}

fn painted(uv: vec2f, px: f32) -> Surf {
  let peel = noise(uv, vec2i(150, 150), 150u) + 0.5 * noise(uv, vec2i(290, 290), 151u);
  let cloud = fbm(uv, vec2i(3, 3), 5u, 152u);
  let dirt = smoothstep(0.0, 0.45, fbm(uv + 0.03 * warp2(uv, 6, 153u), vec2i(6, 6), 5u, 154u));
  var colour = vec3f(0.9 + cloud * 0.13) * mix(vec3f(1.0), vec3f(0.92, 0.9, 0.86), dirt);
  var rough = 0.34 + 0.22 * dirt + 0.05 * peel;
  var relief = peel * 0.07;
  var metal = 0.0;

  let jag = warp2(uv, 30, 155u);
  let c = worley(uv + 0.03 * jag, vec2i(11, 11), 156u);
  let group = smoothstep(-0.05, 0.3, noise(uv, vec2i(3, 3), 157u));
  if (c.rand.z < 0.14) {
    let mm = c.f1 * 90.0 - (2.0 + 14.0 * c.rand.w * c.rand.w) * group;
    metal = cover(mm, px) * step(0.05, group);
    let primer = cover(mm - 2.2, px) * step(0.05, group);
    colour = mix(colour, vec3f(0.6), primer);
    relief += 0.18 * primer - 0.4 * metal;
  }
  let scr = scratches(uv, 9, 0.45, px, 1.0, 158u);
  let deep = scratches(uv, 4, 0.7, px, 1.0, 160u);
  colour = mix(colour, vec3f(1.0), scr * 0.25);
  metal = max(metal, deep);
  relief -= 0.1 * scr + 0.2 * deep;
  // Bare steel: a tint cannot add colour, so it only shifts the paint towards grey.
  let bare = vec3f(0.42, 0.44, 0.46) * (0.9 + 0.3 * noise(uv, vec2i(250, 250), 161u));
  colour = mix(colour, bare, metal);
  rough = mix(rough, 0.28, metal);
  return Surf(colour, 0.7, relief, rough, 1.0);
}

/** Distance in mm to the nearest line of a grid with n cells per repeat of `size` mm. */
fn gridMm(t: f32, n: f32, size: f32) -> f32 {
  return abs(t * n - round(t * n)) * size / n;
}

fn polished(uv: vec2f, px: f32) -> Surf {
  let w = warp2(uv, 5, 200u);
  let cloud = fbm(uv + 0.08 * w, vec2i(3, 3), 6u, 201u);
  let patch_ = fbm(uv + 0.03 * w, vec2i(11, 11), 5u, 202u);
  let trowel = fbm(uv + 0.05 * warp2(uv, 7, 203u), vec2i(9, 9), 4u, 204u);
  let grain = noise(uv, vec2i(480, 480), 205u);
  // Aggregate ground open: small stones everywhere, a few larger ones.
  let a = worley(uv + 0.002 * warp2(uv, 120, 206u), vec2i(260, 260), 207u);
  let chip = cover(a.f1 * 15.4 - 2.0 - 4.0 * a.rand.w * a.rand.w, px) * step(a.rand.z, 0.45);
  let b = worley(uv + 0.005 * warp2(uv, 50, 208u), vec2i(90, 90), 209u);
  let stone = cover(b.f1 * 44.0 - 4.0 - 9.0 * b.rand.w * b.rand.w, px) * step(b.rand.z, 0.14);
  // Hairline cracks: only short stretches of a wandering line.
  let cw = warp2(uv, 8, 210u);
  let c = noise(uv + 0.09 * cw + 0.012 * warp2(uv, 40, 211u), vec2i(4, 4), 212u);
  let live = smoothstep(0.12, 0.3, noise(uv, vec2i(5, 5), 213u));
  let crack = cover(abs(c) * 500.0 - 0.9, px) * live;

  var tone = 0.83 + cloud * 0.22 + patch_ * 0.1 + trowel * 0.05 + grain * 0.03;
  tone = mix(tone, 0.55 + 0.55 * a.rand.x, chip * 0.45);
  tone = mix(tone, 0.5 + 0.6 * b.rand.x, stone * 0.55);
  tone *= 1.0 - 0.35 * crack;
  var colour = vec3f(tone) * mix(vec3f(1.015, 1.0, 0.975), vec3f(0.975, 0.995, 1.02), sat(0.5 + 2.0 * patch_));

  // Saw cut along the edge of the repeat.
  let e = min(gridMm(uv.x, 1.0, 4000.0), gridMm(uv.y, 1.0, 4000.0));
  let cut = cover(e - 4.0, px);
  let lip = cover(e - 10.0, px);
  colour = mix(colour, vec3f(0.25, 0.235, 0.215), cut);
  let rough = 0.27 + 0.09 * trowel + 0.06 * cloud - 0.02 * stone + 0.25 * crack + 0.5 * cut;
  let relief = -1.5 * cut - 0.2 * lip - 0.15 * crack + 0.06 * patch_;
  return Surf(colour, 0.6, relief, clamp(rough, 0.22, 0.85), 1.0 - 0.3 * cut - 0.1 * crack);
}

fn carpet(uv: vec2f, px: f32) -> Surf {
  // 4 x 4 tiles; the pile of every other one runs across.
  let tile = wrap(vec2i(floor(uv * 4.0)), vec2i(4));
  let r = rand4(tile, 220u);
  let turned = ((tile.x + tile.y) & 1) == 1;
  let q = select(uv, uv.yx, turned);
  // Loops in rows along q.x.
  let loops = worley(q + 0.0012 * warp2(uv, 150, 221u), vec2i(250, 320), 222u);
  let loop_ = sat(1.0 - loops.f1 * loops.f1 * 1.6);
  let rib = noise(q, vec2i(12, 160), 223u);
  let yarn = noise(q, vec2i(70, 300), 224u);
  let fleck = step(0.93, loops.rand.z) - step(loops.rand.z, 0.08);
  let cloud = fbm(uv, vec2i(3, 3), 5u, 225u);
  var tone = 0.62 + 0.3 * loop_ + 0.1 * rib + 0.07 * yarn + 0.2 * fleck * loop_ + 0.14 * cloud;
  tone *= 1.0 + (r.x - 0.5) * 0.09 + select(-0.035, 0.035, turned);
  let e = min(gridMm(uv.x, 4.0, 2000.0), gridMm(uv.y, 4.0, 2000.0));
  let seam = cover(e - 1.2, px);
  tone *= 1.0 - 0.22 * seam;
  let relief = 1.4 * loop_ + 0.5 * rib - 1.0 * seam;
  return Surf(vec3f(tone), 0.5, relief, 0.97, sat(0.66 + 0.34 * loop_ - 0.2 * seam));
}

fn perforated(uv: vec2f, px: f32) -> Surf {
  // 320 mm: 40 holes a row, 46 rows, every other one shifted by half a pitch.
  let p = uv * 320.0;
  let h = 320.0 / 46.0;
  let base = i32(floor(p.y / h - 0.5));
  var d = 100.0;
  for (var k = 0; k < 2; k++) {
    let row = base + k;
    let x = p.x - 4.0 * f32(row & 1);
    let dx = x - 8.0 * round(x / 8.0);
    d = min(d, length(vec2f(dx, p.y - (f32(row) + 0.5) * h)));
  }
  let hole = cover(d - 2.5, px);
  let rim = 1.0 - smoothstep(2.5, 3.4, d);
  let cloud = fbm(uv, vec2i(3, 3), 5u, 230u);
  let brush = noise(uv, vec2i(6, 300), 231u);
  let smear = smoothstep(0.0, 0.45, fbm(uv + 0.05 * warp2(uv, 5, 232u), vec2i(5, 5), 5u, 233u));
  let nick = scratches(uv, 7, 0.2, px, 0.32, 234u);
  let tone = 0.88 + 0.1 * cloud + 0.05 * brush - 0.1 * smear + 0.1 * nick + 0.06 * (rim - hole);
  let colour = mix(vec3f(tone), vec3f(0.012), hole);
  let rough = mix(0.36 + 0.14 * smear + 0.07 * brush - 0.08 * nick, 0.95, hole);
  let relief = -0.3 * rim - 1.1 * hole + 0.04 * brush;
  return Surf(colour, 0.6 - 0.4 * hole, relief, rough, 1.0 - 0.72 * hole);
}

fn raised(uv: vec2f, px: f32) -> Surf {
  // 2 x 2 panels of 600 mm, one of them perforated.
  let cell = wrap(vec2i(floor(uv * 2.0)), vec2i(2));
  let r = rand4(cell, 240u);
  let m = fract(uv * 2.0) * 600.0; // mm in the panel
  let edge = min(min(m.x, 600.0 - m.x), min(m.y, 600.0 - m.y));
  let gap = cover(edge - 2.0, px);
  let trim = cover(edge - 7.0, px) * (1.0 - gap);

  let s = worley(uv, vec2i(300, 300), 241u);
  let fleck = cover(s.f1 * 4.0 - 0.5 - 1.3 * s.rand.w, px);
  let mottle = fbm(uv, vec2i(40, 40), 4u, 242u);
  let cloud = fbm(uv + r.xy, vec2i(4, 4), 5u, 243u);
  var tone = 0.86 + (r.z - 0.5) * 0.08 + cloud * 0.1 + mottle * 0.09 + fleck * (s.rand.z - 0.55) * 0.45;
  let dirt = smoothstep(0.05, 0.45, fbm(uv + 0.04 * warp2(uv, 6, 244u), vec2i(5, 5), 5u, 245u));
  let scuff = scratches(uv, 9, 0.8, px, 1.2, 246u);
  tone *= 1.0 - 0.14 * dirt - 0.2 * scuff;
  var colour = vec3f(tone);
  var rough = 0.38 + 0.18 * dirt + 0.1 * scuff + 0.05 * mottle;
  var relief = mottle * 0.08 - 0.5 * trim;
  var occ = 1.0;

  if (cell.x == 1 && cell.y == 0) {
    // Holes on a 25 mm grid inside a solid border of 50 mm.
    let h = (fract(m / 25.0) - 0.5) * 25.0;
    let inside = step(50.0, edge);
    let d = length(h);
    let hole = cover(d - 6.5, px) * inside;
    let rim = (1.0 - smoothstep(6.5, 8.5, d)) * inside;
    colour = mix(colour * (1.0 + 0.08 * (rim - hole)), vec3f(0.015), hole);
    rough = mix(rough, 0.95, hole);
    relief -= 0.5 * rim + 2.0 * hole;
    occ -= 0.7 * hole;
  }
  colour = mix(colour, vec3f(0.38), trim);
  colour = mix(colour, vec3f(0.03), gap);
  rough = mix(rough, 0.85, gap);
  relief -= 2.5 * gap;
  return Surf(colour, 0.6, relief, rough, occ - 0.6 * gap);
}

fn acoustic(uv: vec2f, px: f32) -> Surf {
  let cell = wrap(vec2i(floor(uv * 2.0)), vec2i(2));
  let r = rand4(cell, 250u);
  let q = uv + r.xy;
  let jag = warp2(q, 60, 251u);
  let a = worley(q + 0.004 * jag, vec2i(150, 150), 252u);
  let pit = cover(a.f1 * 8.0 - 0.6 - 2.2 * a.rand.w * a.rand.w, px) * step(a.rand.z, 0.55);
  let b = worley(q + 0.008 * jag, vec2i(60, 60), 253u);
  let big = cover(length(b.d * vec2f(1.0, 1.8)) * 20.0 - 1.0 - 3.5 * b.rand.w, px) * step(b.rand.z, 0.3);
  let f = noise(q + 0.02 * warp2(q, 30, 254u), vec2i(34, 46), 255u);
  let fissure = cover(abs(f) * 22.0 - 0.9, px) * smoothstep(0.05, 0.3, noise(q, vec2i(19, 19), 256u));
  let hole = max(max(pit, big), fissure);
  let fluff = noise(q, vec2i(280, 280), 257u);
  let mid = fbm(q, vec2i(30, 30), 3u, 258u);
  let cloud = fbm(uv, vec2i(2, 2), 5u, 259u);
  var colour = vec3f(0.88 + (r.z - 0.5) * 0.05 + 0.06 * cloud + 0.05 * mid + 0.04 * fluff - 0.3 * hole);
  colour *= mix(vec3f(1.0), vec3f(0.97, 0.94, 0.87), smoothstep(0.0, 0.4, cloud) * r.w);
  var relief = 0.5 * mid + 0.25 * fluff - 1.6 * hole;
  var rough = 0.96;
  var occ = 1.0 - 0.35 * hole;

  // T-bars 24 mm wide, standing proud of the tiles.
  let e = min(gridMm(uv.x, 2.0, 1200.0), gridMm(uv.y, 2.0, 1200.0));
  let bar = cover(e - 12.0, px);
  let shade = (1.0 - smoothstep(12.0, 22.0, e)) * (1.0 - bar);
  colour *= 1.0 - 0.16 * shade;
  occ -= 0.3 * shade;
  colour = mix(colour, vec3f(0.94 + 0.03 * cloud), bar);
  relief = mix(relief, 4.0 - 1.5 * smoothstep(8.0, 12.0, e), bar);
  rough = mix(rough, 0.4, bar);
  occ = mix(occ, 1.0, bar);
  return Surf(colour, 0.6, relief, rough, occ);
}

fn tiles(uv: vec2f, px: f32) -> Surf {
  // 6 x 12 tiles of 200 x 100 mm, running bond.
  let row = i32(floor(uv.y * 12.0));
  let along = uv.x * 6.0 + 0.5 * f32(row & 1);
  let id = wrap(vec2i(i32(floor(along)), row), vec2i(6, 12));
  let r = rand4(id, 260u);
  let m = vec2f(fract(along) * 200.0, fract(uv.y * 12.0) * 100.0); // mm
  let edge = min(min(m.x, 200.0 - m.x), min(m.y, 100.0 - m.y));
  let grout = cover(edge - 1.6, px);
  let pillow = sat((edge - 1.6) / 6.0);
  let wave = noise(uv, vec2i(14, 14), 261u);
  let cloud = fbm(uv + r.xy, vec2i(6, 6), 4u, 262u);
  let sand = noise(uv, vec2i(480, 480), 263u);
  let dirt = smoothstep(0.0, 0.45, fbm(uv, vec2i(3, 3), 5u, 264u));

  let tone = 0.88 + (r.x - 0.5) * 0.12 + 0.07 * cloud + 0.05 * (1.0 - pillow);
  var colour = vec3f(tone) * mix(vec3f(0.99, 1.0, 1.01), vec3f(1.01, 1.0, 0.97), r.y);
  let joint = vec3f(0.56, 0.54, 0.5) * (1.0 + 0.25 * sand - 0.35 * dirt);
  colour = mix(colour, joint, grout);
  let tilt = dot(m / vec2f(200.0, 100.0) - 0.5, r.zw - 0.5);
  var relief = 1.3 * sqrt(pillow) + tilt * 0.7 + wave * 0.25;
  relief = mix(relief, -0.3 + 0.25 * sand, grout);
  let rough = mix(0.09 + 0.05 * dirt + 0.02 * cloud, 0.9, grout);
  return Surf(colour, 0.6 - 0.35 * grout, relief, rough, 1.0 - 0.3 * grout);
}

fn concrete(uv: vec2f, px: f32) -> Surf {
  // Formwork panels of 2 x 1 m.
  let cell = wrap(vec2i(floor(uv * vec2f(2.0, 4.0))), vec2i(2, 4));
  let r = rand4(cell, 270u);
  let m = fract(uv * vec2f(2.0, 4.0)) * vec2f(2000.0, 1000.0); // mm
  let w = warp2(uv, 6, 271u);
  let cloud = fbm(uv + 0.06 * w, vec2i(5, 5), 6u, 272u);
  let mid = fbm(uv + 0.01 * w, vec2i(36, 36), 4u, 273u);
  let grain = noise(uv, vec2i(450, 450), 274u);
  // The grain of the plywood printed into the face.
  let print = noise(uv + r.xy + vec2f(0.0, 0.012 * w.x), vec2i(3, 110), 275u);
  let streak = smoothstep(0.0, 0.5, noise(uv + vec2f(0.006 * w.y, 0.0), vec2i(34, 2), 276u)) *
    smoothstep(-0.2, 0.4, noise(uv, vec2i(5, 5), 277u));
  let h = worley(uv + 0.003 * warp2(uv, 90, 278u), vec2i(130, 130), 279u);
  let cluster = smoothstep(-0.15, 0.4, noise(uv, vec2i(7, 7), 280u));
  let bug = cover(h.f1 * 30.8 - 1.0 - 6.0 * h.rand.w * h.rand.w, px) * step(h.rand.z, 0.04 + 0.3 * cluster);

  // Tie holes: 2 x 2 per panel.
  let t = vec2f(m.x - 1000.0 * floor(m.x / 1000.0) - 500.0, m.y - 500.0 * floor(m.y / 500.0) - 250.0);
  let td = length(t);
  let tie = cover(td - 17.0, px);
  let ring = (1.0 - smoothstep(17.0, 30.0, td)) * (1.0 - tie);
  let edge = min(min(m.x, 2000.0 - m.x), min(m.y, 1000.0 - m.y));
  let joint = cover(edge - 2.0 - 2.0 * mid, px);
  let bleed = 1.0 - smoothstep(0.0, 45.0, edge + 40.0 * mid);

  var tone = 0.84 + (r.z - 0.5) * 0.12 + cloud * 0.24 + mid * 0.1 + grain * 0.06 + print * 0.025;
  tone *= 1.0 - 0.14 * streak - 0.12 * bleed - 0.45 * bug - 0.1 * ring;
  var colour = vec3f(tone) * mix(vec3f(1.015, 1.0, 0.97), vec3f(0.97, 0.99, 1.02), sat(0.5 + 2.0 * cloud));
  colour = mix(colour, vec3f(0.5, 0.48, 0.45), joint * 0.7);
  colour = mix(colour, vec3f(0.34 + 0.1 * grain), tie);
  let relief = print * 0.18 + mid * 0.6 + grain * 0.15 - 2.5 * bug - 6.0 * tie + 0.8 * joint +
    (r.w - 0.5) * 0.3;
  let rough = 0.72 + 0.12 * mid - 0.08 * smoothstep(0.0, 0.3, cloud) + 0.15 * bug;
  return Surf(colour, 0.6, relief, rough, 1.0 - 0.4 * bug - 0.45 * tie);
}

fn fabric(uv: vec2f, px: f32) -> Surf {
  // Plain weave, 200 threads each way, uneven yarn.
  let w = uv + 0.0018 * warp2(uv, 40, 280u);
  let p = w * 200.0;
  let i = vec2i(floor(p));
  let f = fract(p);
  let over = ((i.x + i.y) & 1) == 0;
  let across = select(f.x, f.y, over) - 0.5;
  let along = select(f.y, f.x, over);
  let thread = sqrt(max(1.0 - 3.6 * across * across, 0.0)) * (0.7 + 0.3 * sin(along * TAU * 0.5));
  let warpYarn = noise(w, vec2i(200, 9), 281u);
  let weftYarn = noise(w, vec2i(9, 200), 282u);
  let yarn = select(warpYarn, weftYarn, over);
  let hair = fibres(uv, 110, 0.12, px, 0.5, 283u);
  let cloud = fbm(uv, vec2i(4, 4), 5u, 284u);
  let slub = noise(w, vec2i(12, 100), 285u) + noise(w, vec2i(100, 12), 286u);
  var tone = 0.6 + 0.3 * thread + 0.26 * yarn + 0.14 * cloud + 0.08 * slub;
  tone = mix(tone, 0.7 + 0.4 * hair.y, hair.x * 0.4);
  let relief = 0.55 * thread + 0.3 * yarn + 0.2 * hair.x + 0.2 * slub;
  return Surf(vec3f(tone), 0.5, relief, 0.93, sat(0.68 + 0.32 * thread));
}

fn brick(uv: vec2f, px: f32) -> Surf {
  // 8 bricks of 240 mm a row, 24 courses of 83 mm with their joints.
  let jag = warp2(uv, 50, 290u);
  let q = uv + 0.0018 * jag;
  let course = q.y * 24.0;
  let row = i32(floor(course));
  let along = q.x * 8.0 + 0.5 * f32(row & 1);
  let id = wrap(vec2i(i32(floor(along)), row), vec2i(8, 24));
  let r = rand4(id, 291u);
  let r2 = rand4(id, 292u);
  let m = vec2f(fract(along) * 250.0, fract(course) * 2000.0 / 24.0); // mm
  let edge = min(min(m.x, 250.0 - m.x), min(m.y, 2000.0 / 24.0 - m.y));
  let body = smoothstep(4.5 - px * 0.5, 4.5 + px * 0.5, edge);
  let arris = sat((edge - 4.5) / 7.0);
  let mid = fbm(uv + r.xy, vec2i(28, 28), 5u, 293u);
  let grain = noise(uv, vec2i(420, 420), 294u);
  let h = worley(uv + 0.004 * jag, vec2i(170, 170), 295u);
  let pore = cover(h.f1 * 11.8 - 1.0 - 3.0 * h.rand.w, px) * step(h.rand.z, 0.25);
  let cloud = fbm(uv, vec2i(3, 3), 5u, 296u);
  let salt = smoothstep(0.12, 0.45, fbm(uv + 0.03 * jag, vec2i(7, 7), 5u, 297u));

  let fired = select(1.0, 0.62, r2.x < 0.14);
  var tone = (0.74 + (r.x - 0.5) * 0.3) * fired + mid * 0.22 + grain * 0.07 + cloud * 0.08;
  tone *= 1.0 - 0.3 * pore;
  var colour = vec3f(tone) * mix(vec3f(1.04, 0.95, 0.9), vec3f(1.0, 1.08, 1.06), r.y);
  colour = mix(colour, vec3f(0.95), salt * 0.16);
  let mortar = vec3f(0.84, 0.98, 1.0) * (0.92 + 0.22 * grain + 0.14 * mid + 0.1 * cloud);
  colour = mix(mortar, colour, body);
  let face = 5.0 + 1.4 * sqrt(arris) + mid * 2.4 + grain * 0.35 - 1.6 * pore + (r.z - 0.5) * 2.0 +
    dot(m / vec2f(250.0, 83.0) - 0.5, r2.yz - 0.5) * 2.0;
  let relief = mix(grain * 0.8 + mid * 1.2, face, body);
  return Surf(colour, 0.25 + 0.5 * body, relief, 0.88 + 0.08 * grain, 1.0 - 0.3 * (1.0 - body) - 0.25 * pore);
}

fn lino(uv: vec2f, px: f32) -> Surf {
  let cell = wrap(vec2i(floor(uv * 4.0)), vec2i(4));
  let r = rand4(cell, 300u);
  let dark = ((cell.x + cell.y) & 1) == 1;
  // Marbling, running the other way in the other tone.
  let q = select(uv, uv.yx, dark) + r.xy;
  let w = warp2(q, 9, 301u);
  let marbling = fbm(q + 0.05 * w, vec2i(8, 40), 5u, 302u);
  let speck = noise(uv, vec2i(420, 420), 303u);
  var tone = select(0.93, 0.56, dark) + (r.z - 0.5) * 0.06 + marbling * 0.26 + speck * 0.05;
  var colour = vec3f(tone) * select(vec3f(1.0, 0.99, 0.95), vec3f(0.96, 0.98, 0.94), dark);

  let way = smoothstep(-0.05, 0.4, fbm(uv + 0.04 * w, vec2i(2, 2), 5u, 304u));
  let grime = smoothstep(0.0, 0.45, fbm(uv, vec2i(7, 7), 5u, 305u));
  colour = mix(colour, vec3f(0.74, 0.7, 0.62), way * 0.22);
  colour *= 1.0 - 0.14 * grime;
  let scuff = scratches(uv, 8, 1.3, px, 2.0, 306u) *
    smoothstep(-0.1, 0.3, noise(uv, vec2i(5, 5), 307u));
  let scr = scratches(uv, 23, 0.5, px, 2.0, 309u);
  colour *= 1.0 - 0.3 * scuff;
  colour = mix(colour, vec3f(1.0), scr * 0.12);
  let e = min(gridMm(uv.x, 4.0, 2000.0), gridMm(uv.y, 4.0, 2000.0));
  let seam = cover(e - 0.8, px);
  colour *= 1.0 - 0.35 * seam;
  let rough = 0.26 + 0.24 * way + 0.12 * grime + 0.1 * scuff + 0.1 * scr + 0.03 * speck;
  let relief = -0.3 * seam + speck * 0.03 + marbling * 0.1 - scr * 0.05;
  return Surf(colour, 0.6, relief, rough, 1.0 - 0.15 * seam);
}

fn oval(p: vec2f, r: vec2f) -> f32 {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}

fn wallpaper(uv: vec2f, px: f32) -> Surf {
  let mm = uv * 640.0;
  let grain = noise(uv, vec2i(300, 300), 310u);
  let weave = noise(uv, vec2i(260, 30), 311u);
  // Stripes every 80 mm with a fine double line.
  let s = abs(fract(uv.x * 8.0) - 0.5) * 80.0; // mm from the middle of a stripe
  let band = cover(s - 17.0, px);
  let pin = cover(abs(s - 22.0) - 1.1, px);
  var colour = mix(vec3f(0.94, 0.92, 0.86), vec3f(0.83, 0.8, 0.71), band);
  colour = mix(colour, vec3f(0.66, 0.58, 0.44), pin);
  var ink = pin;

  // Flowers 160 mm apart, every other column half a step lower.
  let col = i32(floor(uv.x * 4.0));
  let y = uv.y * 4.0 + 0.5 * f32(col & 1);
  let p = vec2f(mm.x - (f32(col) + 0.5) * 160.0, (fract(y) - 0.5) * 160.0);
  // Stem and leaves.
  let stem = cover(max(abs(p.x - 5.0 * sin(p.y * 0.07)) - 1.1, abs(p.y + 30.0) - 24.0), px);
  var leaf = stem;
  for (var k = 0; k < 2; k++) {
    let side = f32(2 * k - 1);
    let c = p - vec2f(side * 13.0, -30.0 - 7.0 * side);
    let dir = vec2f(0.82, 0.57 * side);
    let l = vec2f(dot(c, dir), dot(c, vec2f(-dir.y, dir.x)));
    leaf = max(leaf, cover(oval(l, vec2f(14.0, 5.5)), px) * (1.0 - 0.5 * cover(abs(l.y) - 0.5, px)));
  }
  colour = mix(colour, vec3f(0.5, 0.6, 0.42) * (1.0 + 0.2 * grain), leaf);
  // Five petals.
  let a = atan2(p.y, p.x);
  let rad = length(p);
  let lobe = 18.0 + 9.0 * pow(abs(cos(a * 2.5 + 0.4)), 0.5);
  let flower = cover(rad - lobe, px);
  let petal = mix(vec3f(0.74, 0.36, 0.31), vec3f(0.9, 0.62, 0.52), sat(rad / 28.0));
  colour = mix(colour, petal, flower);
  colour = mix(colour, vec3f(0.95, 0.72, 0.3), cover(rad - 6.5, px));
  // Little sprigs between.
  let t = vec2f(p.x - 80.0 * sign(p.x), p.y - 40.0 * sign(p.y));
  let dot_ = cover(min(length(t) - 3.0, length(vec2f(abs(t.x) - 6.0, t.y - 4.0)) - 2.2), px);
  colour = mix(colour, vec3f(0.66, 0.44, 0.36), dot_);
  ink = max(ink, max(max(flower, leaf), dot_));

  let cloud = fbm(uv, vec2i(3, 3), 5u, 312u);
  let age = smoothstep(0.0, 0.45, fbm(uv, vec2i(4, 4), 5u, 313u));
  // The print is thin in places.
  colour = mix(colour, vec3f(0.9, 0.87, 0.8), ink * sat(0.08 + 0.5 * noise(uv, vec2i(90, 90), 314u)));
  colour *= (0.97 + 0.07 * cloud + 0.05 * grain + 0.025 * weave) * mix(vec3f(1.0), vec3f(0.95, 0.91, 0.82), age);
  // Seam between the lengths.
  colour *= 1.0 - 0.08 * cover(gridMm(uv.x, 1.0, 640.0) - 0.7, px);
  let relief = 0.14 * ink + 0.14 * grain + 0.08 * weave;
  return Surf(colour, 0.6, relief, 0.82 - 0.14 * ink + 0.04 * grain, 1.0);
}

fn padding(uv: vec2f, px: f32) -> Surf {
  // Diamonds of 141 mm: two families of 45 degree seams, 5 per repeat.
  let d = vec2f(uv.x + uv.y, uv.x - uv.y) * 5.0;
  let f = fract(d);
  let mm = 1000.0 / (5.0 * 1.41421356);
  let e = min(f, 1.0 - f) * mm;
  let seamD = min(e.x, e.y);
  let puff = pow(max(sin(f.x * 3.14159265) * sin(f.y * 3.14159265), 0.0), 0.4);
  // Creases pulled into the seams.
  let near = 1.0 - smoothstep(4.0, 38.0, seamD);
  let crease = noise(uv + 0.01 * warp2(uv, 12, 320u), vec2i(46, 46), 321u);
  let cloud = fbm(uv, vec2i(3, 3), 5u, 322u);
  let weave = noise(uv, vec2i(420, 420), 323u);
  let soil = smoothstep(0.0, 0.45, fbm(uv, vec2i(6, 6), 5u, 324u));
  let seam = cover(seamD - 1.6, px);
  // Stitches on both sides of each seam.
  let run = select(d.x, d.y, e.x < e.y) * mm;
  let stitch = cover(abs(seamD - 6.0) - 0.8, px) * cover(abs(fract(run / 9.0) - 0.5) * 9.0 - 2.8, px);

  var colour = vec3f(0.9 + 0.05 * cloud + 0.035 * weave - 0.09 * soil * (0.4 + near));
  colour *= 1.0 - 0.3 * seam - 0.2 * stitch;
  var relief = 10.0 * puff + 1.8 * crease * near + cloud * 1.5 + weave * 0.15 - 0.6 * stitch;
  var rough = 0.62 + 0.08 * weave + 0.12 * soil;
  var occ = 1.0 - 0.3 * (1.0 - smoothstep(0.0, 14.0, seamD));

  // Snaps on every other crossing.
  let c = round(d);
  if ((i32(c.x + c.y) & 1) == 0) {
    let l = length(d - c) * mm;
    let cap = cover(l - 9.0, px);
    let dimple = cover(l - 3.5, px);
    let washer = cover(l - 13.0, px) * (1.0 - cap);
    colour = mix(colour, vec3f(0.74), washer);
    colour = mix(colour, vec3f(0.5, 0.52, 0.55) * (1.0 - 0.35 * dimple), cap);
    relief = mix(relief, 3.0 + 2.5 * sqrt(sat(1.0 - l * l / 81.0)) - 1.2 * dimple, max(cap, washer * 0.7));
    rough = mix(rough, 0.28, cap);
    occ = mix(occ, 1.0, cap);
  }
  return Surf(colour, 0.5, relief, rough, occ);
}

fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    case 0u: { return polished(uv, px); }
    case 1u: { return oak(uv, px); }
    case 2u: { return carpet(uv, px); }
    case 3u: { return perforated(uv, px); }
    case 4u: { return raised(uv, px); }
    case 5u: { return acoustic(uv, px); }
    case 6u: { return plaster(uv, px); }
    case 7u: { return steel(uv, px); }
    case 8u: { return duct(uv, px); }
    case 9u: { return painted(uv, px); }
    case 10u: { return marble(uv, px); }
    case 11u: { return tiles(uv, px); }
    case 12u: { return concrete(uv, px); }
    case 13u: { return fabric(uv, px); }
    case 14u: { return brick(uv, px); }
    case 15u: { return lino(uv, px); }
    case 16u: { return wallpaper(uv, px); }
    default: { return padding(uv, px); }
  }
}
