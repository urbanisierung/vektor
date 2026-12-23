// Surface layers of the museum, in the order of `Layer` in materials.ts. surface.wgsl is prepended.
// Tints multiply the material's colour (about 0.8 on average); `pictures` holds absolute colours.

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
  colour *= mix(vec3f(1.0), vec3f(0.6, 0.52, 0.42), late);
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

fn felt(uv: vec2f, px: f32) -> Surf {
  let a = fibres(uv, 90, 0.22, px, 0.5, 110u);
  let b = fibres(uv + vec2f(0.37, 0.13), 130, 0.16, px, 0.5, 112u);
  let c = fibres(uv + vec2f(0.11, 0.59), 55, 0.2, px, 0.5, 114u);
  let mat = fbm(uv, vec2i(60, 60), 3u, 116u);
  let cloud = fbm(uv, vec2i(4, 4), 4u, 117u);
  var tone = 0.74 + cloud * 0.16 + mat * 0.2;
  tone = mix(tone, 0.55 + 0.6 * a.y, a.x * 0.75);
  tone = mix(tone, 0.55 + 0.55 * b.y, b.x * 0.65);
  tone += c.x * (c.y - 0.35) * 0.5;
  let relief = a.x * 0.28 + b.x * 0.2 + c.x * 0.25 + mat * 0.5;
  return Surf(vec3f(tone), 0.5, relief, 0.95, sat(0.82 + 0.18 * (a.x + b.x) + mat * 0.2));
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

fn stone(uv: vec2f, px: f32) -> Surf {
  let w = warp2(uv, 9, 130u);
  let cloud = fbm(uv + 0.06 * w, vec2i(4, 4), 6u, 131u);
  let mid = fbm(uv + 0.01 * w, vec2i(30, 30), 4u, 132u);
  let grain = noise(uv, vec2i(420, 420), 133u);
  let sand = worley(uv, vec2i(300, 300), 134u);
  let pore = worley(uv + 0.004 * w, vec2i(75, 75), 135u);
  let hole = cover(pore.f1 * 20.0 - 1.0 - 4.0 * pore.rand.w * pore.rand.w, px) * step(pore.rand.z, 0.3);
  let shell = worley(uv + 0.006 * warp2(uv, 40, 136u), vec2i(34, 34), 137u);
  let bit = cover(abs(length(shell.d * vec2f(1.0, 2.2)) - 0.22) * 44.0 - 1.2, px) * step(shell.rand.z, 0.16);
  let bed = noise(uv + 0.03 * w, vec2i(2, 17), 138u);
  var tone = 0.83 + cloud * 0.26 + mid * 0.14 + grain * 0.05 + (sand.rand.z - 0.5) * 0.09 + bed * 0.05;
  tone *= 1.0 - 0.4 * hole;
  tone = mix(tone, 1.0, bit * 0.6);
  let grime = smoothstep(0.02, 0.4, fbm(uv, vec2i(3, 3), 5u, 139u));
  var colour = vec3f(tone) * mix(vec3f(1.0), vec3f(0.82, 0.74, 0.62), grime);
  colour *= mix(vec3f(1.0, 0.99, 0.97), vec3f(0.97, 0.99, 1.02), sat(0.5 + mid * 2.0));
  let relief = mid * 1.2 + grain * 0.16 + (0.5 - sand.f1) * 0.25 - hole * 1.6 + bit * 0.25 + cloud * 1.5;
  return Surf(colour, 0.6, relief, 0.72 + mid * 0.15 + hole * 0.15, 1.0 - 0.3 * hole);
}

fn bronze(uv: vec2f, px: f32) -> Surf {
  let w = warp2(uv, 7, 140u);
  let form = fbm(uv + 0.07 * w, vec2i(4, 4), 6u, 141u);
  let fine = fbm(uv + 0.01 * w, vec2i(36, 36), 3u, 142u);
  let grain = noise(uv, vec2i(400, 400), 143u);
  let run = noise(uv + vec2f(0.01 * w.x, 0.0), vec2i(46, 4), 144u);
  // Verdigris gathers in the hollows and runs down from them.
  let low = -form - 0.45 * fine + 0.14 * run * smoothstep(-0.2, 0.3, -form);
  let patina = smoothstep(0.1, 0.34, low + 0.05 * grain);
  let crust = smoothstep(0.28, 0.42, low + 0.12 * grain);
  let rub = smoothstep(0.05, 0.4, form + 0.3 * fine);

  var colour = vec3f(0.68 + 0.25 * fine + 0.06 * grain) * mix(vec3f(1.0), vec3f(1.2, 1.12, 0.95), rub);
  colour *= mix(vec3f(1.0), vec3f(0.55, 0.52, 0.55), smoothstep(0.0, 0.35, -form + 0.3 * run));
  let green = mix(vec3f(0.26, 0.68, 0.72), vec3f(0.4, 1.0, 1.0), crust) * (0.8 + 0.5 * grain + 0.4 * fine);
  colour = mix(colour, green, patina * 0.92);
  let speck = worley(uv, vec2i(90, 90), 145u);
  let spot = cover(speck.f1 * 11.0 - 1.0 - 2.5 * speck.rand.w, px) * step(speck.rand.z, 0.14);
  colour = mix(colour, vec3f(0.45, 0.9, 0.9), spot * 0.6);
  let rough = mix(0.34 - 0.1 * rub + 0.08 * fine, 0.72, patina);
  let relief = form * 0.7 + fine * 0.35 + crust * 0.25 + spot * 0.2 + grain * 0.05;
  return Surf(colour, 0.6, relief, rough, 1.0);
}

fn painted(uv: vec2f, px: f32) -> Surf {
  let peel = noise(uv, vec2i(150, 150), 150u) + 0.5 * noise(uv, vec2i(290, 290), 151u);
  let cloud = fbm(uv, vec2i(3, 3), 5u, 152u);
  let dirt = smoothstep(0.0, 0.45, fbm(uv + 0.03 * warp2(uv, 6, 153u), vec2i(6, 6), 5u, 154u));
  var colour = vec3f(0.9 + cloud * 0.13) * mix(vec3f(1.0), vec3f(0.74, 0.7, 0.62), dirt);
  var rough = 0.34 + 0.22 * dirt + 0.05 * peel;
  var relief = peel * 0.07;
  var metal = 0.0;

  let jag = warp2(uv, 30, 155u);
  let c = worley(uv + 0.03 * jag, vec2i(11, 11), 156u);
  let group = smoothstep(-0.05, 0.3, noise(uv, vec2i(3, 3), 157u));
  if (c.rand.z < 0.3) {
    let mm = c.f1 * 90.0 - (2.0 + 14.0 * c.rand.w * c.rand.w) * group;
    metal = cover(mm, px) * step(0.05, group);
    let primer = cover(mm - 2.2, px) * step(0.05, group);
    colour = mix(colour, vec3f(0.62, 0.6, 0.58), primer);
    relief += 0.18 * primer - 0.4 * metal;
  }
  let scr = scratches(uv, 9, 0.45, px, 1.0, 158u);
  let deep = scratches(uv, 4, 0.7, px, 1.0, 160u);
  colour = mix(colour, vec3f(1.0), scr * 0.25);
  metal = max(metal, deep);
  relief -= 0.1 * scr + 0.2 * deep;
  // Bare steel: a tint cannot add colour, so it only shifts the paint towards grey.
  let bare = vec3f(0.3, 0.38, 0.95) * (0.9 + 0.3 * noise(uv, vec2i(250, 250), 161u));
  colour = mix(colour, bare, metal);
  rough = mix(rough, 0.28, metal);
  return Surf(colour, 0.7, relief, rough, 1.0);
}

// ---- Paintings ----

fn col(r: f32, g: f32, b: f32) -> vec3f {
  return vec3f(r, g, b) / 255.0;
}

fn n2(p: vec2f, f: f32, seed: u32) -> f32 {
  return fbm(p * f / 64.0, vec2i(64), 4u, seed);
}

struct Stroke {
  at: vec2f,     // centre of the stroke that lies on top here
  rand: vec4f,
  across: f32,   // -1..1 over its width
  body: f32,     // 0 at its rim
}

/** Elongated dabs on a jittered grid; the one with the highest priority wins. */
fn brush(p: vec2f, size: f32, long: f32, angle: f32, seed: u32) -> Stroke {
  let dir = vec2f(cos(angle), sin(angle));
  let g = p / size;
  let i = vec2i(floor(g));
  var best = Stroke(p, rand4(i + vec2i(99), seed), 0.0, 0.0);
  var top = -1.0;
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let n = i + vec2i(x, y);
      let r = rand4(n + vec2i(99), seed);
      let c = vec2f(n) + r.xy;
      let d = g - c;
      let l = vec2f(dot(d, dir) / long, dot(d, vec2f(-dir.y, dir.x)) / 0.72);
      let e = length(l) + 0.12 * noise(vec2f(l.x * 0.2, l.y) * 0.5 + r.zw, vec2i(5, 5), seed);
      if (e < 1.0 && r.z > top) {
        top = r.z;
        best = Stroke(c * size, rand4(n + vec2i(99), seed + 5u), l.y, 1.0 - e * e);
      }
    }
  }
  return best;
}

