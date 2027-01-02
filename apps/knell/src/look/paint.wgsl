// What Tolmere is made of. surface.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}

struct Course {
  edge: f32,   // 0 in the joint, 1 on the stone
  rand: vec4f, // of this stone
}
/** Courses of blocks, every other row shifted, with uneven edges. */
fn blocks(uv: vec2f, across: i32, rows: i32, joint: f32, seed: u32) -> Course {
  let q = uv + 0.0035 * warp2(uv, 12, seed + 5u);
  let row = floor(q.y * f32(rows));
  let r = rand4(wrap(vec2i(0, i32(row)), vec2i(1, rows)), seed + 9u);
  let u = q.x * f32(across) + 0.5 * f32(i32(row) & 1) + 0.24 * (r.x - 0.5);
  let cell = vec2i(i32(floor(u)), i32(row));
  let f = vec2f(fract(u), fract(q.y * f32(rows)));
  let size = vec2f(1.0 / f32(across), 1.0 / f32(rows));
  let d = min(min(f.x, 1.0 - f.x) * size.x, min(f.y, 1.0 - f.y) * size.y);
  return Course(smoothstep(joint * 0.35, joint, d), rand4(wrap(cell, vec2i(across, rows)), seed + 2u));
}

/** Dressed stone that has stood under water: weed in the joints, salt on the faces. */
fn paint_stone(uv: vec2f, px: f32) -> Surf {
  let c = blocks(uv, 3, 6, 0.008, 1u);
  let grain = fbm(uv, vec2i(40), 4u, 3u);
  let cloud = fbm(uv + 0.05 * warp2(uv, 3, 4u), vec2i(3), 5u, 6u);
  let chip = smoothstep(0.32, 0.1, worley(uv, vec2i(17), 7u).f1) * smoothstep(0.0, 0.4, cloud);
  let run = smoothstep(0.05, 0.5, fbm(uv, vec2i(14, 2), 4u, 8u));
  let green = smoothstep(0.0, 0.45, cloud + 0.35 * (1.0 - c.edge) - 0.1);
  var tint = vec3f(0.74 + 0.2 * (c.rand.x - 0.5) + 0.16 * grain) * mix(vec3f(1.0), vec3f(0.93, 0.98, 1.06), c.rand.y);
  tint = mix(tint, vec3f(0.3, 0.4, 0.3), 0.55 * green);
  tint = mix(tint, vec3f(0.95, 0.97, 0.92), 0.3 * run * (1.0 - green));
  tint *= mix(0.35, 1.0, c.edge) * (1.0 - 0.35 * chip);
  return Surf(tint, 0.35 + 0.5 * c.edge + 0.2 * grain, 9.0 * c.edge + 3.0 * (c.rand.z - 0.5) * c.edge + 2.2 * grain - 5.0 * chip, 0.62 + 0.2 * grain - 0.18 * green, mix(0.45, 1.0, c.edge));
}

/** Large slabs on the ground, worn in the middle, wet in the joints. */
fn paint_slab(uv: vec2f, px: f32) -> Surf {
  let c = blocks(uv, 3, 4, 0.007, 21u);
  let grain = fbm(uv, vec2i(44), 4u, 23u);
  let cloud = fbm(uv, vec2i(4), 5u, 24u);
  let crack = worley(uv + 0.02 * warp2(uv, 9, 25u), vec2i(5), 26u);
  let line = smoothstep(0.03, 0.0, crack.f2 - crack.f1) * step(0.55, crack.rand.x);
  let green = smoothstep(0.05, 0.5, cloud + 0.4 * (1.0 - c.edge));
  var tint = vec3f(0.72 + 0.24 * (c.rand.x - 0.5) + 0.14 * grain);
  tint = mix(tint, vec3f(0.27, 0.36, 0.26), 0.5 * green) * mix(0.35, 1.0, c.edge) * (1.0 - 0.5 * line);
  let high = 0.5 + 0.55 * cloud + 0.18 * (c.rand.y - 0.5);
  return Surf(tint, clamp(high * (0.25 + 0.75 * c.edge), 0.0, 1.0), 7.0 * c.edge + 4.0 * (c.rand.z - 0.5) * c.edge + 1.8 * grain - 3.0 * line, 0.5 + 0.22 * grain + 0.1 * cloud, mix(0.5, 1.0, c.edge));
}

