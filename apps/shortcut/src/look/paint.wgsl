// What the gardens are made of. surfaces.wgsl of the engine is prepended.

/** One blade of grass, root at v 0: dark and wet below, pale to the tip, a rib in the middle. */
fn paint_blade(uv: vec2f, px: f32) -> Surf {
  let v = uv.y;
  let rib = 1.0 - smoothstep(0.0, 0.16, abs(uv.x - 0.5));
  let vein = 0.5 + 0.5 * noise(uv, vec2i(18, 2), 1u);
  let dark = vec3f(0.16, 0.26, 0.12);
  let mid = vec3f(0.62, 0.8, 0.42);
  let tip = vec3f(1.25, 1.2, 0.72);
  var tint = mix(dark, mid, smoothstep(0.0, 0.55, v));
  tint = mix(tint, tip, smoothstep(0.5, 1.0, v));
  tint *= (0.86 + 0.22 * vein) * (1.0 + 0.25 * rib);
  return Surf(tint, 1.0, 1.2 * rib, 0.5 + 0.12 * vein, 0.35 + 0.65 * smoothstep(0.0, 0.5, v));
}
/** Between the stalks: thatch and earth. */
fn paint_turf(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(4), 4u, 10u);
  let hair = noise(uv + 0.02 * vec2f(cloud), vec2i(60, 150), 11u) + noise(uv, vec2i(150, 70), 12u);
  let crumb = worley(uv, vec2i(40), 13u);
  let bare = smoothstep(0.1, 0.45, cloud + 0.25 * hair);
  let green = vec3f(0.12, 0.2, 0.05) * (1.0 + 0.45 * hair);
  let earth = vec3f(0.1, 0.075, 0.045) * (0.7 + 0.6 * crumb.rand.x);
  return Surf(mix(green, earth, 0.55 * bare), 0.5, 2.0 * hair + 2.0 * crumb.f1, 0.95, 0.85);
}
/** Pale gravel, raked. */
fn paint_gravel(uv: vec2f, px: f32) -> Surf {
  let a = worley(uv, vec2i(46), 20u);
  let b = worley(uv, vec2i(90), 21u);
  let k = smoothstep(0.62, 0.2, a.f1);
  let cloud = fbm(uv, vec2i(3), 4u, 22u);
  let stone = mix(vec3f(0.55, 0.5, 0.43), vec3f(0.95, 0.9, 0.82), a.rand.x) * (0.8 + 0.3 * a.rand.y);
  let small = vec3f(0.5, 0.45, 0.38) * (0.6 + 0.6 * b.rand.x);
  return Surf(mix(small, stone, k) * (0.92 + 0.2 * cloud), 0.4 + 0.4 * k, 6.0 * k * (1.0 - a.f1) + 2.0 * (1.0 - b.f1), 0.88, 0.6 + 0.4 * k);
}
/** Old bricks in lime, moss in the joints. */
fn paint_brick(uv: vec2f, px: f32) -> Surf {
  let rows = 8.0;
  let row = floor(uv.y * rows);
  let q = vec2f(uv.x * 4.0 + 0.5 * (row % 2.0), uv.y * rows);
  let id = vec2i(vec2f(floor(q.x) % 4.0, row));
  let r = rand4(id, 30u);
  let wob = 0.02 * noise(uv, vec2i(24), 31u);
  let f = abs(fract(q) - 0.5);
  let edge = max((f.x - 0.462) * 2.0, f.y - 0.43) + wob;
  let face = 1.0 - smoothstep(-0.012, 0.02, edge);
  let grain = noise(uv, vec2i(120), 32u);
  let cloud = fbm(uv, vec2i(4), 5u, 33u);
  var brick = mix(vec3f(0.36, 0.13, 0.07), vec3f(0.62, 0.27, 0.15), r.x);
  brick = mix(brick, vec3f(0.24, 0.13, 0.1), step(0.86, r.y) * 0.8);
  brick *= 1.0 + 0.2 * grain + 0.3 * cloud;
  var lime = vec3f(0.5, 0.46, 0.38) * (1.0 + 0.2 * grain);
  lime = mix(lime, vec3f(0.12, 0.18, 0.05), smoothstep(0.0, 0.4, cloud));
  return Surf(mix(lime, brick, face), 0.4 + 0.4 * face, 7.0 * face + grain + 2.0 * r.z * face, 0.92, 0.55 + 0.45 * face);
}
/** Limestone with lichen. */
fn paint_stone(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(3), 5u, 40u);
  let mid = fbm(uv, vec2i(14), 4u, 41u);
  let pit = worley(uv, vec2i(36), 42u);
  let hole = (1.0 - smoothstep(0.08, 0.22, pit.f1)) * step(0.6, pit.rand.x);
  var tint = vec3f(0.74, 0.7, 0.62) * (1.0 + 0.24 * cloud + 0.14 * mid);
  let moss = smoothstep(0.16, 0.42, fbm(uv, vec2i(6), 5u, 43u));
  tint = mix(tint, vec3f(0.34, 0.38, 0.22), 0.6 * moss);
  tint *= 1.0 - 0.5 * hole;
  return Surf(tint, 0.5, 2.0 * mid - 3.0 * hole + moss, 0.86, 1.0 - 0.5 * hole);
}
/** Painted boards, the paint cracked along the grain. */
fn paint_plank(uv: vec2f, px: f32) -> Surf {
  let n = 4.0;
  let k = floor(uv.x * n);
  let r = rand4(vec2i(i32(k), 0), 50u);
  let e = abs(fract(uv.x * n) - 0.5);
  let gap = smoothstep(0.47, 0.485, e);
  let g = noise(uv + vec2f(0.0, r.y), vec2i(90, 3), 51u) + 0.5 * noise(uv, vec2i(200, 7), 52u);
  let worn = smoothstep(0.25, 0.6, fbm(uv, vec2i(5, 3), 4u, 53u) + 0.3 * g);
  var tint = mix(vec3f(0.92), vec3f(0.42, 0.33, 0.24), 0.7 * worn) * (0.88 + 0.16 * r.x + 0.1 * g);
  tint *= 1.0 - 0.8 * gap;
  return Surf(tint, 0.5, 1.6 * g * worn - 5.0 * gap, 0.62 + 0.3 * worn, 1.0 - 0.6 * gap);
}
/** Felt and linen. */
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let hair = noise(uv, vec2i(80, 200), 60u) + noise(uv, vec2i(210, 80), 61u);
  let cloud = fbm(uv, vec2i(4), 4u, 62u);
  return Surf(vec3f(0.92 + 0.1 * cloud + 0.08 * hair), 0.5, 1.4 * hair + cloud, 0.93, 0.95);
}
/** Enamel with chips and clippings stuck to it. */
fn paint_enamel(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(4), 4u, 70u);
  let chip = smoothstep(0.33, 0.4, fbm(uv, vec2i(11), 5u, 71u));
  let dust = smoothstep(0.0, 0.5, fbm(uv, vec2i(6), 4u, 72u));
  var tint = vec3f(1.0 + 0.06 * cloud);
  tint = mix(tint, vec3f(0.62, 0.7, 0.4), 0.22 * dust);
  tint = mix(tint, vec3f(0.18, 0.13, 0.11), 0.85 * chip);
  return Surf(tint, 0.5, -1.2 * chip, 0.3 + 0.3 * dust + 0.35 * chip, 1.0);
}