fn seascape(p: vec2f) -> vec3f {
  let hz = 0.4;
  let w = vec2f(n2(p, 3.0, 201u), n2(p, 3.0, 202u));
  var c: vec3f;
  if (p.y > hz) {
    let cl = n2(p * vec2f(1.0, 2.2) + w * 0.35, 3.0, 203u);
    c = mix(col(56.0, 68.0, 84.0), col(150.0, 152.0, 150.0), sat(cl * 2.4 + 0.35));
    c = mix(c, col(34.0, 40.0, 54.0), sat((p.y - 0.62) * 2.0 - cl * 2.0));
    // A break in the clouds.
    let glow = exp(-length((p - vec2f(0.66, 0.55)) * vec2f(1.8, 4.0)));
    c = mix(c, col(246.0, 214.0, 150.0), sat(glow * 1.9 + cl * 0.8 - 0.35));
    c = mix(c, col(104.0, 110.0, 112.0), sat(1.0 - (p.y - hz) * 9.0) * 0.6);
  } else {
    let depth = (hz - p.y) / hz;
    let swell = sin((p.y / (0.04 + depth) + w.x * 5.0 + p.x * 3.0) * 4.0);
    c = mix(col(52.0, 76.0, 80.0), col(12.0, 32.0, 40.0), sat(depth * 1.2));
    c = mix(c, col(72.0, 112.0, 104.0), sat(swell) * 0.6);
    let foam = n2(p * vec2f(1.0, 3.5) + w * 0.3, 9.0, 204u) + 0.2 * swell;
    c = mix(c, col(206.0, 216.0, 208.0), smoothstep(0.2, 0.42, foam) * sat(depth * 2.0));
    let shine = exp(-abs(p.x - 0.72) * 7.0) * sat(1.0 - depth * 1.6) * step(0.1, sin(p.y * 260.0 + w.y * 30.0));
    c = mix(c, col(232.0, 200.0, 140.0), shine);
  }
  // A ship heeling in the wind.
  let s = (p - vec2f(0.52, hz - 0.03)) / 1.6;
  let t = vec2f(s.x * 0.97 + s.y * 0.24, -s.x * 0.24 + s.y * 0.97);
  if (abs(t.x) < 0.1 - max(-t.y, 0.0) * 1.2 && t.y < 0.015 && t.y > -0.035) {
    c = col(28.0, 18.0, 16.0);
  }
  for (var k = 0; k < 3; k++) {
    let x = t.x - (f32(k) - 1.0) * 0.055;
    let top = 0.22 - abs(f32(k) - 1.0) * 0.05;
    if (abs(x) < 0.004 && t.y > 0.0 && t.y < top) {
      c = col(36.0, 24.0, 20.0);
    }
    let sy = (t.y - 0.03) / (top - 0.05);
    if (sy > 0.0 && sy < 1.0 && x - 0.012 * sin(sy * 3.0) > -0.006 && x < 0.04 * (1.0 - sy * 0.55) &&
        abs(sy - 0.5) > 0.03) {
      c = mix(col(232.0, 216.0, 180.0), col(96.0, 80.0, 68.0), sat(x * 22.0));
    }
  }
  // Rocks in the near corner.
  if (p.y < 0.2 - p.x * 0.4 + n2(p, 12.0, 205u) * 0.11) {
    c = mix(col(26.0, 22.0, 20.0), col(92.0, 78.0, 62.0), sat(n2(p, 22.0, 206u) * 2.5));
  }
  return c;
}