/** Small bricks, for what lies below ground. */
fn paint_brick(uv: vec2f, px: f32) -> Surf {
  let c = blocks(uv, 8, 24, 0.0045, 41u);
  let grain = fbm(uv, vec2i(50), 3u, 43u);
  let cloud = fbm(uv + 0.04 * warp2(uv, 4, 44u), vec2i(3), 5u, 45u);
  let salt = smoothstep(0.1, 0.5, fbm(uv, vec2i(7, 4), 4u, 46u));
  var tint = mix(vec3f(0.78, 0.6, 0.5), vec3f(0.6, 0.5, 0.48), c.rand.x) * (0.85 + 0.35 * (c.rand.y - 0.5) + 0.2 * grain);
  tint = mix(vec3f(0.38, 0.38, 0.35), tint, c.edge);
  tint = mix(tint, vec3f(0.2, 0.28, 0.2), 0.6 * smoothstep(0.0, 0.4, cloud));
  tint = mix(tint, vec3f(0.85, 0.86, 0.8), 0.35 * salt);
  return Surf(tint, 0.3 + 0.6 * c.edge, 6.0 * c.edge + 2.5 * (c.rand.z - 0.5) + 1.4 * grain, 0.66 + 0.15 * grain, mix(0.5, 1.0, c.edge));
}

/** Lime render on the houses, fallen off here and there. */
fn paint_render(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.05 * warp2(uv, 4, 61u), vec2i(3), 6u, 62u);
  let grain = fbm(uv, vec2i(60), 3u, 63u);
  let gone = smoothstep(0.24, 0.27, cloud);
  let c = blocks(uv, 7, 18, 0.005, 64u);
  let run = smoothstep(0.0, 0.5, fbm(uv, vec2i(18, 2), 4u, 66u));
  var plaster = vec3f(0.86 + 0.16 * grain + 0.25 * cloud) * (1.0 - 0.32 * run);
  let bare = mix(vec3f(0.25), vec3f(0.62, 0.48, 0.4) * (0.8 + 0.4 * c.rand.x), c.edge);
  return Surf(mix(plaster, bare, gone), 0.5, mix(9.0 + 1.2 * grain, 5.0 * c.edge, gone), 0.8 + 0.1 * grain, 1.0);
}

/** Bronze that has been under the sea: bare where it is touched, green where it runs. The height is how metallic it is. */
fn paint_bronze(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv + 0.06 * warp2(uv, 3, 81u), vec2i(3), 6u, 82u);
  let run = fbm(uv, vec2i(16, 2), 4u, 83u);
  let green = smoothstep(-0.02, 0.24, cloud + 0.45 * run);
  let pit = worley(uv, vec2i(38), 84u);
  let scr = scratches(uv, 5, 1.0, px, 1.2, 85u);
  let fine = fbm(uv, vec2i(50), 3u, 86u);
  let bare = mix(vec3f(1.0, 0.86, 0.66), vec3f(0.42, 0.3, 0.2), smoothstep(-0.3, 0.3, fbm(uv, vec2i(7), 4u, 87u)));
  let rust = mix(vec3f(0.2, 0.42, 0.36), vec3f(0.42, 0.66, 0.56), clamp(0.5 + 1.2 * fine + 0.6 * run, 0.0, 1.0));
  return Surf(mix(bare, rust, green), 1.0 - 0.92 * green, 1.6 * green + 0.8 * fine * green - 0.7 * scr - 1.2 * smoothstep(0.25, 0.0, pit.f1) * green, mix(0.3 + 0.12 * fine, 0.82, green) , 1.0);
}

/** Planks, grey and swollen. */
fn paint_timber(uv: vec2f, px: f32) -> Surf {
  let row = floor(uv.y * 7.0);
  let r = rand4(wrap(vec2i(3, i32(row)), vec2i(9, 7)), 101u);
  let f = fract(uv.y * 7.0);
  let gap = smoothstep(0.0, 0.06, min(f, 1.0 - f));
  let q = vec2f(uv.x + r.x, uv.y) + 0.008 * warp2(uv, 4, 102u);
  let grain = noise(q, vec2i(4, 150), 103u) + 0.5 * noise(q, vec2i(9, 320), 104u);
  let knot = smoothstep(0.14, 0.0, worley(q, vec2i(3, 7), 105u).f1);
  let tint = vec3f(0.7 + 0.25 * (r.y - 0.5) + 0.2 * grain) * mix(vec3f(1.0), vec3f(0.55, 0.5, 0.45), knot) * mix(0.25, 1.0, gap);
  return Surf(tint, 0.5, 4.0 * gap + 1.6 * grain + 2.0 * (r.z - 0.5), 0.72 + 0.12 * grain, mix(0.4, 1.0, gap));
}

