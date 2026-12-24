// The ground, painted: see surface.wgsl in the shell for the tools. Colours are linear and as measured in
// daylight; the materials in ground.ts only shift them.

/** Blades of grass lying over each other: how high the topmost is (0..1) and which one it is. */
fn ground_blades(uv: vec2f, per: i32, wide: f32, px: f32, size: f32, seed: u32) -> vec2f {
  var top = vec2f(0.0);
  for (var k = 0u; k < 3u; k++) {
    let bent = uv + 0.004 * vec2f(noise(uv, vec2i(9), seed + 40u + k), noise(uv, vec2i(9), seed + 50u + k));
    let blade = scratches(bent, per + i32(k) * 7, wide, px, size, seed + k * 5u);
    let high = blade * (0.55 + 0.2 * f32(k));
    if high > top.x {
      top = vec2f(high, fract(blade * 7.3 + f32(k) * 0.37));
    }
  }
  return top;
}

/** Stones in a bed: x how high (0 between them), y which one, z distance to the edge in cells. */
fn ground_stones(uv: vec2f, per: i32, seed: u32) -> vec3f {
  let bent = uv + 0.18 / f32(per) * vec2f(noise(uv, vec2i(per * 2), seed + 3u), noise(uv, vec2i(per * 2), seed + 4u));
  let c = worley(bent, vec2i(per), seed);
  let edge = c.f2 - c.f1;
  let dome = sqrt(clamp(1.0 - c.f1 * c.f1 * 1.4, 0.0, 1.0));
  return vec3f(smoothstep(0.03, 0.22, edge) * dome, c.rand.z, edge);
}

/** Cracks where the cells of a wandering net meet: 1 in the crack. */
fn ground_cracks(uv: vec2f, per: i32, wide: f32, seed: u32) -> f32 {
  let wander = vec2f(fbm(uv, vec2i(per * 2), 3u, seed + 7u), fbm(uv, vec2i(per * 2), 3u, seed + 9u));
  let c = worley(uv + 0.3 / f32(per) * wander, vec2i(per), seed);
  return 1.0 - smoothstep(wide * 0.3, wide, c.f2 - c.f1);
}

fn ground_grass(uv: vec2f, px: f32, seed: u32) -> Surf {
  let patches = fbm(uv, vec2i(3), 4u, seed);
  let clumps = fbm(uv, vec2i(11), 3u, seed + 20u);
  let b = ground_blades(uv, 46, 2.6, px, 2.0, seed + 60u);
  let fine = ground_blades(uv, 83, 1.8, px, 2.0, seed + 90u);
  let high = clamp(0.4 * b.x + 0.35 * fine.x + 0.3 * clumps + 0.25, 0.0, 1.0);
  let green = mix(vec3f(0.085, 0.125, 0.026), vec3f(0.2, 0.24, 0.056), clamp(0.5 + 0.7 * patches + 0.5 * (b.y - 0.5), 0.0, 1.0));
  let dry = vec3f(0.36, 0.295, 0.13);
  var c = mix(green, dry, smoothstep(0.62, 0.95, b.y) * 0.65 + 0.25 * smoothstep(0.1, 0.5, patches));
  let soil = vec3f(0.05, 0.036, 0.022);
  c = mix(soil, c, smoothstep(0.12, 0.42, high));
  return Surf(c * (0.72 + 0.55 * high), high, 24.0 * high, 0.86, mix(0.45, 1.0, high));
}

fn paint_turf(uv: vec2f, px: f32) -> Surf {
  var s = ground_grass(uv, px, 100u);
  // Clover and a daisy here and there.
  let c = worley(uv, vec2i(23), 140u);
  let leaf = step(0.72, c.rand.w) * smoothstep(0.3, 0.22, c.f1);
  s.tint = mix(s.tint, vec3f(0.05, 0.13, 0.03), leaf * 0.7);
  let d = worley(uv, vec2i(17), 150u);
  let daisy = step(0.9, d.rand.w) * smoothstep(0.1, 0.07, d.f1);
  s.tint = mix(s.tint, mix(vec3f(0.75), vec3f(0.6, 0.4, 0.03), smoothstep(0.04, 0.03, d.f1)), daisy);
  return s;
}

fn paint_rimegrass(uv: vec2f, px: f32) -> Surf {
  var s = ground_grass(uv, px, 300u);
  // Rime sits on what stands up, in needles.
  let needles = scratches(uv, 97, 1.2, px, 2.0, 340u);
  let rime = clamp(smoothstep(0.1, 0.55, s.height + 0.3 * fbm(uv, vec2i(5), 4u, 350u)) + 0.5 * needles, 0.0, 1.0);
  s.tint = mix(s.tint * vec3f(0.55, 0.62, 0.7), vec3f(0.6, 0.69, 0.78), rime * 0.86);
  s.rough = mix(0.8, 0.5, rime);
  s.relief += 3.0 * rime;
  return s;
}