fn field(p: vec2f) -> vec3f {
  let w = vec2f(n2(p, 9.0, 211u), n2(p, 9.0, 212u));
  let fine = n2(p, 40.0, 213u);
  var c = col(92.0, 24.0, 28.0) * (1.0 + 0.5 * n2(p, 4.0, 214u));
  let q = p + w * 0.045 + fine * 0.015;
  let block = fn_box(q, vec2f(0.375, 0.69), vec2f(0.31, 0.22), 0.035);
  c = mix(c, mix(col(214.0, 82.0, 32.0), col(232.0, 134.0, 40.0), sat(n2(p, 5.0, 215u) * 2.0 + 0.4)), block);
  let low = fn_box(q, vec2f(0.375, 0.24), vec2f(0.31, 0.17), 0.04);
  c = mix(c, col(46.0, 14.0, 34.0) * (1.0 + 0.7 * n2(p, 7.0, 216u)), low);
  let band = fn_box(q, vec2f(0.375, 0.442), vec2f(0.31, 0.012), 0.02);
  c = mix(c, col(228.0, 168.0, 96.0), band * 0.75);
  return c;
}

fn fn_box(p: vec2f, at: vec2f, half: vec2f, soft: f32) -> f32 {
  let d = abs(p - at) - half;
  return 1.0 - smoothstep(-soft, soft, max(d.x, d.y));
}

