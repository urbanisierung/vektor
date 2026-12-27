// The stuffs of house and garden, seen from very near. surface.wgsl of the shell is prepended. A unit is about 15 cm.

fn sat(x: f32) -> f32 {
  return clamp(x, 0.0, 1.0);
}
fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Enamel on tin: smooth, a few flecks, rubbed places. */
fn paint_enamel(uv: vec2f, px: f32) -> Surf {
  let dots = worley(uv + 0.01 * warp2(uv, 9, 1u), vec2i(26), 2u);
  let fleck = (1.0 - smoothstep(0.05, 0.16, dots.f1 / (0.3 + dots.rand.x))) * step(0.6, dots.rand.z);
  let chip = worley(uv + 0.04 * warp2(uv, 12, 3u), vec2i(4), 4u);
  let bare = cover((chip.f1 - 0.07 * chip.rand.w) * 400.0, px + 6.0) * step(0.72, chip.rand.z);
  let wave = fbm(uv, vec2i(5), 3u, 5u);
  var tint = vec3f(0.97 + 0.03 * wave);
  tint = mix(tint, vec3f(0.35, 0.4, 0.5), fleck * 0.5);
  tint = mix(tint, vec3f(0.06, 0.05, 0.05), bare);
  let scr = scratches(uv, 5, 2.0, px, 2.0, 6u);
  return Surf(tint, 0.6, 1.3 * wave - 5.0 * bare - scr, 0.16 + 0.5 * bare + 0.14 * scr + 0.04 * wave, 1.0);
}

/** Fired clay with lime and the marks of the wheel. */
fn paint_clay(uv: vec2f, px: f32) -> Surf {
  let turn = noise(uv + 0.003 * warp2(uv, 6, 10u), vec2i(2, 46), 11u);
  let cloud = fbm(uv, vec2i(3), 5u, 12u);
  let lime = smoothstep(0.05, 0.42, fbm(uv + 0.05 * warp2(uv, 5, 13u), vec2i(4), 5u, 14u));
  let grit = noise(uv, vec2i(210), 15u);
  let pit = worley(uv, vec2i(60), 16u);
  let hole = (1.0 - smoothstep(0.1, 0.3, pit.f1)) * step(0.75, pit.rand.z);
  var tint = vec3f(0.84 + 0.22 * cloud + 0.05 * turn + 0.05 * grit);
  tint = mix(tint, vec3f(1.0, 0.95, 0.9), lime * 0.4);
  tint *= 1.0 - 0.5 * hole;
  let moss = smoothstep(0.24, 0.5, fbm(uv, vec2i(5), 5u, 17u));
  tint = mix(tint, vec3f(0.34, 0.5, 0.25), moss * 0.45);
  return Surf(tint, 0.5 + 0.2 * cloud, 2.6 * turn + 1.2 * grit - 6.0 * hole + 4.0 * cloud, 0.82 + 0.1 * lime, 1.0 - 0.4 * hole);
}

/** Courses of old brick, 4 x 8 of them in a repeat. */
fn paint_brick(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.0022 * warp2(uv, 16, 20u);
  let p = w * vec2f(4.0, 8.0);
  let line = i32(floor(p.y));
  let x = p.x + 0.5 * f32(line & 1);
  let r = rand4(wrap(vec2i(i32(floor(x)), line), vec2i(4, 8)), 21u);
  let f = vec2f(fract(x), fract(p.y));
  let e = min(vec2f(min(f.x, 1.0 - f.x) * 2.0, min(f.y, 1.0 - f.y)), vec2f(0.5));
  let body = smoothstep(0.045, 0.1, min(e.x, e.y) + 0.02 * noise(uv, vec2i(60), 22u));
  let burn = fbm(uv + r.xy, vec2i(9), 5u, 23u);
  let grit = noise(uv, vec2i(230), 24u);
  let kinds = mix(vec3f(0.92, 0.8, 0.72), vec3f(0.74, 0.52, 0.45), r.x);
  var stone = kinds * (0.78 + 0.35 * r.y + 0.3 * burn + 0.08 * grit);
  stone = mix(stone, vec3f(0.24, 0.2, 0.2), step(0.86, r.z) * 0.6);
  let salt = smoothstep(0.12, 0.5, fbm(uv, vec2i(3), 5u, 25u));
  stone = mix(stone, vec3f(0.95, 0.92, 0.88), salt * 0.3);
  let mortar = vec3f(0.62, 0.58, 0.52) * (0.85 + 0.2 * grit + 0.2 * burn);
  let chip = worley(uv, vec2i(22), 26u);
  let hole = (1.0 - smoothstep(0.1, 0.35, chip.f1)) * step(0.82, chip.rand.z) * body;
  let high = body * (18.0 + 5.0 * (r.w - 0.5)) + 4.0 * burn + 1.6 * grit - 7.0 * hole;
  return Surf(mix(mortar, stone, body) * (1.0 - 0.3 * hole), 0.3 + 0.5 * body, high, 0.9, mix(0.55, 1.0, body));
}

