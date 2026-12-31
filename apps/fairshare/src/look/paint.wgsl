// What the Department is made of. surface.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Smooth old plaster under many coats of paint: trowel waves, a few hairlines. */
fn paint_plaster(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.03 * warp2(uv, 3, 1u);
  let cloud = fbm(q, vec2i(3), 5u, 2u);
  let trowel = noise(q, vec2i(5, 17), 3u) + 0.5 * noise(q, vec2i(23, 9), 4u);
  let grain = noise(uv, vec2i(260), 5u);
  let crack = smoothstep(0.985, 1.0, 1.0 - abs(fbm(uv + 0.06 * warp2(uv, 5, 6u), vec2i(3), 4u, 7u)) * 1.2);
  return Surf(vec3f(0.93 + 0.07 * cloud - 0.03 * grain) * (1.0 - 0.12 * crack), 0.5, 1.1 * trowel + 0.12 * grain - 0.3 * crack, 0.82 + 0.08 * cloud, 1.0);
}

/** Terrazzo: chips of marble in cement, ground flat and polished. */
fn paint_terrazzo(uv: vec2f, px: f32) -> Surf {
  let big = worley(uv + 0.004 * warp2(uv, 30, 10u), vec2i(34), 11u);
  let small = worley(uv + 0.002 * warp2(uv, 60, 12u), vec2i(92), 13u);
  let chip = smoothstep(0.05, 0.09, big.f2 - big.f1 - 0.1 + 0.16 * (big.rand.z - 0.5)) * step(0.36, big.rand.w);
  let bit = smoothstep(0.06, 0.12, small.f2 - small.f1 - 0.12) * step(0.55, small.rand.w);
  let cloud = fbm(uv, vec2i(3), 4u, 14u);
  let warm = mix(vec3f(0.62, 0.36, 0.24), vec3f(1.0, 0.95, 0.84), smoothstep(0.1, 0.7, big.rand.z));
  let dark = mix(warm, vec3f(0.23, 0.25, 0.24), step(0.86, big.rand.z));
  var tint = vec3f(0.74, 0.72, 0.67) * (0.95 + 0.08 * cloud);
  tint = mix(tint, mix(vec3f(0.9, 0.86, 0.78), vec3f(0.4, 0.4, 0.38), step(0.6, small.rand.z)), bit * 0.8);
  tint = mix(tint, dark, chip);
  let worn = smoothstep(0.0, 0.4, fbm(uv, vec2i(4), 4u, 15u));
  return Surf(tint, 1.0, 0.03 * chip, 0.24 + 0.1 * worn + 0.05 * (1.0 - chip), 1.0);
}

fn grain(q: vec2f, seed: u32) -> vec2f {
  let wave = noise(q, vec2i(2, 7), seed);
  let ring = sin(q.y * TAU * 9.0 + 5.0 * wave) * 0.5 + 0.5;
  let fine = noise(q, vec2i(4, 130), seed + 1u) + 0.5 * noise(q, vec2i(9, 300), seed + 2u);
  return vec2f(ring, fine);
}
/** Oiled oak, along u. */
fn paint_wood(uv: vec2f, px: f32) -> Surf {
  let g = grain(uv + 0.012 * warp2(uv, 3, 20u), 21u);
  let pore = smoothstep(0.35, 0.8, noise(uv, vec2i(18, 420), 25u));
  let tint = vec3f(0.8, 0.77, 0.72) * (0.86 + 0.16 * g.x + 0.12 * g.y) * (1.0 - 0.35 * pore);
  return Surf(tint, 0.5, 0.35 * g.y - 0.5 * pore, 0.42 + 0.12 * g.x + 0.12 * pore, 1.0);
}

/** Old brass that many hands have polished. */
fn paint_brass(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.03 * warp2(uv, 4, 32u), vec2i(3), 5u, 33u);
  let spot = smoothstep(0.24, 0.5, fbm(uv, vec2i(9), 4u, 34u));
  let scr = scratches(uv, 6, 1.0, px, 1.4, 35u);
  let tint = mix(vec3f(1.0, 0.98, 0.94), vec3f(0.5, 0.42, 0.32), 0.25 * smoothstep(-0.1, 0.5, cloud) + 0.35 * spot);
  return Surf(tint, 1.0 - 0.4 * spot, -0.4 * scr, 0.24 + 0.18 * spot + 0.08 * cloud, 1.0);
}

/** Wrapping paper: fibres, folds that were smoothed out. */
fn paint_paper(uv: vec2f, px: f32) -> Surf {
  let fibre = noise(uv + 0.01 * warp2(uv, 16, 40u), vec2i(40, 210), 41u) + noise(uv, vec2i(230, 60), 42u);
  let fold = 1.0 - abs(noise(uv + 0.02 * warp2(uv, 4, 43u), vec2i(4, 5), 44u));
  let crease = smoothstep(0.93, 1.0, fold);
  let cloud = fbm(uv, vec2i(4), 4u, 45u);
  return Surf(vec3f(0.92 + 0.07 * cloud + 0.035 * fibre + 0.07 * crease), 0.5, 0.25 * fibre + 1.1 * crease, 0.62 + 0.1 * cloud, 1.0);
}