fn moonscape(p: vec2f) -> vec3f {
  let moon = vec2f(1.08, 0.76);
  let lake = 0.34;
  var q = p;
  let water = p.y < lake;
  if (water) {
    q = vec2f(p.x + 0.02 * sin(p.y * 190.0 + 9.0 * n2(p, 8.0, 221u)), 2.0 * lake - p.y);
  }
  let md = length(q - moon);
  var c = mix(col(70.0, 104.0, 138.0), col(10.0, 18.0, 48.0), sat((q.y - 0.4) * 1.9));
  let cloud = n2(q * vec2f(1.0, 3.5), 5.0, 222u);
  c = mix(c, col(118.0, 134.0, 160.0), smoothstep(0.05, 0.35, cloud) * sat(1.0 - md * 1.3) * 0.8);
  c += col(120.0, 130.0, 120.0) * exp(-md * 9.0) * 0.55;
  if (md < 0.075) {
    c = col(245.0, 238.0, 205.0) * (1.0 - 0.3 * smoothstep(-0.05, 0.25, n2(q, 30.0, 223u)));
  }
  let h1 = 0.5 + 0.13 * n2(vec2f(q.x, 0.3), 3.0, 224u) + 0.02 * n2(vec2f(q.x, 0.1), 30.0, 225u);
  if (q.y < h1) {
    c = mix(col(40.0, 62.0, 90.0), col(22.0, 36.0, 60.0), sat((h1 - q.y) * 5.0));
  }
  let h2 = 0.41 + 0.14 * n2(vec2f(q.x + 3.0, 0.7), 4.0, 226u) + 0.025 * abs(n2(vec2f(q.x, 0.5), 60.0, 227u));
  if (q.y < h2) {
    c = col(12.0, 24.0, 32.0) * (1.0 + n2(q, 25.0, 228u));
  }
  // A lone pine.
  let t = q - vec2f(0.23, lake);
  if (abs(t.x) < 0.008 && t.y > 0.0 && t.y < 0.5) {
    c = col(10.0, 12.0, 14.0);
  }
  let tier = fract(t.y * 17.0);
  if (t.y > 0.1 && t.y < 0.55 && abs(t.x) < (0.55 - t.y) * 0.26 * (1.0 - tier * 0.75) + 0.03 * n2(q, 40.0, 229u)) {
    c = col(7.0, 14.0, 16.0);
  }
  if (water) {
    c *= 0.66;
    let glit = exp(-abs(p.x - moon.x) * 16.0) * smoothstep(0.1, 0.8, sin(p.y * 330.0 + 25.0 * n2(p, 12.0, 230u)));
    c = mix(c, col(220.0, 222.0, 190.0), sat(glit * 1.2));
  }
  if (p.y < 0.09 + 0.05 * n2(vec2f(p.x, 0.2), 6.0, 231u) + 0.04 * abs(n2(vec2f(p.x, 0.9), 90.0, 232u))) {
    c = col(12.0, 16.0, 14.0);
  }
  return c;
}

fn disc(p: vec2f, at: vec2f, r: f32) -> f32 {
  return 1.0 - smoothstep(r - 0.003, r + 0.003, length(p - at));
}

fn seg(p: vec2f, a: vec2f, b: vec2f) -> f32 {
  let e = b - a;
  return length(p - a - e * sat(dot(p - a, e) / dot(e, e)));
}

fn geometric(p: vec2f) -> vec3f {
  var c = col(214.0, 204.0, 180.0) * (1.0 + 0.25 * n2(p, 4.0, 241u));
  c = mix(c, col(178.0, 40.0, 30.0), fn_box(p, vec2f(0.22, 0.72), vec2f(0.17, 0.2), 0.003));
  c = mix(c, col(28.0, 58.0, 116.0), fn_box(p, vec2f(1.03, 0.17), vec2f(0.24, 0.11), 0.003));
  c = mix(c, col(222.0, 170.0, 36.0), disc(p, vec2f(0.88, 0.64), 0.2));
  c = mix(c, col(24.0, 22.0, 24.0), disc(p, vec2f(0.94, 0.68), 0.09));
  c = mix(c, col(60.0, 112.0, 100.0), disc(p, vec2f(0.45, 0.28), 0.13) * 0.85);
  // Triangle.
  let t = p - vec2f(0.55, 0.42);
  if (t.y > 0.0 && abs(t.x) < (0.42 - t.y) * 0.45) {
    c = mix(c, col(196.0, 86.0, 44.0), 0.82);
  }
  var line = min(seg(p, vec2f(0.08, 0.12), vec2f(1.36, 0.86)), seg(p, vec2f(0.3, 0.92), vec2f(0.82, 0.06)));
  line = min(line, seg(p, vec2f(0.05, 0.46), vec2f(0.62, 0.52)) + 0.002);
  line = min(line, abs(length(p - vec2f(0.45, 0.28)) - 0.17));
  c = mix(c, col(22.0, 20.0, 22.0), 1.0 - smoothstep(0.005, 0.008, line));
  for (var k = 0; k < 5; k++) {
    let o = vec2f(1.14 + f32(k) * 0.045, 0.38 + f32(k) * 0.035);
    c = mix(c, col(30.0, 28.0, 30.0), fn_box(p, o, vec2f(0.016, 0.07), 0.002));
  }
  return c;
}