fn paint_leaves(uv: vec2f, px: f32) -> Surf {
  let damp = fbm(uv, vec2i(3), 4u, 200u);
  var high = 0.2 + 0.15 * fbm(uv, vec2i(19), 3u, 201u);
  var c = vec3f(0.045, 0.03, 0.018) * (1.0 + 0.6 * damp);
  // Beech leaves in layers, the last ones on top; each an oval with a rib.
  for (var k = 0u; k < 8u; k++) {
    let l = worley(uv + vec2f(0.013, 0.029) * f32(k), vec2i(21 + i32(k) * 3), 210u + k);
    let a = l.rand.z * TAU;
    let d = vec2f(dot(l.d, vec2f(cos(a), sin(a))), dot(l.d, vec2f(-sin(a), cos(a))));
    let oval = length(d * vec2f(1.0, 1.75 + l.rand.w)) + 0.02 * noise(uv, vec2i(90), 220u + k);
    let on = smoothstep(0.47, 0.43, oval) * step(0.2, l.rand.w);
    let rib = 1.0 - smoothstep(0.0, 0.035, abs(d.y));
    let age = fract(l.rand.w * 5.1 + l.rand.z);
    var leaf = mix(vec3f(0.17, 0.075, 0.026), vec3f(0.31, 0.165, 0.062), age);
    leaf = mix(leaf, vec3f(0.09, 0.05, 0.028), step(0.75, fract(age * 3.7)));
    leaf *= (1.0 - 0.25 * rib) * (0.62 + 0.065 * f32(k));
    c = mix(c, leaf, on);
    high = mix(high, 0.25 + 0.07 * f32(k) + 0.25 * d.y * d.y - 0.03 * rib, on);
  }
  // Moss covers part of it.
  let moss = smoothstep(0.06, 0.3, fbm(uv, vec2i(4), 5u, 240u));
  let tufts = 0.5 + 0.5 * fbm(uv, vec2i(61), 3u, 241u);
  c = mix(c, mix(vec3f(0.03, 0.055, 0.012), vec3f(0.1, 0.15, 0.03), tufts), moss);
  high = mix(high, 0.45 + 0.4 * tufts, moss);
  // Twigs.
  let twig = scratches(uv, 7, 3.5, px, 2.0, 250u);
  c = mix(c, vec3f(0.1, 0.075, 0.055), smoothstep(0.2, 0.5, twig));
  high = max(high, 0.8 * smoothstep(0.1, 0.6, twig));
  return Surf(c, high, 20.0 * high, mix(0.72, 0.95, moss), mix(0.5, 1.0, high));
}

/** Broken faces: each cell is a plane with its own tilt, so that rock has edges and not only bumps. */
fn ground_facets(uv: vec2f, per: vec2i, seed: u32) -> vec2f {
  let bent = uv + 0.22 / vec2f(per) * vec2f(fbm(uv, per * 2, 4u, seed + 1u), fbm(uv, per * 2, 4u, seed + 2u));
  let c = worley(bent, per, seed);
  let plane = 0.5 + 0.35 * (c.rand.z - 0.5) + dot(c.d, c.rand.wx - 0.5) * 0.75;
  return vec2f(plane, c.f2 - c.f1);
}

fn ground_rock(uv: vec2f, px: f32, seed: u32) -> Surf {
  let big = fbm(uv, vec2i(2, 3), 6u, seed);
  let grain = fbm(uv, vec2i(37), 4u, seed + 1u);
  // Beds lie level on walls: v is up there.
  let bed = fbm(vec2f(uv.x, uv.y + 0.02 * big), vec2i(2, 23), 4u, seed + 2u);
  let blocks = ground_facets(uv, vec2i(4, 7), seed + 3u);
  let chips = ground_facets(uv, vec2i(13, 21), seed + 8u);
  // Only some joints are open.
  let open = smoothstep(-0.1, 0.35, fbm(uv, vec2i(3), 3u, seed + 12u));
  let joints = (1.0 - smoothstep(0.0, 0.05, blocks.y)) * open;
  let pits = smoothstep(0.2, 0.05, worley(uv, vec2i(47), seed + 5u).f1) * smoothstep(0.0, 0.3, grain);
  let high = clamp(0.12 + 0.5 * blocks.x + 0.2 * chips.x + 0.25 * big + 0.16 * bed + 0.06 * grain - 0.25 * joints - 0.05 * pits, 0.0, 1.0);
  return Surf(vec3f(1.0 + 0.28 * grain + 0.3 * bed + 0.25 * (blocks.x - 0.5)), high, 150.0 * high, 0.88, 1.0 - 0.5 * joints - 0.15 * pits);
}

