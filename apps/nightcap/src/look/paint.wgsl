// What the town and its sleepers are made of. surfaces.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

/** Fresh snow: soft, a few crystals. */
fn paint_snow(uv: vec2f, px: f32) -> Surf {
  let soft = fbm(uv, vec2i(4), 5u, 1u);
  let grain = noise(uv, vec2i(150), 2u);
  let spark = smoothstep(0.62, 0.8, noise(uv, vec2i(210), 3u));
  return Surf(vec3f(0.95 + 0.05 * soft + 0.04 * grain), 0.5, 5.0 * soft + 0.7 * grain, 0.82 - 0.45 * spark, 0.92 + 0.08 * soft);
}

/** Bundled straw. */
fn paint_thatch(uv: vec2f, px: f32) -> Surf {
  let row = uv.y * 5.0;
  let k = floor(row);
  let edge = fract(row);
  let straw = noise(uv + vec2f(0.0, 0.01 * k), vec2i(170, 9), 11u) + 0.5 * noise(uv, vec2i(90, 5), 12u);
  let cut = smoothstep(0.0, 0.16, edge);
  let tint = vec3f(0.72 + 0.34 * straw) * (0.5 + 0.5 * cut) * mix(vec3f(1.0), vec3f(1.0, 0.86, 0.68), 0.5 + fbm(uv, vec2i(4), 3u, 13u));
  return Surf(tint, 0.5, 4.0 * straw + 9.0 * edge, 0.9, 0.55 + 0.45 * cut);
}

/** Old lime plaster with patches. */
fn paint_plaster(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.03 * warp2(uv, 4, 20u);
  let cloud = fbm(q, vec2i(3), 5u, 21u);
  let trowel = fbm(q, vec2i(14, 9), 4u, 22u);
  let bare = smoothstep(0.24, 0.34, fbm(q, vec2i(5), 5u, 23u));
  return Surf(mix(vec3f(0.93 + 0.16 * cloud + 0.05 * trowel), vec3f(0.62, 0.52, 0.45), 0.55 * bare), 0.5, 1.6 * trowel - 2.0 * bare, 0.88, 1.0 - 0.2 * bare);
}

/** Small bricks in lime. */
fn paint_brick(uv: vec2f, px: f32) -> Surf {
  let rows = 14.0;
  let y = uv.y * rows;
  let r = floor(y);
  let x = uv.x * 6.0 + 0.5 * (r - 2.0 * floor(r * 0.5));
  let c = vec2f(fract(x), fract(y));
  let id = rand4(vec2i(i32(floor(x)) % 6, i32(r)), 31u);
  let wob = 0.02 * noise(uv, vec2i(60), 32u);
  let inside = smoothstep(0.03, 0.075, min(c.x, 1.0 - c.x) + wob) * smoothstep(0.06, 0.16, min(c.y, 1.0 - c.y) + wob);
  let face = fbm(uv, vec2i(40), 3u, 33u);
  let tone = 0.72 + 0.4 * id.x + 0.2 * face;
  return Surf(mix(vec3f(0.95, 0.9, 0.84) * 0.62, vec3f(tone, tone * (0.92 + 0.1 * id.y), tone * 0.95), inside), 0.5, 3.5 * inside + face, 0.86, 0.6 + 0.4 * inside);
}

/** Squared stones. */
fn paint_stone(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.008 * warp2(uv, 6, 40u);
  let y = q.y * 6.0;
  let r = floor(y);
  let x = q.x * 4.0 + 0.37 * (r - 3.0 * floor(r / 3.0));
  let c = vec2f(fract(x), fract(y));
  let id = rand4(vec2i(i32(floor(x)) % 4, i32(r)), 41u);
  let inside = smoothstep(0.015, 0.05, min(c.x, 1.0 - c.x)) * smoothstep(0.03, 0.08, min(c.y, 1.0 - c.y));
  let rough = fbm(uv, vec2i(18), 5u, 42u);
  return Surf(vec3f(0.76 + 0.3 * id.x + 0.24 * rough) * (0.55 + 0.45 * inside), 0.5, 5.0 * inside + 3.0 * rough, 0.84, 0.55 + 0.45 * inside);
}