/** A round vessel from a half-width profile, lit from the left. */
fn vessel(c: vec3f, p: vec2f, at: vec2f, h: f32, kind: i32, glaze: vec3f) -> vec3f {
  let v = (p.y - at.y) / h;
  if (v < 0.0 || v > 1.0) {
    return c;
  }
  var w: f32;
  if (kind == 0) {
    w = 0.14 + 0.19 * sin(sat(v / 0.7) * 3.14159) * step(v, 0.62) +
      step(0.62, v) * max(0.075, 0.24 - (v - 0.62) * 1.3) + 0.05 * smoothstep(0.92, 1.0, v);
  } else if (kind == 1) {
    w = 0.2 + 0.34 * sqrt(sat(v));
  } else {
    w = mix(0.3, 0.06, smoothstep(0.35, 0.66, v)) + 0.03 * smoothstep(0.93, 1.0, v) +
      0.03 * sin(sat(v / 0.4) * 3.14159);
  }
  w *= h;
  let x = (p.x - at.x) / w;
  if (abs(x) > 1.0) {
    return c;
  }
  let nz = sqrt(1.0 - x * x);
  let light = 0.16 + 1.0 * sat(-x * 0.65 + nz * 0.6) + 0.14 * sat(x - 0.6);
  var o = glaze * light;
  if (kind == 1 && abs(v - 0.62) < 0.07) {
    o *= 0.55;
  }
  o += col(255.0, 244.0, 222.0) * exp(-length(vec2f((x + 0.45) * 5.0, (v - 0.55) * 7.0))) * 0.8;
  if ((kind != 1 && v > 0.975) || (kind == 1 && v > 0.93)) {
    o = glaze * 0.35;
  }
  return o;
}

fn stillLife(p: vec2f) -> vec3f {
  var c = col(40.0, 28.0, 20.0) * (1.0 + 0.9 * n2(p, 4.0, 251u) + 0.8 * exp(-length(p - vec2f(0.3, 0.8)) * 2.5));
  if (p.y < 0.28) {
    c = mix(col(112.0, 66.0, 32.0), col(46.0, 24.0, 14.0), sat((0.26 - p.y) * 5.0));
    c *= 1.0 + 0.5 * n2(p * vec2f(0.3, 3.0), 12.0, 252u);
    if (p.y < 0.075) {
      c = col(30.0, 16.0, 10.0);
    }
    // A cloth hanging over the edge.
    let f = p.x - 1.06 - 0.03 * sin(p.y * 20.0);
    if (abs(f) < 0.16 - p.y * 0.1 && p.y < 0.215) {
      c = col(206.0, 196.0, 174.0) * (0.72 + 0.32 * sin(f * 55.0 + n2(p, 9.0, 253u) * 6.0));
    }
  }
  for (var k = 0; k < 3; k++) {
    let at = array<vec2f, 3>(vec2f(0.45, 0.2), vec2f(0.82, 0.2), vec2f(1.14, 0.19));
    let rx = array<f32, 3>(0.13, 0.15, 0.16);
    let d = (p - at[k] - vec2f(0.05, 0.01)) / vec2f(rx[k], 0.035);
    c *= 1.0 - 0.55 * sat(1.3 - length(d));
  }
  c = vessel(c, p, vec2f(0.45, 0.19), 0.66, 2, col(52.0, 94.0, 74.0));
  c = vessel(c, p, vec2f(0.82, 0.19), 0.48, 0, col(176.0, 96.0, 48.0));
  c = vessel(c, p, vec2f(1.14, 0.18), 0.2, 1, col(190.0, 188.0, 170.0));
  for (var k = 0; k < 4; k++) {
    let at = array<vec2f, 4>(vec2f(0.64, 0.175), vec2f(0.75, 0.15), vec2f(0.3, 0.16), vec2f(1.18, 0.385));
    let base = array<vec3f, 4>(col(184.0, 38.0, 26.0), col(218.0, 150.0, 34.0), col(206.0, 176.0, 44.0), col(166.0, 46.0, 30.0));
    let d = (p - at[k]) / 0.063;
    let l = length(d);
    if (l < 1.0) {
      let nz = sqrt(1.0 - l * l);
      c = base[k] * (0.18 + 1.05 * sat(dot(vec3f(d, nz), vec3f(-0.55, 0.55, 0.6)))) * (1.0 + 0.5 * n2(p, 60.0, 254u));
      c += vec3f(0.6) * exp(-length(d - vec2f(-0.4, 0.4)) * 8.0);
    }
  }
  return c;
}

fn oval(p: vec2f, at: vec2f, r: vec2f) -> f32 {
  return length((p - at) / r);
}

