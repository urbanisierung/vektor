// Surface layers of the gallery, in the order of SURFACES in materials.ts. surface.wgsl is prepended.
// Tints multiply the material's colour (about 0.85 on average).

fn sat(x: f32) -> f32 {
  return clamp(x, 0.0, 1.0);
}

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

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
  tone *= 1.0 - 0.16 * bruise;
  tone = mix(tone, 0.3 + 0.45 * breccia, main * 0.6);
  tone *= 1.0 - 0.34 * branch;
  tone *= 1.0 - 0.2 * hair;
  let hue = mix(vec3f(1.03, 1.0, 0.95), vec3f(1.0, 0.99, 0.975), sat(0.5 + 2.0 * mist + main));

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

/** Oak blocks of 90 x 540 mm in herringbone. */
fn herringbone(uv: vec2f, px: f32) -> Surf {
  // A repeat of 2160 mm is 24 block widths; blocks are 6 widths long, so the pattern repeats every 12.
  let p = uv * 24.0;
  let c = vec2i(floor(p));
  // Lying blocks start at x = y (mod 12), standing ones fill what is left.
  let k = (((c.x - c.y) % 12) + 12) % 12;
  let lying = k < 6;
  var along: f32;
  var across: f32;
  var id: vec2i;
  if (lying) {
    along = fract(p.x) + f32(k);
    across = fract(p.y);
    id = vec2i(c.x - k, c.y);
  } else {
    // Standing: the column at c.x, from the top of the lying one.
    let j = 11 - k;
    along = fract(p.y) + f32(j);
    across = fract(p.x);
    id = vec2i(c.x + 100, c.y - j);
  }
  id = wrap(id, vec2i(24));
  let r = rand4(id + select(vec2i(40, 0), vec2i(0), lying), 400u);
  let r2 = rand4(id + select(vec2i(40, 0), vec2i(0), lying), 401u);
  // The grain is drawn in the block's own space.
  let mm = vec2f(along, across) * 90.0;
  let g = vec2f(mm.x / 2160.0 + r.x, mm.y / 2160.0 + r.y);
  let wav = warp2(g, 9, 402u);
  let off = (across - 0.5) * 90.0 + (r2.x - 0.5) * 130.0 + wav.x * 14.0;
  let depth = 10.0 + 60.0 * r2.y + (r2.z - 0.5) * 0.12 * (mm.x - 270.0);
  let rad = sqrt(off * off + depth * depth) + wav.y * 3.0;
  let ring = fract(rad / (4.0 + 3.0 * r.z));
  let late = smoothstep(0.45, 0.85, ring) * (1.0 - smoothstep(0.9, 1.0, ring));
  let pore = smoothstep(0.12, 0.5, noise(g, vec2i(230, 1000), 403u)) * (1.0 - late);
  let fine = noise(g, vec2i(16, 900), 404u);
  let fleck = smoothstep(0.32, 0.6, noise(g + vec2f(g.y * 2.0, 0.0), vec2i(80, 460), 405u));
  var tone = 0.8 + (r.w - 0.5) * 0.3 + 0.12 * fbm(g, vec2i(4, 14), 4u, 406u);
  var colour = vec3f(tone) * mix(vec3f(1.0, 0.985, 0.95), vec3f(1.07, 0.96, 0.8), r2.w);
  colour *= mix(vec3f(1.0), vec3f(0.74, 0.66, 0.56), late * 0.85);
  colour *= 1.0 - 0.3 * pore + 0.08 * fine;
  colour = mix(colour, colour * vec3f(1.22, 1.18, 1.1), fleck * 0.45);
  let e = min(min(across, 1.0 - across), min(along, 6.0 - along)) * 90.0;
  let gap = cover(e - 0.5, px);
  let lip = sat(1.0 - e / 2.5);
  colour = mix(colour, vec3f(0.1, 0.07, 0.05), gap * 0.85);
  let worn = fbm(uv, vec2i(4, 4), 4u, 407u);
  let scr = scratches(uv, 15, 0.35, px, 2.16, 408u);
  colour = mix(colour, vec3f(1.0, 0.95, 0.85), scr * 0.08);
  let relief = -1.0 * gap - 0.3 * lip * lip - 0.05 * pore + (r.x - 0.5) * 0.18 * across + noise(g, vec2i(5, 30), 409u) * 0.12;
  let rough = 0.27 + 0.1 * pore + 0.1 * worn + 0.1 * scr + 0.4 * gap + 0.04 * (r2.x - 0.5);
  return Surf(colour, 0.6, relief, clamp(rough, 0.16, 0.9), 1.0 - 0.3 * gap);
}