/** Planks and beams, grain along x. */
fn paint_wood(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.01 * warp2(uv, 3, 50u);
  let grain = noise(q, vec2i(3, 90), 51u) + 0.5 * noise(q, vec2i(8, 240), 52u);
  let ring = sin(q.y * 6.283 * 14.0 + 4.0 * noise(q, vec2i(2, 6), 53u)) * 0.5 + 0.5;
  let gap = smoothstep(0.0, 0.03, abs(fract(uv.y * 5.0) - 0.5) * 2.0 * 0.5);
  return Surf(vec3f(0.72 + 0.2 * grain + 0.2 * ring) * (0.55 + 0.45 * gap), 0.5, 1.8 * grain + 2.0 * gap, 0.7, 0.7 + 0.3 * gap);
}

fn woven(uv: vec2f) -> f32 {
  return noise(uv, vec2i(120, 60), 60u) * 0.6 + noise(uv, vec2i(60, 120), 61u) * 0.6;
}
fn cloth(uv: vec2f, tint: f32) -> Surf {
  let w = woven(uv);
  return Surf(vec3f(tint * (0.95 + 0.08 * w)), 0.5, 0.8 * w, 0.92, 1.0);
}
fn paint_plain(uv: vec2f, px: f32) -> Surf {
  return cloth(uv, 0.97);
}
fn paint_stripes(uv: vec2f, px: f32) -> Surf {
  let d = abs(fract(uv.x * 6.0) - 0.5);
  return cloth(uv, mix(0.32, 1.0, smoothstep(0.13, 0.16, d)));
}
fn paint_dots(uv: vec2f, px: f32) -> Surf {
  let y = uv.y * 6.0;
  let c = vec2f(fract(uv.x * 6.0 + 0.5 * (floor(y) - 2.0 * floor(floor(y) * 0.5))), fract(y)) - 0.5;
  return cloth(uv, mix(0.3, 1.0, smoothstep(0.2, 0.25, length(c))));
}
fn paint_checks(uv: vec2f, px: f32) -> Surf {
  let a = step(0.5, fract(uv.x * 5.0));
  let b = step(0.5, fract(uv.y * 5.0));
  return cloth(uv, 1.0 - 0.33 * a - 0.33 * b);
}
fn paint_stars(uv: vec2f, px: f32) -> Surf {
  let y = uv.y * 4.0;
  let c = vec2f(fract(uv.x * 4.0 + 0.5 * (floor(y) - 2.0 * floor(floor(y) * 0.5))), fract(y)) - 0.5;
  let a = atan2(c.y, c.x);
  let r = 0.17 + 0.1 * cos(a * 5.0 - 1.57);
  return cloth(uv, mix(1.0, 0.36, smoothstep(r, r + 0.03, length(c))));
}
fn paint_patches(uv: vec2f, px: f32) -> Surf {
  let p = uv * 4.0;
  let id = rand4(vec2i(i32(floor(p.x)) % 4, i32(floor(p.y)) % 4), 66u);
  let e = min(min(fract(p.x), 1.0 - fract(p.x)), min(fract(p.y), 1.0 - fract(p.y)));
  let seam = 1.0 - smoothstep(0.02, 0.05, e);
  let line = step(0.5, fract((p.x + p.y) * 4.0)) * step(0.6, id.y);
  return cloth(uv, clamp(0.45 + 0.55 * id.x - 0.25 * line - 0.3 * seam, 0.2, 1.0));
}

/** Velvet of the curtain. */
fn paint_velvet(uv: vec2f, px: f32) -> Surf {
  let pile = noise(uv, vec2i(90, 220), 70u);
  let worn = fbm(uv, vec2i(4, 2), 4u, 71u);
  return Surf(vec3f(0.85 + 0.25 * worn + 0.1 * pile), 0.5, 0.8 * pile, 0.95, 1.0);
}