/** A sitter lit from the upper left against a dark ground. */
fn portrait(p: vec2f) -> vec3f {
  let w = vec2f(n2(p, 14.0, 261u), n2(p, 14.0, 262u));
  var c = col(30.0, 24.0, 18.0) * (1.0 + 0.6 * n2(p, 4.0, 263u)) +
    col(70.0, 52.0, 30.0) * exp(-length(p - vec2f(0.24, 0.66)) * 3.2);
  let head = vec2f(0.385, 0.64);
  // Hair behind.
  if (oval(p + w * 0.03, head + vec2f(0.025, 0.01), vec2f(0.185, 0.22)) < 1.0) {
    c = col(34.0, 20.0, 14.0) * (1.0 + n2(p * vec2f(3.0, 1.0), 30.0, 264u));
  }
  // Coat.
  let sh = 0.36 - pow(abs(p.x - 0.39) * 1.5, 2.0) + w.x * 0.03;
  if (p.y < sh) {
    c = col(24.0, 20.0, 22.0) * (1.0 + 1.4 * sat(0.39 - p.x) + n2(p * vec2f(3.0, 1.0), 9.0, 265u));
    let lapel = abs(abs(p.x - 0.39) - (0.02 + (p.y) * 0.3));
    c = mix(c, col(74.0, 56.0, 48.0), (1.0 - smoothstep(0.006, 0.016, lapel)) * 0.7);
  }
  // Neck and collar.
  if (abs(p.x - 0.385) < 0.066 && p.y < 0.56 && p.y > 0.33) {
    c = mix(col(150.0, 96.0, 66.0), col(62.0, 34.0, 26.0), sat((p.x - 0.35) * 10.0 + (p.y - 0.42) * 7.0));
  }
  let cx = abs(p.x - 0.39);
  if (p.y < 0.385 + cx * 0.35 && p.y > 0.25 + cx * 1.5 && cx < 0.13) {
    c = col(222.0, 214.0, 196.0) * (0.9 - 0.45 * sat((p.x - 0.34) * 6.0) + 0.2 * sin(p.x * 130.0 + w.y * 9.0) * 0.5);
  }
  // Face: a jaw that narrows to the chin.
  let d = p - head;
  let taper = 1.0 - 0.28 * sat(-d.y / 0.17);
  let face = length(d / vec2f(0.128 * taper, 0.178));
  if (face < 1.0) {
    let x = d.x / 0.128;
    let shade = sat(x * 1.1 + 0.25 + face * face * 0.3 - 0.1 * d.y / 0.17);
    var skin = mix(col(226.0, 176.0, 132.0), col(84.0, 46.0, 32.0), smoothstep(0.1, 0.95, shade));
    skin = mix(skin, col(188.0, 96.0, 74.0), exp(-length((d - vec2f(-0.058, -0.03)) * 26.0)) * 0.75);
    // Sockets, brows and eyes.
    for (var k = -1; k <= 1; k += 2) {
      let e = d - vec2f(f32(k) * 0.05, 0.018);
      skin = mix(skin, skin * 0.52, sat(1.3 - length(e / vec2f(0.033, 0.02))));
      skin = mix(skin, col(52.0, 30.0, 20.0), sat((1.1 - length((e - vec2f(0.0, 0.026)) / vec2f(0.036, 0.007))) * 2.0));
      if (length(e / vec2f(0.022, 0.009)) < 1.0) {
        skin = col(170.0, 140.0, 118.0) * (1.0 - 0.3 * sat(x));
      }
      if (length(e) < 0.0085) {
        skin = col(36.0, 22.0, 16.0);
      }
      skin = mix(skin, col(56.0, 30.0, 22.0), 1.0 - smoothstep(0.002, 0.005, abs(e.y - 0.01 + e.x * e.x * 12.0) + max(abs(e.x) - 0.022, 0.0)));
      skin = mix(skin, vec3f(1.0), (1.0 - smoothstep(0.002, 0.004, length(e - vec2f(-0.003, 0.003)))) * 0.9);
    }
    // Nose: lit ridge, shadow on the far side and below.
    let ny = sat((0.03 - d.y) / 0.085);
    if (d.y < 0.03 && d.y > -0.056) {
      skin = mix(skin, col(240.0, 196.0, 154.0), exp(-abs(d.x + 0.006) * 140.0) * 0.7);
      skin = mix(skin, col(96.0, 52.0, 36.0), exp(-abs(d.x - 0.008 - 0.012 * ny) * 130.0) * 0.75);
    }
    skin = mix(skin, col(74.0, 38.0, 28.0), sat(1.2 - length((d - vec2f(0.008, -0.062)) / vec2f(0.024, 0.009))));
    // Mouth.
    let m = d - vec2f(0.0, -0.092);
    skin = mix(skin, col(150.0, 66.0, 56.0), sat((1.15 - length((m + vec2f(0.0, 0.004)) / vec2f(0.042, 0.013))) * 2.5));
    skin = mix(skin, col(70.0, 28.0, 24.0), 1.0 - smoothstep(0.0015, 0.0045, abs(m.y - m.x * m.x * 5.0) + max(abs(m.x) - 0.038, 0.0)));
    skin = mix(skin, skin * 0.6, sat(1.0 - length((d - vec2f(0.005, -0.118)) / vec2f(0.035, 0.01))));
    skin *= 1.0 + 0.3 * n2(p, 45.0, 266u);
    c = mix(skin, c, smoothstep(0.93, 1.0, face));
  }
  // Forelock.
  if (oval(p + w * 0.02, head + vec2f(0.012, 0.15), vec2f(0.15, 0.062)) < 1.0) {
    c = mix(col(88.0, 56.0, 30.0), col(30.0, 18.0, 12.0), sat((p.x - 0.3) * 5.0)) * (1.0 + n2(p * vec2f(1.0, 3.0), 50.0, 267u));
  }
  return c;
}

