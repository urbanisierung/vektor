// The stuffs of the Ministry's gardens. surface.wgsl of the shell is prepended. uv 0..1 is one repeat, see materials.ts.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Paving: slabs of pale stone in courses of different widths, worn round, moss and sand in the joints. */
fn paint_slab(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.0025 * warp2(uv, 11, 60u);
  let p = w * vec2f(3.0, 4.0);
  let line = i32(floor(p.y));
  let shift = rand4(vec2i(0, ((line % 4) + 4) % 4), 59u).x;
  let x = p.x + shift;
  let r = rand4(wrap(vec2i(i32(floor(x)), line), vec2i(3, 4)), 61u);
  let f = vec2f(fract(x), fract(p.y));
  let edge = min(min(f.x, 1.0 - f.x) * 1.33, min(f.y, 1.0 - f.y));
  let body = smoothstep(0.012, 0.05, edge + 0.01 * noise(uv, vec2i(50), 62u));
  let cloud = fbm(uv + r.xy, vec2i(4), 5u, 63u);
  let grit = noise(uv, vec2i(210), 64u);
  let vein = 1.0 - smoothstep(0.0, 0.06, abs(fbm(uv + r.zw, vec2i(3), 5u, 65u)));
  let hole = worley(uv, vec2i(44), 66u);
  let pore = (1.0 - smoothstep(0.08, 0.28, hole.f1)) * step(0.8, hole.rand.z) * body;
  var stone = mix(vec3f(0.92, 0.86, 0.75), vec3f(0.8, 0.77, 0.71), r.z) * (0.86 + 0.16 * r.w + 0.24 * cloud + 0.05 * grit);
  stone = mix(stone, vec3f(0.98, 0.93, 0.84), vein * 0.25);
  stone *= 1.0 - 0.35 * pore;
  let moss = smoothstep(0.05, 0.4, fbm(uv, vec2i(5), 4u, 67u));
  let joint = mix(vec3f(0.5, 0.42, 0.3), vec3f(0.2, 0.28, 0.1), moss);
  return Surf(mix(joint, stone, body), 0.3 + 0.5 * body, 9.0 * body + 3.0 * cloud + 0.7 * grit - 3.0 * pore, 0.62 + 0.14 * cloud + 0.3 * (1.0 - body), mix(0.5, 1.0, body));
}

/** Blocks of a wall, their faces tooled, damp and green lower down is left to the light. */
fn paint_ashlar(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.002 * warp2(uv, 13, 20u);
  let p = w * vec2f(2.0, 5.0);
  let line = i32(floor(p.y));
  let x = p.x + 0.5 * f32(line & 1);
  let r = rand4(wrap(vec2i(i32(floor(x)), line), vec2i(2, 5)), 21u);
  let f = vec2f(fract(x), fract(p.y));
  let e = min(min(f.x, 1.0 - f.x) * 2.5, min(f.y, 1.0 - f.y));
  let body = smoothstep(0.02, 0.09, e + 0.015 * noise(uv, vec2i(60), 22u));
  let cloud = fbm(uv + r.xy, vec2i(5), 5u, 23u);
  let tool = noise(uv + 0.01 * warp2(uv, 9, 28u), vec2i(26, 90), 24u);
  let grit = noise(uv, vec2i(240), 25u);
  var stone = mix(vec3f(0.88, 0.8, 0.67), vec3f(0.7, 0.66, 0.6), r.x) * (0.8 + 0.2 * r.y + 0.3 * cloud + 0.06 * tool);
  let lichen = smoothstep(0.18, 0.46, fbm(uv, vec2i(4), 5u, 26u));
  stone = mix(stone, vec3f(0.42, 0.46, 0.3), lichen * 0.4);
  let mortar = vec3f(0.6, 0.55, 0.45) * (0.8 + 0.3 * grit);
  return Surf(mix(mortar, stone, body), 0.4 + 0.4 * body, 12.0 * body + 2.4 * tool + 3.0 * cloud + grit, 0.86, mix(0.55, 1.0, body));
}

/** Four boards of a jetty, grain along u. */
fn paint_plank(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.005 * warp2(uv, 4, 30u);
  let row = i32(floor(uv.y * 4.0));
  let r = rand4(vec2i(row, 0), 31u);
  let knot = worley(q + vec2f(r.x, 0.0), vec2i(2, 8), 32u);
  let eye = exp(-8.0 * knot.f1) * step(0.6, knot.rand.z);
  let line = noise(q + vec2f(0.0, 0.02 * eye), vec2i(3, 110), 33u) + 0.6 * noise(q, vec2i(7, 240), 34u);
  let ring = sin((q.y * 48.0 + 5.0 * noise(q, vec2i(2, 8), 35u) + 12.0 * eye) * 6.283) * 0.5 + 0.5;
  let crack = smoothstep(0.55, 0.85, noise(q + r.y, vec2i(4, 70), 36u));
  let v = fract(uv.y * 4.0);
  let gap = cover((min(v, 1.0 - v) * 350.0) - 5.0, px);
  var tint = vec3f(0.92, 0.86, 0.78) * (0.76 + 0.17 * line + 0.13 * ring + 0.22 * (r.w - 0.5));
  tint *= 1.0 - 0.5 * crack - 0.45 * eye;
  tint = mix(tint, vec3f(0.07, 0.05, 0.04), gap);
  return Surf(tint, 0.6, 1.4 * line + 0.9 * ring - 3.0 * crack - 7.0 * gap, 0.66 + 0.1 * line, 1.0 - 0.5 * max(gap, crack * 0.7));
}