/** A leaf with its ribs, for uv from 0 to 1; everything around it is cut away by the mesh. */
fn paint_leaf(uv: vec2f, px: f32) -> Surf {
  let rib = abs(fract(uv.y * 9.0 + abs(uv.x - 0.5) * 5.0) - 0.5);
  let vein = smoothstep(0.42, 0.5, rib);
  let cloud = fbm(uv, vec2i(4), 4u, 50u);
  let tint = vec3f(0.85 + 0.2 * cloud) + vec3f(0.1, 0.12, 0.02) * vein;
  return Surf(tint, 0.5, -0.8 * vein, 0.5 + 0.12 * cloud, 1.0);
}

/** Glazed tiles, 8 by 8, each a little different. */
fn paint_tile(uv: vec2f, px: f32) -> Surf {
  let p = uv * vec2f(8.0, 16.0) + vec2f(0.5 * floor(fract(uv.y * 8.0) * 2.0), 0.0);
  let cell = vec2i(floor(p));
  let f = fract(p);
  let r = rand4(wrap(cell, vec2i(8, 16)), 60u);
  let edge = min(min(f.x, 1.0 - f.x) * 2.0, min(f.y, 1.0 - f.y));
  let glaze = smoothstep(0.02, 0.07, edge);
  let pool = smoothstep(0.0, 0.3, edge);
  let cloud = fbm(uv, vec2i(9), 4u, 61u);
  let tint = mix(vec3f(0.42, 0.4, 0.36), vec3f(0.8 + 0.2 * r.x + 0.1 * cloud) * (0.86 + 0.14 * pool), glaze);
  return Surf(tint, glaze, 1.6 * glaze + 0.5 * pool + 0.3 * (r.y - 0.5) * f.x, mix(0.9, 0.16 + 0.06 * r.z, glaze), mix(0.6, 1.0, glaze));
}

/** Bricks under whitewash, for the cellar. */
fn paint_brick(uv: vec2f, px: f32) -> Surf {
  let row = floor(uv.y * 20.0);
  let p = vec2f(uv.x * 6.0 + 0.5 * (row - 2.0 * floor(row / 2.0)), uv.y * 20.0);
  let r = rand4(wrap(vec2i(floor(p)), vec2i(6, 20)), 70u);
  let wob = 0.05 * warp2(uv, 24, 71u);
  let f = fract(p) + wob;
  let edge = min(min(f.x, 1.0 - f.x) * 3.2, min(f.y, 1.0 - f.y));
  let brick = smoothstep(0.05, 0.16, edge);
  let rough = fbm(uv, vec2i(40), 4u, 72u);
  let worn = smoothstep(0.02, 0.35, fbm(uv, vec2i(5), 5u, 73u) + 0.3 * (r.x - 0.5));
  let clay = mix(vec3f(0.62, 0.3, 0.2), vec3f(0.42, 0.2, 0.15), r.y) * (0.9 + 0.3 * rough);
  let wash = vec3f(0.86, 0.82, 0.74) * (0.94 + 0.12 * rough);
  let tint = mix(wash * mix(0.8, 1.0, brick), clay, worn * brick);
  return Surf(tint, brick, 5.0 * brick + 1.2 * rough, 0.86, mix(0.55, 1.0, brick));
}

fn paint_leather(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv + 0.01 * warp2(uv, 14, 80u), vec2i(70), 81u);
  let bump = smoothstep(0.0, 0.35, c.f2 - c.f1);
  let cloud = fbm(uv, vec2i(4), 4u, 82u);
  return Surf(vec3f(0.84 + 0.12 * bump + 0.1 * cloud), 0.5, 0.35 * bump + 0.5 * cloud, 0.5 - 0.08 * bump + 0.12 * cloud, 1.0);
}

/** A floor of herringbone. */
fn paint_boards(uv: vec2f, px: f32) -> Surf {
  // Blocks of 1 by 4 in a field of 8 by 8 cells, laid zigzag.
  let p = uv * 8.0;
  let c = vec2i(floor(p));
  let k = wrap(vec2i(c.x - c.y, 0), vec2i(8)).x;
  let flat_ = k < 4;
  var along: f32;
  var across: f32;
  var id: vec2i;
  if flat_ {
    along = f32(k) + fract(p.x);
    across = fract(p.y);
    id = vec2i(c.x - k, c.y);
  } else {
    // wide in y
    let j = 7 - k;
    along = f32(j) + fract(p.y);
    across = fract(p.x);
    id = vec2i(c.x, c.y - j);
  }
  let r = rand4(wrap(id, vec2i(8)), select(90u, 91u, flat_));
  let q = vec2f(along / 8.0 + r.x, (across + floor(r.y * 7.0)) / 8.0);
  let g = grain(q + 0.01 * warp2(uv, 4, 92u), 93u);
  let edge = min(min(across, 1.0 - across), min(along, 4.0 - along));
  let gap = smoothstep(0.012, 0.04, edge);
  let tint = vec3f(0.8, 0.76, 0.7) * (0.72 + 0.34 * r.z + 0.1 * g.x + 0.1 * g.y) * mix(0.35, 1.0, gap);
  return Surf(tint, gap, 0.7 * gap + 0.25 * g.y, 0.34 + 0.14 * r.w + 0.1 * g.x, mix(0.6, 1.0, gap));
}

fn paint_grass(uv: vec2f, px: f32) -> Surf {
  let blade = noise(uv, vec2i(140, 90), 100u) + noise(uv, vec2i(90, 170), 101u);
  let cloud = fbm(uv, vec2i(5), 5u, 102u);
  return Surf(vec3f(0.8 + 0.25 * cloud + 0.16 * blade), 0.5, 6.0 * blade, 0.95, 0.85 + 0.15 * blade);
}