fn cubist(p: vec2f) -> vec3f {
  var c = mix(col(150.0, 166.0, 170.0), col(62.0, 88.0, 112.0), sat((p.y - 0.55) * 2.6));
  let w = worley(p * 0.25, vec2i(2, 2), 271u);
  let sky = (w.f2 - w.f1);
  c *= 1.0 + 0.3 * (w.rand.z - 0.5) + 0.1 * smoothstep(0.0, 0.3, sky);
  if (p.y < 0.5 + 0.03 * sin(p.x * 6.0)) {
    c = mix(col(150.0, 124.0, 74.0), col(78.0, 92.0, 62.0), step(0.0, noise(p * 0.25 + p.yx * 0.1, vec2i(9, 9), 275u)));
    c *= 0.6 + p.y;
  }
  // Houses in four ranks, back to front.
  for (var row = 0; row < 4; row++) {
    for (var k = 0; k < 9; k++) {
      let r = rand4(vec2i(k, row), 272u);
      let s = rand4(vec2i(k, row), 273u);
      let at = vec2f((f32(k) + r.x * 0.8) * 0.175, 0.52 - f32(row) * 0.14 + (r.y - 0.5) * 0.11);
      let a = (r.z - 0.5) * 0.42;
      var d = p - at;
      d = vec2f(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a));
      let h = vec2f(0.05 + 0.045 * r.w, 0.06 + 0.07 * s.x);
      let palette = array<vec3f, 6>(col(196.0, 152.0, 86.0), col(162.0, 84.0, 52.0), col(118.0, 110.0, 98.0),
        col(214.0, 196.0, 160.0), col(78.0, 102.0, 116.0), col(132.0, 122.0, 68.0));
      var wall = palette[u32(s.y * 5.99)] * (1.0 - 0.1 * f32(3 - row));
      // Each house is split into a lit and a shaded facet.
      let split = d.x - (s.z - 0.5) * h.x - d.y * (s.w - 0.5);
      wall *= select(0.6, 1.12, split < 0.0);
      wall *= 1.0 + d.y / h.y * 0.16;
      let roof = d.y - h.y;
      if (roof > 0.0 && roof < h.x * 0.8 - abs(d.x) * 0.8) {
        c = mix(col(150.0, 62.0, 40.0), col(70.0, 36.0, 34.0), step(0.0, split));
      }
      if (abs(d.x) < h.x && abs(d.y) < h.y) {
        let cell = vec2f(d.x / h.x * 1.5 + 1.5, d.y / h.y * 2.0 + 2.0);
        let f = abs(fract(cell) - 0.5);
        if (f.x < 0.17 && f.y < 0.24 && rand4(vec2i(floor(cell)) + vec2i(k, row * 7), 274u).x < 0.6) {
          wall = col(34.0, 30.0, 34.0);
        }
        let edge = min(h.x - abs(d.x), h.y - abs(d.y));
        c = mix(col(30.0, 24.0, 22.0), wall, smoothstep(0.002, 0.007, edge));
      }
    }
  }
  return c;
}

fn garden(p: vec2f) -> vec3f {
  var c = mix(col(10.0, 26.0, 28.0), col(14.0, 30.0, 58.0), sat((p.y - 0.6) * 3.0));
  // Masses of foliage.
  for (var k = 0; k < 3; k++) {
    let l = worley(p * 0.25 + vec2f(f32(k) * 0.31), vec2i(9 + 5 * k), 281u + u32(k));
    let inside = p.y < 0.88 - 0.14 * f32(k) + n2(p, 7.0, 284u) * 0.25;
    if (inside && l.f1 < 0.75) {
      let leaf = mix(col(16.0, 52.0, 40.0), col(58.0, 104.0, 62.0), l.rand.z);
      c = mix(c, leaf * (0.55 + 0.25 * f32(k)) * (1.2 - l.f1 * 0.6 + sat(l.d.y) * 0.5), 0.85);
    }
  }
  // Path winding to a lantern.
  let cx = 0.72 + 0.17 * sin(p.y * 9.0) * (0.45 - p.y);
  let half = 0.02 + max(0.42 - p.y, 0.0) * 0.55;
  if (p.y < 0.42 && abs(p.x - cx) < half + 0.02 * n2(p, 20.0, 285u)) {
    c = col(88.0, 86.0, 92.0) * (0.55 + 0.9 * exp(-length(p - vec2f(0.74, 0.44)) * 4.0) + n2(p, 30.0, 286u));
  }
  let lamp = vec2f(0.75, 0.47);
  let dl = length(p - lamp);
  if (abs(p.x - lamp.x) < 0.006 && p.y > 0.36 && p.y < 0.47) {
    c = col(20.0, 16.0, 14.0);
  }
  c += col(255.0, 170.0, 60.0) * exp(-dl * 13.0) * 0.75;
  if (dl < 0.022) {
    c = col(255.0, 228.0, 150.0);
  }
  // Blossoms in drifts.
  for (var k = 0; k < 3; k++) {
    let f = worley(p * 0.25 + vec2f(0.13 * f32(k)), vec2i(17 + 4 * k), 290u + u32(k));
    let drift = n2(p + vec2f(f32(k) * 3.0, 0.0), 6.0, 293u + u32(k));
    if (f.rand.z < 0.5 && drift > 0.04 && p.y < 0.5 - 0.06 * f32(k) + drift * 0.3 && abs(p.x - cx) > half) {
      let petals = 0.3 + 0.1 * cos(atan2(f.d.y, f.d.x) * 5.0 + f.rand.w * 6.0);
      if (f.f1 < petals) {
        let hue = array<vec3f, 3>(col(220.0, 214.0, 232.0), col(208.0, 92.0, 132.0), col(236.0, 190.0, 70.0));
        c = hue[k] * (0.45 + 0.55 * f.rand.x) * select(1.0, 0.6, f.f1 < 0.08);
      }
    }
  }
  return c;
}