/** Leaf gold over red bole: laps of the leaves, rubbed edges, craquelure, dust in the hollows. */
fn gilt(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.01 * warp2(uv, 5, 420u);
  let leaf = wrap(vec2i(floor(q * 7.0)), vec2i(7));
  let r = rand4(leaf, 421u);
  let f = fract(q * 7.0);
  let lap = 1.0 - smoothstep(0.0, 0.03, min(f.x, f.y));
  let rub = fbm(uv, vec2i(9, 9), 5u, 422u);
  let fineRub = noise(uv, vec2i(160, 160), 423u);
  let bole = smoothstep(0.22, 0.42, rub + 0.16 * fineRub);
  let w = worley(uv + 0.004 * warp2(uv, 60, 424u), vec2i(46, 46), 425u);
  let crack = (1.0 - smoothstep(0.0, 0.05, w.f2 - w.f1)) * smoothstep(-0.1, 0.3, noise(uv, vec2i(5, 5), 426u));
  let cloud = fbm(uv, vec2i(4, 4), 5u, 427u);
  let dust = smoothstep(0.0, 0.5, fbm(uv, vec2i(13, 13), 5u, 428u));
  var colour = vec3f(0.9 + 0.12 * cloud + 0.07 * (r.x - 0.5) + 0.06 * lap);
  colour = mix(colour, vec3f(0.62, 0.3, 0.2), bole * 0.75);
  colour = mix(colour, vec3f(0.25, 0.2, 0.14), crack * 0.7);
  colour = mix(colour, vec3f(0.6, 0.62, 0.62), dust * 0.25);
  let rough = 0.27 + 0.1 * r.y + 0.22 * bole + 0.24 * dust + 0.1 * abs(fineRub);
  let relief = 0.05 * lap + 0.25 * cloud - 0.22 * bole - 0.3 * crack + 0.03 * fineRub;
  return Surf(colour, 0.6, relief, clamp(rough, 0.18, 0.9), 1.0 - 0.4 * crack);
}

/** Linen canvas under varnish, 14 threads a centimetre. It goes under the pictures, so it has no colour. */
fn canvas(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.002 * warp2(uv, 24, 440u);
  let p = w * 280.0;
  let i = vec2i(floor(p));
  let f = fract(p) - 0.5;
  let over = ((i.x + i.y) & 1) == 0;
  let across = select(f.x, f.y, over);
  let along = select(f.y, f.x, over);
  let thread = sqrt(max(1.0 - 3.4 * across * across, 0.0)) * (0.65 + 0.35 * cos(along * 3.1));
  let slub = noise(w, vec2i(9, 140), 441u) + noise(w, vec2i(140, 9), 442u);
  let strokes = noise(uv + 0.02 * warp2(uv, 5, 443u), vec2i(34, 12), 444u) * 0.6 + noise(uv, vec2i(90, 40), 445u) * 0.4;
  let varnish = fbm(uv, vec2i(6, 6), 5u, 446u);
  let relief = 0.055 * thread + 0.03 * slub + 0.12 * strokes;
  return Surf(vec3f(1.0), 0.5, relief, 0.36 + 0.14 * varnish + 0.07 * strokes, 1.0);
}

