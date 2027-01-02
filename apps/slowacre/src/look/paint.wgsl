// What Marrow and the farm on her back are made of. surface.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Horn of the shell. v runs away from a seam, ring by ring of growth; u along it, with rays as on a star tortoise. */
fn paint_scute(uv: vec2f, px: f32) -> Surf {
  let q = uv + vec2f(0.02, 0.012) * warp2(uv, 6, 1u);
  let ring = abs(fract(q.y * 9.0) * 2.0 - 1.0);
  let fine = noise(q, vec2i(5, 74), 2u);
  let cloud = fbm(uv, vec2i(4), 5u, 3u);
  let ray = smoothstep(0.17, 0.05, abs(fract(q.x * 3.0 + 0.5) - 0.5) + 0.05 * noise(q, vec2i(9, 7), 5u));
  let lichen = worley(uv + 0.05 * warp2(uv, 9, 9u), vec2i(7), 6u);
  let spot = smoothstep(0.36, 0.3, lichen.f1) * step(0.72, lichen.rand.w);
  let edge = smoothstep(0.24, 0.0, ring);
  var tint = mix(vec3f(0.235, 0.155, 0.085), vec3f(0.4, 0.27, 0.125), ray * 0.6);
  tint *= 0.85 + 0.4 * cloud + 0.12 * fine - 0.26 * edge;
  tint = mix(tint, mix(vec3f(0.44, 0.45, 0.33), vec3f(0.62, 0.42, 0.1), step(0.9, lichen.rand.z)), spot * 0.4);
  return Surf(tint, 0.5, 14.0 * smoothstep(0.0, 0.3, ring) + 3.0 * fine + 5.0 * cloud + 4.0 * spot, 0.6 - 0.14 * ray + 0.3 * spot, 1.0 - 0.45 * edge);
}

/** Her skin: small plates between deep folds. */
fn paint_hide(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.035 * warp2(uv, 4, 11u);
  let big = worley(q, vec2i(9, 13), 12u);
  let small = worley(q, vec2i(31, 40), 13u);
  let gap = smoothstep(0.02, 0.2, big.f2 - big.f1);
  let pore = smoothstep(0.02, 0.24, small.f2 - small.f1);
  let fold = abs(fbm(q * vec2f(1.0, 1.0), vec2i(3, 9), 4u, 14u));
  let crease = smoothstep(0.0, 0.07, fold);
  let cloud = fbm(uv, vec2i(3), 4u, 15u);
  var tint = mix(vec3f(0.21, 0.19, 0.12), vec3f(0.42, 0.38, 0.25), gap * (0.55 + 0.45 * pore));
  tint *= (0.88 + 0.5 * cloud + 0.16 * (big.rand.z - 0.5)) * mix(0.5, 1.0, crease);
  return Surf(tint, 0.5, 26.0 * gap + 6.0 * pore + 30.0 * crease, 0.78 - 0.14 * gap, 0.45 + 0.35 * gap + 0.2 * crease);
}

/** Planks side by side along v. */
fn paint_planks(uv: vec2f, px: f32) -> Surf {
  let board = floor(uv.x * 7.0);
  let r = rand4(vec2i(i32(board) % 7, 3), 30u);
  let q = vec2f(uv.x, uv.y + r.x) + 0.008 * warp2(uv, 3, 31u);
  let grain = noise(q, vec2i(110, 3), 32u) + 0.5 * noise(q, vec2i(260, 8), 33u);
  let knot = worley(vec2f(uv.x, uv.y * 0.5 + r.y), vec2i(7, 3), 34u);
  let eye = smoothstep(0.2, 0.05, knot.f1) * step(0.75, knot.rand.w);
  let edge = min(fract(uv.x * 7.0), 1.0 - fract(uv.x * 7.0));
  let gap = smoothstep(0.015, 0.05, edge);
  let tint = vec3f(0.8 + 0.2 * r.z + 0.16 * grain) * mix(vec3f(1.0), vec3f(0.5, 0.4, 0.33), eye) * mix(0.25, 1.0, gap);
  return Surf(tint, 0.5, 9.0 * gap + 1.6 * grain - 2.0 * eye, 0.72 + 0.1 * grain, mix(0.4, 1.0, gap));
}

/** Sawn or carved wood without joints. */
fn paint_wood(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.012 * warp2(uv, 3, 40u);
  let grain = noise(q, vec2i(3, 80), 41u) + 0.5 * noise(q, vec2i(9, 210), 42u);
  let ring = sin(q.y * TAU * 11.0 + 5.0 * noise(q, vec2i(2, 6), 43u)) * 0.5 + 0.5;
  return Surf(vec3f(0.76 + 0.18 * grain + 0.16 * ring), 0.5, 1.8 * grain, 0.68 + 0.1 * grain, 1.0);
}

/** Shingles in rows, v up the roof. */
fn paint_shingle(uv: vec2f, px: f32) -> Surf {
  let rows = 7.0;
  let row = floor(uv.y * rows);
  let p = vec2f(uv.x * 6.0 + 0.5 * (row % 2.0), uv.y * rows);
  let cell = floor(p);
  let r = rand4(vec2i(i32(cell.x) % 6, i32(cell.y) % 7), 50u);
  let f = fract(p);
  let round = length(vec2f((f.x - 0.5) * 1.1, min(f.y - 0.42, 0.0) * 1.3));
  let on = smoothstep(0.54, 0.5, round);
  let grain = noise(uv, vec2i(150, 12), 51u);
  let moss = smoothstep(0.15, 0.4, fbm(uv, vec2i(4), 5u, 52u));
  var tint = vec3f(0.72 + 0.4 * (r.x - 0.35) + 0.12 * grain) * mix(0.32, 1.0, on) * (0.72 + 0.28 * smoothstep(0.0, 0.5, f.y));
  tint = mix(tint, vec3f(0.24, 0.36, 0.1), moss * 0.45);
  return Surf(tint, 0.5, on * (9.0 - 6.0 * f.y) + grain + 5.0 * moss, 0.8, mix(0.4, 1.0, on));
}