/** Brass and iron that hands and rain have been at. */
fn paint_metal(uv: vec2f, px: f32) -> Surf {
  let brush = noise(uv, vec2i(3, 150), 40u);
  let cloud = fbm(uv, vec2i(4), 5u, 41u);
  let old = smoothstep(0.12, 0.46, cloud + 0.25 * noise(uv, vec2i(50), 42u));
  let scr = scratches(uv, 9, 0.6, px, 1.2, 43u);
  let tint = mix(vec3f(0.94 + 0.05 * brush), vec3f(0.5, 0.52, 0.4), old * 0.55);
  return Surf(tint, 0.5, 0.12 * brush + 0.3 * old - 0.15 * scr, 0.24 + 0.3 * old + 0.06 * brush + 0.1 * scr, 1.0);
}

/** Wool cloth in twill, 80 threads a repeat. */
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let w = uv + 0.002 * warp2(uv, 12, 50u);
  let p = w * 80.0;
  let slant = fract((p.x + p.y) * 0.25);
  let thread = sqrt(max(1.0 - 3.6 * (slant - 0.5) * (slant - 0.5), 0.0));
  let fine = noise(w, vec2i(160), 51u);
  let slub = noise(w, vec2i(9, 70), 52u) + noise(w, vec2i(70, 9), 53u);
  let fold = fbm(uv, vec2i(2, 3), 4u, 54u);
  return Surf(vec3f(0.74 + 0.18 * thread + 0.06 * fine + 0.06 * slub + 0.1 * fold), 0.5, 0.5 * thread + 0.25 * fine + 2.0 * fold, 0.94, 0.75 + 0.25 * thread);
}

/** Lacquer on metal and wood, chipped at a few places. */
fn paint_lacquer(uv: vec2f, px: f32) -> Surf {
  let wave = fbm(uv, vec2i(5), 3u, 5u);
  let chip = worley(uv + 0.05 * warp2(uv, 12, 3u), vec2i(5), 4u);
  let bare = cover((chip.f1 - 0.05 * chip.rand.w) * 240.0, px + 3.0) * step(0.8, chip.rand.z);
  let scr = scratches(uv, 6, 0.5, px, 1.2, 6u);
  let tint = mix(vec3f(0.95 + 0.06 * wave), vec3f(0.3, 0.26, 0.2), bare);
  return Surf(tint, 0.6, 0.25 * wave - 0.6 * bare - 0.1 * scr, 0.24 + 0.45 * bare + 0.14 * scr + 0.05 * wave, 1.0);
}

/** Clay tiles of a roof, six across and five rows. */
fn paint_tiles(uv: vec2f, px: f32) -> Surf {
  let p = uv * vec2f(6.0, 5.0);
  let row = floor(p.y);
  let r = rand4(wrap(vec2i(i32(floor(p.x)), i32(row)), vec2i(6, 5)), 70u);
  let f = vec2f(fract(p.x) - 0.5, fract(p.y));
  let hump = sqrt(max(1.0 - 4.0 * f.x * f.x, 0.0));
  let lap = smoothstep(0.0, 0.1, f.y);
  let cloud = fbm(uv + r.xy, vec2i(6), 5u, 71u);
  let moss = smoothstep(0.1, 0.42, fbm(uv, vec2i(4), 5u, 72u));
  var tint = vec3f(0.85, 0.8, 0.76) * (0.72 + 0.4 * r.z + 0.3 * cloud);
  tint = mix(tint, vec3f(0.3, 0.38, 0.2), moss * 0.4);
  tint *= 0.45 + 0.55 * min(hump * 2.0, 1.0) * lap;
  return Surf(tint, 0.5, 34.0 * hump + 14.0 * (1.0 - f.y), 0.85, 0.5 + 0.5 * hump * lap);
}

/** Fur, seen from its tips: the height says how long each hair is, for shells that are cut away above it. */
fn paint_fur(uv: vec2f, px: f32) -> Surf {
  let bent = uv + 0.006 * warp2(uv, 14, 80u);
  let hair = worley(bent, vec2i(150), 81u);
  let lock = worley(uv + 0.02 * warp2(uv, 9, 82u), vec2i(26), 83u);
  let tip = clamp(1.0 - hair.f1 * 1.5, 0.0, 1.0);
  let long = 0.45 + 0.55 * hair.rand.x;
  let tuft = 0.72 + 0.28 * (1.0 - smoothstep(0.1, 0.8, lock.f1));
  let high = clamp(tip * long * tuft * 1.35, 0.0, 1.0);
  let shade = (0.8 + 0.2 * tuft) * (0.86 + 0.2 * hair.rand.y);
  return Surf(vec3f(shade), high, 1.6 * high, 0.88, 0.55 + 0.45 * high);
}