fn scene(k: i32, p: vec2f) -> vec3f {
  switch k {
    case 0: { return pow(seascape(p), vec3f(0.78)); }
    case 1: { return field(p); }
    case 2: { return pow(moonscape(p), vec3f(0.82)); }
    case 3: { return geometric(p); }
    case 4: { return stillLife(p); }
    case 5: { return pow(portrait(p), vec3f(0.72)); }
    case 6: { return cubist(p); }
    default: { return pow(garden(p), vec3f(0.85)); }
  }
}

fn pictures(uv: vec2f, px: f32) -> Surf {
  let cell = uv * vec2f(4.0, 2.0);
  let k = i32(floor(cell.x)) + 4 * (1 - i32(floor(cell.y)));
  let f = fract(cell);
  // Width over height; wide ones lie on their side in the cell (see PICTURES in exhibits.ts).
  var aspects = array<f32, 8>(1.5, 0.75, 1.5, 1.5, 1.4, 0.75, 1.4, 1.5);
  let aspect = aspects[k];
  var p = f;
  if (aspect > 1.0) {
    p = vec2f(1.0 - f.y, f.x);
  }
  // Both sides in units of the height, but the portrait formats keep their width at 0.75.
  p.x *= aspect;

  let flow = n2(p, 3.0, 300u + u32(k));
  var angle = flow * 5.0;
  var size = 0.016;
  var long = 1.9;
  var pull = 0.7;   // how much a whole stroke takes the colour of its centre
  var vary = 0.16;
  switch k {
    case 0: { angle = 0.15 + flow * 2.5; size = 0.012; long = 2.2; pull = 0.45; }
    case 1: { angle = flow * 0.8; size = 0.03; long = 2.6; vary = 0.09; pull = 0.3; }
    case 2: { angle = flow * 0.6; size = 0.012; long = 2.4; vary = 0.1; pull = 0.5; }
    case 3: { angle = 0.8 + flow; size = 0.012; long = 2.0; vary = 0.05; pull = 0.12; }
    case 4: { angle = 1.2 + flow * 3.0; size = 0.01; pull = 0.35; vary = 0.11; }
    case 5: { angle = 1.25 + flow * 2.5; size = 0.01; pull = 0.3; vary = 0.11; }
    case 6: { angle = 0.9 + flow * 0.8; size = 0.015; pull = 0.3; vary = 0.2; }
    default: { size = 0.013; long = 1.4; vary = 0.25; pull = 0.65; }
  }
  let s = brush(p, size, long, angle, 310u + u32(k));
  let fine = brush(p, size * 0.55, long * 1.3, angle + 0.35, 320u + u32(k));
  var at = mix(p, s.at, pull);
  var c = scene(k, at);
  c *= 1.0 + (s.rand.x - 0.5) * vary * 2.0 + (fine.rand.x - 0.5) * vary;
  c *= mix(vec3f(1.0), vec3f(1.0) + (s.rand.yzw - 0.5) * vary, 1.0);
  // Bristle furrows along the stroke.
  let bristle = sin(s.across * 11.0 + s.rand.w * 9.0) * s.body;
  c *= 1.0 + bristle * 0.05;
  // Canvas weave, showing where the paint is thin.
  let t = uv * 1024.0 * TAU / 4.0;
  let weave = sin(t.x) * sin(t.y);
  c *= 1.0 + 0.035 * weave;
  // Craquelure and old varnish.
  let cr = worley(uv + 0.002 * warp2(uv, 60, 330u), vec2i(150, 150), 331u);
  let crack = (1.0 - smoothstep(0.02, 0.09, cr.f2 - cr.f1)) * 0.6;
  c *= 1.0 - 0.18 * crack;
  c = pow(c, vec3f(0.86)) * vec3f(1.0, 0.965, 0.89);
  let edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  c *= 0.78 + 0.22 * smoothstep(0.0, 0.08, edge);

  let relief = s.body * 1.0 + fine.body * 0.4 + bristle * 0.22 + weave * 0.3 - crack * 0.2;
  return Surf(linear(clamp(c, vec3f(0.0), vec3f(1.0))), 0.5, relief, 0.48 - 0.08 * s.body + 0.06 * flow, 1.0);
}

fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    case 0u: { return marble(uv, px); }
    case 1u: { return plaster(uv, px); }
    case 2u: { return steel(uv, px); }
    case 3u: { return oak(uv, px); }
    case 4u: { return felt(uv, px); }
    case 5u: { return duct(uv, px); }
    case 6u: { return stone(uv, px); }
    case 7u: { return bronze(uv, px); }
    case 8u: { return painted(uv, px); }
    default: { return pictures(uv, px); }
  }
}