fn paint_limestone(uv: vec2f, px: f32) -> Surf {
  var s = ground_rock(uv, px, 400u);
  let stain = fbm(uv, vec2i(5, 2), 5u, 420u);
  var c = mix(vec3f(0.31, 0.29, 0.255), vec3f(0.44, 0.415, 0.365), s.height) * s.tint;
  c = mix(c, vec3f(0.33, 0.235, 0.14), 0.45 * smoothstep(0.1, 0.45, stain));
  // Lichen: pale rings and dark crusts.
  let l = worley(uv + 0.02 * fbm(uv, vec2i(9), 3u, 421u), vec2i(13), 430u);
  // Few and ragged: laid large on a far wall, round ones would look like a pattern of dots.
  let crust = step(0.8, l.rand.w)
    * smoothstep(0.34, 0.2, l.f1 + 0.22 * noise(uv, vec2i(37), 432u) + 0.1 * noise(uv, vec2i(70), 431u));
  c = mix(c, select(vec3f(0.09, 0.09, 0.08), vec3f(0.42, 0.43, 0.32), l.rand.z > 0.45), crust * 0.6);
  c *= mix(0.62, 1.0, smoothstep(0.15, 0.4, s.height));
  s.tint = c;
  return s;
}

fn paint_chalk(uv: vec2f, px: f32) -> Surf {
  var s = ground_rock(uv, px, 500u);
  var c = mix(vec3f(0.5, 0.485, 0.43), vec3f(0.68, 0.665, 0.61), s.height);
  // Rows of dark flint.
  let row = abs(fract(uv.y * 4.0 + 0.05 * fbm(uv, vec2i(4), 3u, 520u)) - 0.5);
  let f = worley(uv, vec2i(31, 40), 521u);
  let flint = smoothstep(0.06, 0.03, row) * smoothstep(0.42, 0.34, f.f1) * step(0.68, f.rand.w);
  c = mix(c, vec3f(0.06, 0.06, 0.065), flint);
  let wash = smoothstep(0.1, 0.5, fbm(uv, vec2i(9, 2), 4u, 530u));
  s.tint = c * mix(vec3f(1.0), vec3f(0.82, 0.84, 0.72), wash) * mix(0.75, 1.0, smoothstep(0.15, 0.4, s.height));
  s.rough = mix(0.93, 0.35, flint);
  s.relief = 0.7 * s.relief + 6.0 * flint;
  return s;
}

fn paint_beach(uv: vec2f, px: f32) -> Surf {
  // Ripples left by the water, a grain that can just be seen, bits of shell.
  let bent = uv.y * 13.0 + 1.3 * fbm(uv, vec2i(3), 3u, 600u);
  let wave = 0.5 + 0.5 * sin(TAU * bent + 0.6 * sin(TAU * bent));
  let soft = 0.5 + 0.5 * fbm(uv, vec2i(4), 4u, 601u);
  let grain = noise(uv, vec2i(190), 602u);
  let high = clamp(0.25 + 0.4 * wave * soft + 0.3 * soft + 0.05 * grain, 0.0, 1.0);
  var c = mix(vec3f(0.36, 0.29, 0.19), vec3f(0.52, 0.445, 0.31), high) * (1.0 + 0.16 * grain);
  let p = worley(uv, vec2i(37), 610u);
  let shell = step(0.88, p.rand.w) * smoothstep(0.2, 0.13, p.f1);
  c = mix(c, mix(vec3f(0.62, 0.58, 0.5), vec3f(0.16, 0.14, 0.12), step(0.5, p.rand.z)), shell);
  return Surf(c, high, 11.0 * high + 4.0 * shell, 0.9, 1.0);
}

