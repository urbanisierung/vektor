// The stuffs of the hanging islands, seen from near. surface.wgsl of the shell is prepended. A unit is a dormouse, about 8 cm.

fn sat(x: f32) -> f32 {
  return clamp(x, 0.0, 1.0);
}
fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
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

/** Brass that has hung in the weather: polished where threads rub, dull and a little green in the hollows. */
fn paint_brass(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.05 * warp2(uv, 4, 80u), vec2i(4), 5u, 81u);
  let fine = noise(uv, vec2i(130), 82u);
  let green = smoothstep(0.24, 0.5, cloud + 0.22 * noise(uv, vec2i(34), 83u));
  let scr = scratches(uv, 6, 2.0, px, 2.0, 84u);
  let tint = mix(vec3f(0.93 + 0.1 * cloud), vec3f(0.36, 0.62, 0.52), green * 0.55);
  return Surf(tint, 0.5, 1.4 * cloud + 0.4 * fine + 1.6 * green - scr, 0.24 + 0.1 * cloud + 0.45 * green + 0.1 * scr, 1.0);
}

/** A cut through a garden: dark earth above, clay, stones and roots in it. Turned so that its layers lie level. */
fn paint_earth(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.03 * warp2(uv, 5, 90u);
  let band = noise(w, vec2i(2, 9), 91u);
  let cloud = fbm(uv, vec2i(6), 5u, 92u);
  let grit = noise(uv, vec2i(170), 93u);
  let stone = worley(uv + 0.012 * warp2(uv, 14, 94u), vec2i(13), 95u);
  let hard = (1.0 - smoothstep(0.2, 0.36, stone.f1)) * step(0.55, stone.rand.z);
  let root = 1.0 - smoothstep(0.0, 0.05, abs(noise(uv + 0.05 * warp2(uv, 7, 96u), vec2i(5, 11), 97u)));
  var tint = mix(vec3f(0.36, 0.25, 0.17), vec3f(0.56, 0.4, 0.27), sat(0.5 + band + 0.5 * cloud));
  tint = mix(tint, vec3f(0.62, 0.57, 0.5) * (0.8 + 0.4 * stone.rand.x), hard);
  tint = mix(tint, vec3f(0.66, 0.52, 0.36), root * 0.5 * (1.0 - hard));
  let high = 7.0 * cloud + 2.2 * grit + 14.0 * hard + 5.0 * root;
  return Surf(tint * (0.86 + 0.1 * grit), 0.5 + 0.2 * hard, high, 0.94 - 0.2 * hard, 0.8 + 0.2 * hard);
}