/** Lime plaster, patched by hand. */
fn paint_plaster(uv: vec2f, px: f32) -> Surf {
  let trowel = fbm(uv + 0.06 * warp2(uv, 4, 60u), vec2i(6), 5u, 61u);
  let damp = smoothstep(0.1, 0.5, fbm(uv, vec2i(2), 5u, 62u));
  return Surf(vec3f(0.94, 0.92, 0.88) * (0.92 + 0.2 * trowel - 0.14 * damp), 0.5, 5.0 * trowel, 0.9, 1.0);
}

fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let weave = sin(uv.x * TAU * 90.0) * sin(uv.y * TAU * 90.0);
  let cloud = fbm(uv, vec2i(5), 4u, 70u);
  let fold = noise(uv, vec2i(7, 2), 71u);
  return Surf(vec3f(0.9 + 0.12 * cloud + 0.05 * weave + 0.08 * fold), 0.5, 0.5 * weave + 5.0 * fold, 0.92, 1.0);
}

/** Black soil in furrows along v. */
fn paint_soil(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.02 * warp2(uv, 5, 80u);
  let furrow = sin(q.x * TAU * 5.0) * 0.5 + 0.5;
  let crumb = worley(q, vec2i(34), 81u);
  let small = worley(q, vec2i(90), 82u);
  let lump = smoothstep(0.55, 0.1, crumb.f1) * crumb.rand.x;
  let straw = scratches(uv, 14, 2.0, px, 2.0, 83u);
  var tint = vec3f(0.085, 0.052, 0.03) * (0.7 + 0.7 * lump + 0.4 * furrow + 0.35 * small.rand.x);
  tint = mix(tint, vec3f(0.38, 0.29, 0.14), straw * 0.6);
  return Surf(tint, furrow, 22.0 * furrow + 14.0 * lump + 4.0 * small.f1, 0.95, 0.55 + 0.45 * furrow);
}

/** Cushions of moss. */
fn paint_moss(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.03 * warp2(uv, 6, 90u);
  let pad = worley(q, vec2i(11), 91u);
  let tip = worley(q, vec2i(70), 92u);
  let soft = smoothstep(0.75, 0.0, pad.f1);
  let tint = mix(vec3f(0.045, 0.075, 0.015), vec3f(0.23, 0.3, 0.05), soft * 0.8 + 0.2 * tip.rand.x) * (0.8 + 0.4 * pad.rand.y);
  return Surf(tint, soft, 26.0 * soft + 5.0 * smoothstep(0.5, 0.0, tip.f1), 0.95, 0.4 + 0.6 * soft);
}

/** Wicker: rods over and under. */
fn paint_wicker(uv: vec2f, px: f32) -> Surf {
  let p = uv * vec2f(12.0, 24.0);
  let over = sin((p.x + floor(p.y)) * 3.14159) ;
  let rod = sqrt(max(0.0, 1.0 - pow(fract(p.y) * 2.0 - 1.0, 2.0)));
  let h = rod * (0.6 + 0.4 * over);
  let grain = noise(uv, vec2i(40, 160), 95u);
  return Surf(vec3f(0.55 + 0.45 * h + 0.1 * grain), 0.5, 12.0 * h, 0.8, 0.4 + 0.6 * h);
}

/** Iron and copper that hands have been on. */
fn paint_metal(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.03 * warp2(uv, 4, 100u), vec2i(4), 5u, 101u);
  let spot = smoothstep(0.15, 0.45, fbm(uv, vec2i(9), 4u, 102u));
  let scr = scratches(uv, 7, 1.0, px, 1.0, 103u);
  return Surf(vec3f(0.9 + 0.2 * cloud - 0.35 * spot + 0.1 * scr), 0.5, 1.5 * cloud, 0.42 + 0.25 * spot, 1.0);
}

/** Red rock in layers, one above the other, for walls hundreds of metres high. v is up. */
fn paint_redrock(uv: vec2f, px: f32) -> Surf {
  let q = uv + vec2f(0.03, 0.012) * warp2(uv, 4, 110u);
  let layer = fbm(q, vec2i(1, 14), 4u, 111u) + 0.6 * noise(q, vec2i(2, 40), 112u);
  let crack = smoothstep(0.0, 0.05, abs(noise(q, vec2i(9, 2), 113u)));
  let grit = noise(uv, vec2i(120), 114u);
  let band = smoothstep(0.12, 0.3, layer);
  var tint = mix(vec3f(0.4, 0.135, 0.06), vec3f(0.62, 0.31, 0.16), band);
  tint = mix(tint, vec3f(0.7, 0.5, 0.34), smoothstep(0.42, 0.6, layer));
  return Surf(tint * (0.88 + 0.14 * grit) * mix(0.6, 1.0, crack), 0.5, 160.0 * layer + 90.0 * crack + 6.0 * grit, 0.92, mix(0.6, 1.0, crack));
}

/** Leaves and stalks of what is grown: veins along v. */
fn paint_leaf(uv: vec2f, px: f32) -> Surf {
  let rib = smoothstep(0.05, 0.0, abs(fract(uv.x * 4.0) - 0.5));
  let vein = noise(uv, vec2i(60, 14), 120u);
  let cloud = fbm(uv, vec2i(5), 4u, 121u);
  return Surf(vec3f(0.86 + 0.25 * cloud + 0.1 * vein + 0.18 * rib), 0.5, 1.5 * vein + 2.0 * rib, 0.6, 1.0);
}