fn paint_redearth(uv: vec2f, px: f32) -> Surf {
  // Dried mud: plates that curl up at their edges, smaller cracks within, dust and pebbles.
  let deep = ground_cracks(uv, 8, 0.1, 700u);
  let fine = ground_cracks(uv, 21, 0.09, 710u);
  let plate = worley(uv, vec2i(8), 700u);
  let swell = 0.5 + 0.5 * fbm(uv, vec2i(5), 5u, 720u);
  let grain = fbm(uv, vec2i(70), 2u, 721u);
  var high = 0.45 + 0.25 * swell + 0.12 * (1.0 - smoothstep(0.1, 0.5, plate.f2 - plate.f1)) + 0.05 * grain;
  high = clamp(high - 0.55 * deep - 0.13 * fine, 0.0, 1.0);
  var c = mix(vec3f(0.24, 0.085, 0.036), vec3f(0.42, 0.185, 0.085), clamp(swell + 0.35 * (plate.rand.z - 0.5), 0.0, 1.0));
  c = mix(c, vec3f(0.48, 0.27, 0.15), 0.5 * smoothstep(0.1, 0.5, fbm(uv, vec2i(3), 4u, 730u)));
  let s = ground_stones(uv, 29, 740u);
  let pebble = step(0.93, s.y) * s.x;
  c = mix(c, vec3f(0.3, 0.17, 0.11) * (0.6 + s.y), smoothstep(0.15, 0.35, pebble));
  high = max(high, 0.75 * pebble);
  c *= (1.0 + 0.2 * grain) * mix(0.3, 1.0, 1.0 - deep) * mix(0.75, 1.0, 1.0 - fine);
  return Surf(c, high, 26.0 * high, 0.92, 1.0 - 0.6 * deep);
}

fn paint_trodden(uv: vec2f, px: f32) -> Surf {
  // Packed earth with stones worn flat into it, dry grass blown in.
  let packed = 0.5 + 0.5 * fbm(uv, vec2i(4), 5u, 800u);
  let grain = fbm(uv, vec2i(90), 2u, 801u);
  var c = mix(vec3f(0.17, 0.12, 0.073), vec3f(0.3, 0.23, 0.145), packed) * (1.0 + 0.22 * grain);
  var high = 0.3 + 0.25 * packed + 0.04 * grain;
  for (var k = 0u; k < 2u; k++) {
    let s = ground_stones(uv, 11 + i32(k) * 18, 810u + k * 10u);
    let stone = step(0.8, s.y) * smoothstep(0.1, 0.5, s.x);
    c = mix(c, mix(vec3f(0.18, 0.165, 0.14), vec3f(0.33, 0.3, 0.26), fract(s.y * 9.0)) * (1.0 + 0.15 * grain), stone);
    high = mix(high, 0.55 + 0.3 * s.x, stone);
  }
  let straw = scratches(uv, 19, 1.5, px, 2.5, 830u);
  c = mix(c, vec3f(0.42, 0.34, 0.17), 0.7 * straw);
  return Surf(c, high, 22.0 * high, 0.9, mix(0.7, 1.0, high));
}

fn paint_snow(uv: vec2f, px: f32) -> Surf {
  // Blown into low ridges, with a crust.
  let drift = fbm(vec2f(uv.x, uv.y), vec2i(3, 7), 5u, 900u);
  let crust = fbm(uv, vec2i(60), 3u, 901u);
  let high = clamp(0.5 + 0.55 * drift + 0.06 * crust, 0.0, 1.0);
  let c = mix(vec3f(0.62, 0.68, 0.77), vec3f(0.82, 0.84, 0.87), high);
  return Surf(c, high, 45.0 * high, 0.55 + 0.15 * crust, 1.0);
}

fn paint_gravel(uv: vec2f, px: f32) -> Surf {
  // Three sizes of stone, small ones between large ones.
  var c = vec3f(0.1, 0.09, 0.075);
  var high = 0.08;
  for (var k = 0u; k < 3u; k++) {
    let per = array<i32, 3>(41, 19, 9)[k];
    let s = ground_stones(uv + 0.31 * f32(k), per, 1000u + k * 10u);
    let there = step(array<f32, 3>(0.0, 0.38, 0.6)[k], s.y) * smoothstep(0.02, 0.2, s.x);
    let grain = fbm(uv, vec2i(per * 5), 3u, 1040u + k);
    let own = fract(s.y * 13.7);
    var stone = mix(vec3f(0.2, 0.19, 0.175), vec3f(0.42, 0.395, 0.35), own) * (1.0 + 0.3 * grain);
    stone = mix(stone, vec3f(0.33, 0.23, 0.15), 0.6 * step(0.86, fract(own * 5.3)));
    c = mix(c, stone * (0.55 + 0.5 * s.x), there);
    high = mix(high, 0.25 + 0.22 * f32(k) + 0.3 * s.x, there);
  }
  return Surf(c, high, 60.0 * high, 0.85, mix(0.35, 1.0, smoothstep(0.1, 0.6, high)));
}