/** Woven silk with large pomegranates: the pattern is the weave's sheen, more than its colour. */
fn damask(uv: vec2f, px: f32) -> Surf {
  let col = floor(uv.x * 2.0);
  let q = vec2f(abs(fract(uv.x * 2.0) - 0.5) * 2.0, fract(uv.y + 0.5 * col)); // mirrored half
  let y = q.y - 0.5;
  let a = atan2(y, q.x);
  let rad = length(vec2f(q.x * 0.9, y * 1.5));
  // The fruit, its crown of leaves, and an ogee of stems around it.
  let fruit = rad - 0.26 - 0.035 * cos(a * 6.0);
  let core = rad - 0.13;
  let scales_ = abs(sin(a * 9.0 + rad * 42.0));
  let petals = rad - 0.44 - 0.09 * pow(abs(cos(a * 4.0 + 0.4)), 0.7);
  let ogee = abs(q.x - 0.86 * (0.5 + 0.5 * cos(q.y * TAU))) - 0.045;
  let leaf = length(vec2f(q.x - 0.7, abs(y) - 0.3) * vec2f(1.3, 0.9)) - 0.1 - 0.05 * cos(a * 14.0);
  let soft = 0.006;
  var pat = smoothstep(soft, -soft, ogee);
  pat = max(pat, smoothstep(soft, -soft, leaf));
  pat = max(pat, smoothstep(soft, -soft, petals) * (1.0 - smoothstep(soft, -soft, fruit - 0.03)));
  pat = max(pat, smoothstep(soft, -soft, fruit) * step(0.35, scales_) * (1.0 - smoothstep(soft, -soft, core - 0.02)));
  pat = max(pat, smoothstep(soft, -soft, core));
  let rib = noise(uv, vec2i(500, 12), 460u);
  let weft = noise(uv, vec2i(14, 500), 461u);
  let cloud = fbm(uv, vec2i(3, 3), 4u, 462u);
  let tone = 0.74 + 0.2 * pat + 0.05 * select(rib, weft, pat > 0.5) + 0.05 * cloud;
  let relief = 0.12 * pat + 0.06 * select(rib, weft, pat > 0.5);
  let rough = mix(0.72, 0.46, pat) + 0.06 * rib;
  return Surf(vec3f(tone), 0.5, relief, rough, 1.0);
}

/** Honed limestone slabs of 1 m with shells and seams. */
fn limestone(uv: vec2f, px: f32) -> Surf {
  let cell = wrap(vec2i(floor(uv * vec2f(2.0, 4.0) + vec2f(0.5 * f32(i32(floor(uv.y * 4.0)) & 1), 0.0))), vec2i(2, 4));
  let r = rand4(cell, 480u);
  let m = fract(uv * vec2f(2.0, 4.0) + vec2f(0.5 * f32(i32(floor(uv.y * 4.0)) & 1), 0.0)) * vec2f(1200.0, 600.0);
  let q = uv + r.xy;
  let cloud = fbm(q + 0.05 * warp2(q, 5, 481u), vec2i(4, 7), 6u, 482u);
  let bed = noise(q + 0.02 * warp2(q, 6, 483u), vec2i(3, 40), 484u);
  let shell = worley(q + 0.004 * warp2(q, 70, 485u), vec2i(120, 160), 486u);
  let fossil = smoothstep(0.34, 0.2, shell.f1) * step(shell.rand.z, 0.22);
  let pit = cover(shell.f1 * 20.0 - 0.4 - 2.0 * shell.rand.w, px) * step(0.86, shell.rand.z);
  let grain = noise(uv, vec2i(460, 460), 487u);
  var tone = 0.88 + (r.z - 0.5) * 0.07 + 0.13 * cloud + 0.035 * bed + 0.03 * grain + 0.05 * fossil - 0.3 * pit;
  var colour = vec3f(tone) * mix(vec3f(1.01, 1.0, 0.97), vec3f(1.02, 0.985, 0.93), sat(0.5 + 1.5 * cloud));
  let e = min(min(m.x, 1200.0 - m.x), min(m.y, 600.0 - m.y));
  let joint = cover(e - 1.5, px);
  colour = mix(colour, vec3f(0.45, 0.42, 0.38), joint);
  let relief = -1.4 * joint - 0.7 * pit + 0.25 * cloud + 0.05 * grain;
  let rough = 0.42 + 0.1 * cloud + 0.25 * pit + 0.3 * joint - 0.05 * fossil;
  return Surf(colour, 0.6, relief, rough, 1.0 - 0.4 * joint - 0.3 * pit);
}

