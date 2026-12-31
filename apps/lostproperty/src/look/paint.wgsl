// Surfaces of a picture book: clear, warm, a little uneven. surface.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}
/** Boards side by side along v. */
fn paint_planks(uv: vec2f, px: f32) -> Surf {
  let board = floor(uv.x * 9.0);
  let r = rand4(vec2i(i32(board) % 9, 3), 30u);
  let q = vec2f(uv.x, uv.y + r.x) + 0.008 * warp2(uv, 3, 31u);
  let grain = noise(q, vec2i(110, 3), 32u) + 0.5 * noise(q, vec2i(260, 8), 33u);
  let knot = worley(vec2f(uv.x, uv.y * 0.5 + r.y), vec2i(9, 3), 34u);
  let eye = smoothstep(0.2, 0.05, knot.f1) * step(0.75, knot.rand.w);
  let edge = min(fract(uv.x * 9.0), 1.0 - fract(uv.x * 9.0));
  let gap = smoothstep(0.012, 0.05, edge);
  let tint = vec3f(0.8 + 0.22 * r.z + 0.14 * grain) * mix(vec3f(1.0), vec3f(0.6, 0.5, 0.42), eye) * mix(0.3, 1.0, gap);
  return Surf(tint, 0.5, 8.0 * gap + 1.4 * grain - 2.0 * eye, 0.6 + 0.1 * grain, mix(0.4, 1.0, gap));
}
fn paint_wood(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.012 * warp2(uv, 3, 40u);
  let grain = noise(q, vec2i(3, 80), 41u) + 0.5 * noise(q, vec2i(9, 210), 42u);
  let ring = sin(q.y * TAU * 11.0 + 5.0 * noise(q, vec2i(2, 6), 43u)) * 0.5 + 0.5;
  return Surf(vec3f(0.8 + 0.14 * grain + 0.13 * ring), 0.5, 1.4 * grain, 0.55 + 0.1 * grain, 1.0);
}
fn paint_plaster(uv: vec2f, px: f32) -> Surf {
  let trowel = fbm(uv + 0.06 * warp2(uv, 4, 60u), vec2i(6), 5u, 61u);
  let damp = smoothstep(0.1, 0.5, fbm(uv, vec2i(2), 5u, 62u));
  return Surf(vec3f(0.95) * (0.94 + 0.16 * trowel - 0.12 * damp), 0.5, 4.0 * trowel, 0.9, 1.0);
}
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let weave = sin(uv.x * TAU * 60.0) * sin(uv.y * TAU * 60.0);
  let cloud = fbm(uv, vec2i(5), 4u, 70u);
  let fold = noise(uv, vec2i(7, 2), 71u);
  return Surf(vec3f(0.92 + 0.12 * cloud + 0.05 * weave + 0.07 * fold), 0.5, 0.6 * weave + 4.0 * fold, 0.9, 1.0);
}
fn paint_metal(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.03 * warp2(uv, 4, 100u), vec2i(4), 5u, 101u);
  let spot = smoothstep(0.2, 0.5, fbm(uv, vec2i(9), 4u, 102u));
  let scr = scratches(uv, 7, 1.0, px, 1.0, 103u);
  return Surf(vec3f(0.92 + 0.18 * cloud - 0.25 * spot + 0.08 * scr), 0.5, 1.2 * cloud, 0.42 + 0.22 * spot, 1.0);
}
/** Bricks, eight rows; v is up. */
fn paint_brick(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.003 * warp2(uv, 9, 110u);
  let row = floor(q.y * 14.0);
  let p = vec2f(q.x * 5.0 + 0.5 * (row % 2.0), q.y * 14.0);
  let cell = floor(p);
  let r = rand4(vec2i(i32(cell.x + 5.0) % 5, i32(cell.y + 14.0) % 14), 111u);
  let f = fract(p);
  let edge = min(min(f.x, 1.0 - f.x) * 2.8, min(f.y, 1.0 - f.y));
  let on = smoothstep(0.05, 0.13, edge);
  let grit = fbm(uv, vec2i(22), 4u, 112u);
  let tint = mix(vec3f(0.62, 0.58, 0.54), vec3f(0.78 + 0.34 * r.x, 0.76 + 0.24 * r.y, 0.76 + 0.2 * r.y) * (0.95 + 0.16 * grit), on);
  return Surf(tint, 0.5, 9.0 * on + 2.0 * grit, 0.86, mix(0.55, 1.0, on));
}
fn paint_paper(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(5), 5u, 120u);
  let fibre = noise(uv, vec2i(120, 60), 121u);
  return Surf(vec3f(0.95 + 0.1 * cloud + 0.03 * fibre) * mix(vec3f(1.0), vec3f(1.0, 0.95, 0.85), smoothstep(0.0, 0.5, cloud)), 0.5, 1.0 * cloud, 0.85, 1.0);
}
fn paint_snow(uv: vec2f, px: f32) -> Surf {
  let soft = fbm(uv + 0.05 * warp2(uv, 3, 130u), vec2i(4), 5u, 131u);
  let grain = noise(uv, vec2i(190), 132u);
  return Surf(vec3f(0.9, 0.93, 0.98) * (0.95 + 0.1 * soft + 0.04 * grain), 0.5, 14.0 * soft + 0.8 * grain, 0.75 - 0.15 * grain, 1.0);
}
/** Marble with veins. */
fn paint_stone(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.12 * warp2(uv, 3, 140u);
  let vein = smoothstep(0.05, 0.0, abs(fbm(q, vec2i(4), 5u, 141u)));
  let cloud = fbm(uv, vec2i(3), 5u, 142u);
  return Surf(vec3f(0.96 + 0.1 * cloud) * mix(vec3f(1.0), vec3f(0.66, 0.68, 0.72), 0.55 * vein), 0.5, 0.5 * cloud, 0.36, 1.0);
}
/** Square tiles, light and dark. */
fn paint_tile(uv: vec2f, px: f32) -> Surf {
  let p = uv * 4.0;
  let cell = floor(p);
  let f = fract(p);
  let dark = (cell.x + cell.y) % 2.0;
  let r = rand4(vec2i(cell), 150u);
  let edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  let on = smoothstep(0.01, 0.03, edge);
  let cloud = fbm(uv, vec2i(6), 5u, 151u);
  let tint = mix(vec3f(1.0), vec3f(0.42), dark) * (0.92 + 0.12 * r.x + 0.1 * cloud) * mix(0.5, 1.0, on);
  return Surf(tint, 0.5, 4.0 * on, 0.34 + 0.1 * r.y, mix(0.6, 1.0, on));
}
fn paint_leaf(uv: vec2f, px: f32) -> Surf {
  let rib = smoothstep(0.05, 0.0, abs(fract(uv.x * 4.0) - 0.5));
  let vein = noise(uv, vec2i(60, 14), 160u);
  let cloud = fbm(uv, vec2i(5), 4u, 161u);
  return Surf(vec3f(0.88 + 0.25 * cloud + 0.1 * vein + 0.18 * rib), 0.5, 1.5 * vein + 2.0 * rib, 0.6, 1.0);
}
/** Wallpaper: stripes with small flowers between them. */
fn paint_wall(uv: vec2f, px: f32) -> Surf {
  let s = fract(uv.x * 4.0);
  let stripe = smoothstep(0.03, 0.05, abs(s - 0.5) - 0.2);
  let p = vec2f(fract(uv.x * 4.0) - 0.5, fract(uv.y * 6.0 + 0.5 * (floor(uv.x * 4.0) % 2.0)) - 0.5) * vec2f(1.0, 0.68);
  let a = atan2(p.y, p.x);
  let flower = smoothstep(0.02, 0.0, length(p) - 0.075 * (0.7 + 0.3 * cos(a * 5.0)));
  let heart = smoothstep(0.01, 0.0, length(p) - 0.022);
  let cloud = fbm(uv, vec2i(4), 5u, 170u);
  var tint = vec3f(0.86 + 0.14 * stripe);
  tint = mix(tint, vec3f(1.18, 1.1, 0.96), 0.8 * flower);
  tint = mix(tint, vec3f(0.75, 0.62, 0.5), heart);
  return Surf(tint * (0.95 + 0.1 * cloud), 0.5, 0.5 * flower, 0.85, 1.0);
}
fn paint_sand(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.03 * warp2(uv, 4, 180u);
  let ripple = sin(q.y * TAU * 13.0 + 3.0 * fbm(q, vec2i(3), 3u, 181u)) * 0.5 + 0.5;
  let grain = noise(uv, vec2i(200), 182u);
  let cloud = fbm(uv, vec2i(3), 5u, 183u);
  return Surf(vec3f(0.93 + 0.08 * ripple + 0.08 * grain + 0.12 * cloud), 0.5, 7.0 * ripple + 1.5 * grain, 0.88, 0.85 + 0.15 * ripple);
}
/** Faces: hardly anything, or they look like plastic. */
fn paint_skin(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(6), 5u, 190u);
  return Surf(vec3f(1.0 + 0.09 * cloud, 1.0 + 0.05 * cloud, 1.0 + 0.04 * cloud), 0.5, 0.6 * cloud, 0.62, 1.0);
}
fn paint_rock(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.05 * warp2(uv, 4, 200u);
  let big = fbm(q, vec2i(4), 6u, 201u);
  let crack = smoothstep(0.0, 0.05, abs(fbm(q, vec2i(6), 4u, 202u)));
  return Surf(vec3f(0.88 + 0.3 * big) * mix(0.7, 1.0, crack), 0.5, 26.0 * big + 8.0 * crack, 0.9, mix(0.7, 1.0, crack));
}
