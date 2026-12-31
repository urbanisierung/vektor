// What boats, taps and rooms are made of. surface.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Lacquer on tin and wood: glossy, brushed by hand, a little played with. */
fn paint_toy(uv: vec2f, px: f32) -> Surf {
  let brush = noise(uv + 0.02 * warp2(uv, 4, 1u), vec2i(5, 60), 2u);
  let cloud = fbm(uv, vec2i(4), 4u, 3u);
  let scr = scratches(uv, 5, 1.2, px, 2.0, 4u);
  return Surf(vec3f(0.96 + 0.05 * cloud), 0.5, 0.3 * brush - 0.6 * scr, 0.2 + 0.06 * cloud + 0.25 * scr, 1.0);
}
/** Brass, steel, copper: polished, with the marks of water. */
fn paint_metal(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.03 * warp2(uv, 4, 10u), vec2i(4), 5u, 11u);
  let spot = smoothstep(0.25, 0.5, fbm(uv, vec2i(14), 4u, 12u));
  let scr = scratches(uv, 7, 1.4, px, 2.0, 13u);
  return Surf(mix(vec3f(1.0), vec3f(0.62, 0.56, 0.5), 0.5 * spot + 0.2 * cloud), 1.0, 0.2 * cloud - scr, 0.17 + 0.16 * spot + 0.08 * cloud, 1.0);
}
/** Wall tiles, four by four in a repeat. */
fn paint_tile(uv: vec2f, px: f32) -> Surf {
  let q = uv * 4.0;
  let f = abs(fract(q) - 0.5);
  let d = 0.5 - max(f.x, f.y);
  let tile = smoothstep(0.012, 0.03, d);
  let h = noise(floor(q) / 4.0 + 0.01, vec2i(4), 21u);
  let wavy = fbm(uv, vec2i(7), 3u, 20u);
  let tint = mix(vec3f(0.62, 0.6, 0.56), vec3f(0.95 + 0.05 * h + 0.03 * wavy), tile);
  return Surf(tint, 0.5, 9.0 * smoothstep(0.0, 0.05, d) + 0.9 * wavy, mix(0.7, 0.13, tile), mix(0.7, 1.0, tile));
}
fn paint_wood(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.012 * warp2(uv, 3, 30u);
  let grain = noise(q, vec2i(3, 90), 31u) + 0.5 * noise(q, vec2i(8, 240), 32u);
  let ring = sin(q.y * 6.283 * 9.0 + 5.0 * noise(q, vec2i(2, 6), 33u)) * 0.5 + 0.5;
  return Surf(vec3f(0.70 + 0.16 * grain + 0.24 * ring), 0.5, 1.6 * grain, 0.46 + 0.14 * grain, 1.0);
}
fn paint_stone(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.03 * warp2(uv, 4, 40u);
  let big = fbm(q, vec2i(5), 6u, 41u);
  let pit = worley(q, vec2i(22), 42u);
  let moss = smoothstep(0.05, 0.4, fbm(q, vec2i(7), 4u, 43u));
  let tint = mix(vec3f(0.86 + 0.4 * big), vec3f(0.36, 0.52, 0.16), 0.75 * moss);
  return Surf(tint, 0.5 + 0.5 * big, 14.0 * big + 3.0 * smoothstep(0.0, 0.4, pit.f1) + 3.0 * moss, 0.8 + 0.1 * moss, 0.8 + 0.2 * pit.f1);
}
/** Terry cloth: loops in rows. */
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let loops = noise(uv + 0.008 * warp2(uv, 12, 50u), vec2i(150), 51u);
  let fold = fbm(uv, vec2i(4), 4u, 52u);
  return Surf(vec3f(0.86 + 0.2 * loops + 0.1 * fold), 0.5, 3.0 * loops + 5.0 * fold, 0.95, 0.75 + 0.25 * loops);
}
fn paint_leaf(uv: vec2f, px: f32) -> Surf {
  let vein = abs(fract(uv.y * 9.0 + 0.12 * noise(uv, vec2i(9), 60u)) - 0.5);
  let cloud = fbm(uv, vec2i(6), 5u, 61u);
  return Surf(vec3f(0.8 + 0.35 * cloud, 0.88 + 0.2 * cloud, 0.7 + 0.2 * cloud) * (0.86 + 0.14 * smoothstep(0.0, 0.08, vein)), 0.5, 2.0 * smoothstep(0.0, 0.1, vein) + cloud, 0.36 + 0.12 * cloud, 1.0);
}
fn paint_plaster(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.04 * warp2(uv, 3, 70u), vec2i(4), 6u, 71u);
  let fine = noise(uv, vec2i(160), 72u);
  return Surf(vec3f(0.93 + 0.12 * cloud), 0.5, 2.0 * cloud + 0.5 * fine, 0.86, 1.0);
}