/** Heavy cloth, soaked. */
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let weave = sin(uv.x * TAU * 96.0) * sin(uv.y * TAU * 96.0);
  let fold = fbm(uv + 0.05 * warp2(uv, 3, 121u), vec2i(5, 3), 4u, 122u);
  let stain = smoothstep(0.1, 0.5, fbm(uv, vec2i(4), 5u, 123u));
  return Surf(vec3f(0.84 + 0.1 * weave + 0.24 * fold) * (1.0 - 0.35 * stain), 0.5, 0.5 * weave + 3.0 * fold, 0.86 - 0.25 * stain, 0.95);
}

/** Leather of the founder's coat: creased, oiled, burnt at places. */
fn paint_leather(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv + 0.02 * warp2(uv, 9, 141u), vec2i(34), 142u);
  let crease = smoothstep(0.12, 0.0, abs(fbm(uv, vec2i(6, 9), 4u, 143u)));
  let cloud = fbm(uv, vec2i(4), 5u, 144u);
  let worn = smoothstep(0.1, 0.45, cloud);
  let tint = mix(vec3f(0.8, 0.76, 0.72), vec3f(1.0, 0.88, 0.74), worn) * (1.0 - 0.3 * crease) * (0.88 + 0.24 * c.rand.x);
  return Surf(tint, 0.5, 0.9 * smoothstep(0.0, 0.25, c.f2 - c.f1) - 1.6 * crease, 0.52 + 0.2 * worn + 0.12 * cloud, 1.0);
}

/** Weed and moss. */
fn paint_weed(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.04 * warp2(uv, 6, 161u);
  let blade = noise(q, vec2i(60, 9), 162u) + 0.6 * noise(q, vec2i(110, 16), 163u);
  let cloud = fbm(uv, vec2i(5), 5u, 164u);
  let tint = mix(vec3f(0.5, 0.62, 0.36), vec3f(1.0, 0.95, 0.6), clamp(0.5 + cloud + 0.3 * blade, 0.0, 1.0)) * (0.7 + 0.35 * blade);
  return Surf(tint, 0.6, 5.0 * blade + 7.0 * cloud, 0.6 + 0.2 * blade, 0.8);
}

/** Roof slates. */
fn paint_slate(uv: vec2f, px: f32) -> Surf {
  let row = uv.y * 10.0;
  let c = blocks(uv, 9, 10, 0.004, 181u);
  let lap = fract(row);
  let cloud = fbm(uv, vec2i(4), 5u, 183u);
  let tint = vec3f(0.62 + 0.35 * (c.rand.x - 0.5) + 0.2 * cloud) * mix(0.3, 1.0, c.edge) * mix(vec3f(1.0), vec3f(0.6, 0.75, 0.55), smoothstep(0.1, 0.5, cloud));
  return Surf(tint, 0.5, 12.0 * (1.0 - lap) * c.edge, 0.5 + 0.25 * c.rand.y, mix(0.5, 1.0, c.edge));
}

/** The underside of the sea: a net of light. Only its colour is used, as a glow. */
fn paint_caustic(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.045 * warp2(uv, 5, 201u);
  let a = worley(q, vec2i(7), 202u);
  let b = worley(q + 0.03 * warp2(uv, 9, 203u), vec2i(13), 204u);
  let line = pow(1.0 - clamp(a.f2 - a.f1, 0.0, 1.0), 9.0) + 0.55 * pow(1.0 - clamp(b.f2 - b.f1, 0.0, 1.0), 9.0);
  let swell = 0.5 + 0.7 * fbm(uv, vec2i(3), 4u, 205u);
  return Surf(vec3f(0.1, 0.12, 0.12) * swell + vec3f(0.7, 0.85, 0.75) * line * swell, 0.5, 0.0, 1.0, 1.0);
}

/** Water that hardly moves: only its ripples count. */
fn paint_ripple(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.05 * warp2(uv, 3, 221u);
  let h = noise(q, vec2i(9, 7), 222u) + 0.5 * noise(q, vec2i(19, 23), 223u) + 0.2 * noise(q, vec2i(47), 224u);
  return Surf(vec3f(1.0), 1.0, 14.0 * h, 0.06, 1.0);
}

/** Skin of what grew in the deep: scales under slime. */
fn paint_scale(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv * 1.0, vec2i(22, 30), 241u);
  let cloud = fbm(uv, vec2i(4), 5u, 243u);
  let ring = smoothstep(0.75, 0.2, c.f1);
  let tint = mix(vec3f(0.5, 0.62, 0.6), vec3f(1.0), ring) * (0.8 + 0.5 * cloud + 0.2 * (c.rand.x - 0.5));
  return Surf(tint, 0.5, 3.0 * ring, 0.24 + 0.2 * (1.0 - ring), 0.6 + 0.4 * ring);
}