/** Sea sand: ripples of a hand's width, grains, bits of shell. */
fn sand(uv: vec2f, px: f32) -> Surf {
  let w = warp2(uv, 4, 500u);
  let q = uv + vec2f(0.05, 0.035) * w;
  let phase = q.y * 17.0 + 0.35 * noise(uv, vec2i(7, 5), 501u);
  let t = abs(fract(phase) - 0.5) * 2.0;
  let crest = smoothstep(0.0, 1.0, t) * (0.7 + 0.3 * noise(uv, vec2i(9, 9), 502u));
  let grain = noise(uv, vec2i(420, 420), 503u);
  let cloud = fbm(uv, vec2i(5, 5), 5u, 504u);
  let bits = worley(uv, vec2i(130, 130), 505u);
  let shell = smoothstep(0.3, 0.2, bits.f1) * step(bits.rand.z, 0.05);
  let dark = smoothstep(0.26, 0.18, bits.f1) * step(0.95, bits.rand.z);
  var tone = 0.8 + 0.1 * crest + 0.12 * cloud + 0.08 * grain;
  tone = mix(tone, 1.12, shell * 0.8) * (1.0 - 0.55 * dark);
  let relief = 9.0 * crest + 2.5 * cloud + 0.35 * grain + 0.8 * (shell + dark);
  return Surf(vec3f(tone) * mix(vec3f(1.0, 0.97, 0.92), vec3f(1.02, 1.0, 0.98), crest), 0.5, relief, 0.9, 0.72 + 0.28 * crest);
}

/** Rough rock, layered and cracked, with what grows on it in its hollows. */
fn rock(uv: vec2f, px: f32) -> Surf {
  let w = warp2(uv, 5, 510u);
  let q = uv + 0.05 * w;
  let big = fbm(q, vec2i(4, 5), 6u, 511u);
  let ridge = 1.0 - abs(fbm(q + 0.03 * w, vec2i(6, 9), 5u, 512u)) * 2.0;
  let plate = worley(q, vec2i(7, 9), 513u);
  let crack = 1.0 - smoothstep(0.0, 0.07, plate.f2 - plate.f1);
  let fine = fbm(uv, vec2i(60, 60), 4u, 514u);
  let growth = smoothstep(0.05, 0.4, fbm(uv, vec2i(9, 9), 5u, 515u) - 0.3 * big);
  let tone = 0.74 + 0.34 * big + 0.14 * ridge + 0.16 * fine + 0.1 * (plate.rand.x - 0.5) - 0.35 * crack;
  let colour = mix(vec3f(1.0, 0.98, 0.95), vec3f(0.78, 0.95, 0.72), growth * 0.7);
  let relief = 55.0 * big + 18.0 * ridge + 9.0 * fine + 14.0 * (plate.rand.y - 0.5) - 26.0 * crack;
  return Surf(vec3f(max(tone, 0.1)) * colour, 0.5, relief, 0.82 + 0.12 * fine, sat(0.85 + 0.4 * big - 0.5 * crack));
}

/** Pale stone as the saw and the pick left it: courses of a metre, slanting strokes, seams of ochre. */
fn hewn(uv: vec2f, px: f32) -> Surf {
  let row = floor(uv.y * 5.0);
  let r = rand4(vec2i(i32(row), 3), 520u);
  let up = fract(uv.y * 5.0) * 1000.0; // mm
  let w = warp2(uv, 6, 521u);
  // Strokes lean the other way in every second course.
  let lean = select(-1.0, 1.0, (i32(row) & 1) == 0);
  let s = uv.x * 90.0 + lean * uv.y * 60.0 + 0.6 * w.x;
  let stroke = noise(vec2f(fract(s / 90.0), uv.y), vec2i(90, 14), 522u);
  let groove = smoothstep(0.1, 0.7, abs(fract(s) - 0.5) * 2.0);
  let cloud = fbm(uv + 0.05 * w, vec2i(4, 6), 6u, 523u);
  let grain = noise(uv, vec2i(430, 430), 524u);
  let ochre = smoothstep(0.1, 0.5, fbm(uv + 0.08 * w, vec2i(3, 11), 5u, 525u));
  let ledge = cover(min(up, 1000.0 - up) - 7.0 - 5.0 * cloud, px);
  let tone = 0.84 + 0.12 * cloud + 0.05 * stroke + 0.04 * groove + 0.05 * grain + 0.08 * (r.x - 0.5) - 0.3 * ledge;
  let colour = mix(vec3f(1.0, 0.985, 0.95), vec3f(1.05, 0.87, 0.62), ochre * 0.45);
  let relief = 2.6 * groove + 3.0 * stroke + 7.0 * cloud + 0.4 * grain + 4.0 * (r.y - 0.5) - 12.0 * ledge;
  return Surf(vec3f(tone) * colour, 0.5, relief, 0.8 + 0.08 * grain, 1.0 - 0.5 * ledge - 0.06 * (1.0 - groove));
}