/** Boards that have stood outside: grain along u, silver grey over brown. */
fn paint_board(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.006 * warp2(uv, 4, 30u);
  let row = i32(floor(uv.y * 4.0));
  let r = rand4(vec2i(row, 0), 31u);
  let knot = worley(q + vec2f(r.x, 0.0), vec2i(3, 9), 32u);
  let eye = exp(-7.0 * knot.f1) * step(0.6, knot.rand.z);
  let line = noise(q + vec2f(0.0, 0.02 * eye), vec2i(3, 120), 33u) + 0.6 * noise(q, vec2i(7, 260), 34u);
  let ring = sin((q.y * 60.0 + 5.0 * noise(q, vec2i(2, 8), 35u) + 12.0 * eye) * 6.283) * 0.5 + 0.5;
  let crack = smoothstep(0.55, 0.85, noise(q + r.y, vec2i(4, 70), 36u));
  let v = fract(uv.y * 4.0);
  let gap = cover((min(v, 1.0 - v) * 500.0) - 7.0, px);
  let grey = smoothstep(-0.2, 0.5, fbm(uv, vec2i(3), 4u, 37u) + 0.3 * (r.z - 0.5));
  var tint = mix(vec3f(0.92, 0.72, 0.5), vec3f(0.78, 0.74, 0.68), grey) * (0.72 + 0.2 * line + 0.14 * ring + 0.25 * (r.w - 0.5));
  tint *= 1.0 - 0.55 * crack - 0.5 * eye;
  tint = mix(tint, vec3f(0.05, 0.04, 0.03), gap);
  return Surf(tint, 0.6, 3.0 * line + 2.0 * ring - 6.0 * crack - 16.0 * gap, 0.78 + 0.1 * grey, 1.0 - 0.5 * max(gap, crack * 0.7));
}

/** Metal that has been outdoors: brushed, spotted, with rust in the low places. */
fn paint_metal(uv: vec2f, px: f32) -> Surf {
  let brush = noise(uv, vec2i(3, 170), 40u);
  let cloud = fbm(uv, vec2i(4), 5u, 41u);
  let rust = smoothstep(0.16, 0.42, cloud + 0.35 * noise(uv, vec2i(60), 42u));
  let scr = scratches(uv, 7, 2.0, px, 2.0, 43u);
  let tint = mix(vec3f(0.9 + 0.08 * brush), vec3f(0.42, 0.2, 0.09), rust * 0.75);
  return Surf(tint, 0.5, 0.6 * brush + 3.0 * rust - scr, 0.36 + 0.42 * rust + 0.08 * brush, 1.0);
}

/** Linen, 90 threads in a repeat. */
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.003 * warp2(uv, 12, 50u);
  let p = w * 90.0;
  let f = fract(p);
  let i = vec2i(floor(p));
  let over = ((i.x + i.y) & 1) == 0;
  let across = select(f.x, f.y, over) - 0.5;
  let thread = sqrt(max(1.0 - 3.6 * across * across, 0.0));
  let slub = noise(w, vec2i(9, 70), 51u) + noise(w, vec2i(70, 9), 52u);
  let fold = fbm(uv, vec2i(2, 3), 4u, 53u);
  return Surf(vec3f(0.78 + 0.16 * thread + 0.07 * slub + 0.1 * fold), 0.5, 3.0 * thread + 2.0 * slub + 9.0 * fold, 0.92, 0.8 + 0.2 * thread);
}

/** Worn slabs of stone, 3 x 3 staggered, their joints full of earth. */
fn paint_flags(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.004 * warp2(uv, 9, 60u);
  let p = w * vec2f(2.0, 3.0);
  let line = i32(floor(p.y));
  let x = p.x + 0.37 * f32(((line % 3) + 3) % 3);
  let r = rand4(wrap(vec2i(i32(floor(x)), line), vec2i(2, 3)), 61u);
  let f = vec2f(fract(x), fract(p.y));
  let edge = min(min(f.x, 1.0 - f.x) * 1.5, min(f.y, 1.0 - f.y));
  let body = smoothstep(0.02, 0.06, edge + 0.012 * noise(uv, vec2i(40), 62u));
  let cloud = fbm(uv + r.xy, vec2i(4), 5u, 63u);
  let grit = noise(uv, vec2i(190), 64u);
  let stone = vec3f(0.8, 0.78, 0.74) * (0.72 + 0.3 * r.z + 0.35 * cloud + 0.06 * grit);
  let earth = vec3f(0.2, 0.17, 0.13);
  return Surf(mix(earth, stone, body), 0.25 + 0.5 * body + 0.3 * cloud, 16.0 * body + 9.0 * cloud + grit, 0.62 + 0.2 * cloud + 0.2 * (1.0 - body), mix(0.5, 1.0, body));
}