/** Panels of a station: 1.2 x 0.6 m, rounded, with a row of screws and here and there a hatch. */
fn hull(uv: vec2f, px: f32) -> Surf {
  let g = uv * vec2f(2.0, 4.0);
  let cell = wrap(vec2i(floor(g)), vec2i(2, 4));
  let r = rand4(cell, 530u);
  let m = fract(g) * vec2f(1200.0, 600.0);
  let c = abs(m - vec2f(600.0, 300.0)) - vec2f(600.0, 300.0) + 24.0;
  let edge = -(length(max(c, vec2f(0.0))) + min(max(c.x, c.y), 0.0) - 24.0);
  let gap = cover(edge - 3.0, px);
  let round_off = 1.0 - smoothstep(3.0, 9.0, edge);
  let along = vec2f(m.x - 100.0 * floor(m.x / 100.0) - 50.0, min(m.y, 600.0 - m.y) - 22.0);
  let screw = cover(length(along) - 4.0, px);
  let slot = cover(abs(along.x + along.y) - 0.8, px) * screw;
  // A smaller lid in one of three.
  let k = abs(m - vec2f(600.0, 300.0)) - vec2f(230.0, 130.0);
  let lid = length(max(k, vec2f(0.0))) + min(max(k.x, k.y), 0.0) - 30.0;
  let line = cover(abs(lid) - 1.4, px) * step(r.z, 0.34);
  let grain = noise(uv, vec2i(450, 450), 531u);
  let wear = fbm(uv, vec2i(7, 7), 5u, 532u);
  let tone = 0.9 + 0.05 * (r.x - 0.5) + 0.025 * wear - 0.55 * gap - 0.25 * screw - 0.3 * slot - 0.45 * line;
  let relief = -4.0 * gap - 1.5 * round_off + 0.8 * screw - 1.0 * slot - 1.6 * line + 0.05 * grain;
  return Surf(vec3f(tone), 0.5, relief, 0.42 + 0.06 * wear + 0.05 * grain + 0.3 * gap, 1.0 - 0.6 * gap - 0.3 * line);
}

/** Full-grain leather, a little worn. */
fn leather(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.004 * warp2(uv, 30, 540u);
  let a = worley(q, vec2i(120, 120), 541u);
  let b = worley(q, vec2i(230, 230), 542u);
  let crease = 1.0 - smoothstep(0.02, 0.22, a.f2 - a.f1);
  let fine = 1.0 - smoothstep(0.02, 0.25, b.f2 - b.f1);
  let cloud = fbm(uv, vec2i(4, 4), 5u, 543u);
  let tone = 0.86 + 0.16 * cloud - 0.16 * crease - 0.07 * fine + 0.05 * (a.rand.x - 0.5);
  let relief = -0.22 * crease - 0.08 * fine + 0.1 * cloud;
  return Surf(vec3f(tone), 0.5, relief, 0.5 + 0.12 * crease - 0.14 * cloud, 1.0 - 0.3 * crease);
}

/** The surface of the sea from below: its height is 0 along a net of bright lines, where the sun comes through. */
fn ripples(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.05 * warp2(uv, 4, 550u);
  let a = worley(q, vec2i(7, 7), 551u);
  let b = worley(q + 0.03 * warp2(uv, 9, 552u), vec2i(11, 11), 553u);
  let net = min((a.f2 - a.f1) * 1.25, (b.f2 - b.f1) * 1.5 + 0.05);
  let shade = smoothstep(0.02, 0.62, net);
  return Surf(vec3f(0.6 + 0.4 * (1.0 - shade)), shade, 30.0 * shade, 0.2, 1.0);
}

fn paint_surface(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    case 0u: { return polished(uv, px); }
    case 1u: { return oak(uv, px); }
    case 2u: { return herringbone(uv, px); }
    case 3u: { return plaster(uv, px); }
    case 4u: { return steel(uv, px); }
    case 5u: { return painted(uv, px); }
    case 6u: { return marble(uv, px); }
    case 7u: { return concrete(uv, px); }
    case 8u: { return fabric(uv, px); }
    case 9u: { return gilt(uv, px); }
    case 10u: { return canvas(uv, px); }
    case 11u: { return damask(uv, px); }
    case 12u: { return limestone(uv, px); }
    case 13u: { return sand(uv, px); }
    case 14u: { return rock(uv, px); }
    case 15u: { return hewn(uv, px); }
    case 16u: { return hull(uv, px); }
    case 17u: { return leather(uv, px); }
    default: { return ripples(uv, px); }
  }
}
