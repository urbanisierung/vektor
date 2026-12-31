// What the palace and those in it are made of. surface.wgsl of the shell is prepended.

fn warp2(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}
/** Cracks as thin bright lines: where two cells meet. */
fn veins(uv: vec2f, per: i32, wide: f32, seed: u32) -> f32 {
  let c = worley(uv + 0.06 * warp2(uv, per, seed + 9u), vec2i(per), seed);
  return 1.0 - smoothstep(0.0, wide, c.f2 - c.f1);
}
fn bubbles(uv: vec2f, per: i32, seed: u32) -> f32 {
  let c = worley(uv, vec2i(per), seed);
  return smoothstep(0.2 * c.rand.z, 0.0, c.f1) * step(0.55, c.rand.w);
}

/** Sawn blocks of lake ice, two metres: clouded in the middle, clear at the edges, snow in the joints. */
fn paint_block(uv: vec2f, px: f32) -> Surf {
  let rows = 4.0;
  let row = floor(uv.y * rows);
  let shift = select(0.0, 0.5, i32(row) % 2 == 1);
  let q = vec2f(fract(uv.x * 2.0 + shift), fract(uv.y * rows));
  let id = vec2i(i32(floor(uv.x * 2.0 + shift)) % 2, i32(row));
  let r = rand4(id, 91u);
  let edge = min(min(q.x, 1.0 - q.x) * 1.0, min(q.y, 1.0 - q.y) * 0.5);
  let ragged = edge + 0.006 * fbm(uv, vec2i(34), 3u, 7u);
  let body = smoothstep(0.012, 0.04, ragged);
  let cloud = fbm(uv + 0.04 * warp2(uv, 5, 3u), vec2i(5), 5u, 4u);
  let crack = veins(uv, 5, 0.035, 21u) * smoothstep(-0.1, 0.3, noise(uv, vec2i(3), 5u));
  let fine = veins(uv, 13, 0.05, 33u) * smoothstep(0.1, 0.4, noise(uv, vec2i(4), 6u));
  let bub = bubbles(uv, 46, 40u);
  let tone = 0.52 + 0.2 * r.x + 0.4 * cloud + 0.35 * crack + 0.16 * fine + 0.2 * bub;
  let deep = mix(vec3f(0.36, 0.62, 0.86), vec3f(0.92, 0.98, 1.0), clamp(tone, 0.0, 1.0));
  let tint = mix(vec3f(0.95, 0.98, 1.0), deep, body);
  let saw = noise(uv, vec2i(3, 90), 8u);
  let relief = 9.0 * smoothstep(0.004, 0.05, ragged) + 1.6 * cloud + 0.5 * saw - 1.2 * crack;
  return Surf(tint, 0.6, relief, mix(0.85, 0.3 + 0.2 * cloud + 0.14 * r.y, body), mix(0.7, 1.0, body));
}

/** Clear ice: cracks, clouds, strings of bubbles. */
fn paint_clear(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.05 * warp2(uv, 4, 50u);
  let cloud = fbm(q, vec2i(4), 5u, 51u);
  let crack = veins(uv, 4, 0.03, 52u);
  let fine = veins(uv, 11, 0.045, 53u) * smoothstep(0.0, 0.4, noise(uv, vec2i(5), 54u));
  let bub = bubbles(uv, 38, 55u) + bubbles(uv, 71, 56u);
  let tone = 0.42 + 0.5 * cloud + 0.5 * crack + 0.25 * fine + 0.3 * bub;
  let tint = mix(vec3f(0.34, 0.62, 0.88), vec3f(1.0), clamp(tone, 0.0, 1.0));
  let flow = noise(uv, vec2i(9, 3), 57u) + 0.5 * noise(uv, vec2i(22, 9), 58u);
  return Surf(tint, 0.5, 3.0 * flow - 1.0 * crack, 0.14 + 0.16 * clamp(cloud + 0.3, 0.0, 1.0) + 0.2 * crack, 1.0);
}

/** Polished floor: large slabs, skates have been here. */
fn paint_slab(uv: vec2f, px: f32) -> Surf {
  let q = fract(uv * 2.0);
  let id = vec2i(floor(uv * 2.0));
  let r = rand4(id, 60u);
  let edge = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y));
  let body = smoothstep(0.004, 0.012, edge);
  let cloud = fbm(uv + 0.05 * warp2(uv, 4, 61u), vec2i(4), 5u, 62u);
  let crack = veins(uv, 4, 0.02, 63u) * smoothstep(-0.1, 0.3, noise(uv, vec2i(3), 64u));
  let scr = scratches(uv, 9, 0.8, px, 2.0, 65u);
  let tone = 0.35 + 0.16 * r.x + 0.42 * cloud + 0.5 * crack + 0.3 * scr;
  let tint = mix(vec3f(0.9, 0.96, 1.0), mix(vec3f(0.3, 0.56, 0.8), vec3f(0.95, 0.99, 1.0), clamp(tone, 0.0, 1.0)), body);
  return Surf(tint, 0.5 + 0.4 * cloud, 1.4 * body + 0.6 * cloud, mix(0.8, 0.11 + 0.14 * clamp(cloud + 0.2, 0.0, 1.0) + 0.25 * scr, body), mix(0.8, 1.0, body));
}

/** Snow: wind ripples and grains that glint. */
fn paint_snow(uv: vec2f, px: f32) -> Surf {
  let soft = fbm(uv, vec2i(4), 5u, 70u);
  let grain = noise(uv, vec2i(150), 71u);
  let glint = step(0.985, worley(uv, vec2i(110), 72u).rand.w);
  return Surf(vec3f(0.9 + 0.08 * soft + 0.05 * grain), 0.7, 9.0 * soft + 1.3 * grain, mix(0.85, 0.2, glint), 0.95);
}

/** Frost flowers: feathers that grow from many points. */
fn paint_frost(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv + 0.03 * warp2(uv, 6, 80u), vec2i(6), 81u);
  let a = atan2(c.d.y, c.d.x) + c.rand.z * TAU;
  let arm = abs(sin(a * 3.0));
  let barb = abs(sin(c.f1 * 60.0 + arm * 14.0));
  let leaf = smoothstep(0.75, 0.1, arm + 0.35 * barb + 0.4 * c.f1);
  let cloud = fbm(uv, vec2i(7), 4u, 82u);
  let tone = clamp(0.35 + 0.55 * leaf + 0.3 * cloud, 0.0, 1.0);
  return Surf(mix(vec3f(0.5, 0.72, 0.92), vec3f(1.0), tone), 0.5, 2.4 * leaf, mix(0.35, 0.8, tone), 1.0);
}

/** Dressed granite. */
fn paint_stone(uv: vec2f, px: f32) -> Surf {
  let row = floor(uv.y * 4.0);
  let shift = select(0.0, 0.37, i32(row) % 2 == 1);
  let q = vec2f(fract(uv.x * 2.0 + shift), fract(uv.y * 4.0));
  let r = rand4(vec2i(i32(floor(uv.x * 2.0 + shift)) % 2, i32(row)), 100u);
  let edge = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y) * 0.5) + 0.01 * fbm(uv, vec2i(26), 3u, 101u);
  let body = smoothstep(0.006, 0.03, edge);
  let cloud = fbm(uv, vec2i(6), 5u, 102u);
  let grit = noise(uv, vec2i(120), 103u);
  let tone = (0.62 + 0.25 * r.x + 0.35 * cloud + 0.12 * grit) * mix(0.5, 1.0, body);
  return Surf(vec3f(tone), 0.5, 11.0 * body + 5.0 * cloud + 1.2 * grit, 0.72 + 0.15 * grit, mix(0.6, 1.0, body));
}

fn paint_wood(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.01 * warp2(uv, 3, 110u);
  let grain = noise(q, vec2i(3, 90), 111u) + 0.5 * noise(q, vec2i(8, 240), 112u);
  let ring = sin(q.y * TAU * 14.0 + 4.0 * noise(q, vec2i(2, 6), 113u)) * 0.5 + 0.5;
  return Surf(vec3f(0.7 + 0.16 * grain + 0.2 * ring), 0.5, 1.4 * grain, 0.48 + 0.12 * grain, 1.0);
}

/** Brass, copper, iron: hammered, touched, with frost in the hollows. */
fn paint_metal(uv: vec2f, px: f32) -> Surf {
  let dent = worley(uv, vec2i(18), 120u);
  let cloud = fbm(uv, vec2i(5), 5u, 121u);
  let spot = smoothstep(0.2, 0.55, fbm(uv, vec2i(9), 4u, 122u));
  return Surf(vec3f(1.0 - 0.35 * spot + 0.12 * cloud), 0.5, 1.2 * smoothstep(0.0, 0.6, dent.f1), 0.26 + 0.25 * spot + 0.1 * cloud, 1.0);
}

/** Woven wool. */
fn paint_cloth(uv: vec2f, px: f32) -> Surf {
  let warp = sin(uv.x * TAU * 130.0);
  let weft = sin(uv.y * TAU * 130.0);
  let cloud = fbm(uv, vec2i(6), 4u, 130u);
  let hair = noise(uv, vec2i(90, 150), 131u);
  return Surf(vec3f(0.86 + 0.14 * cloud + 0.07 * hair + 0.04 * warp * weft), 0.5, 0.35 * (warp + weft) + 1.2 * hair + 2.0 * cloud, 0.9, 0.95);
}

fn paint_leather(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv, vec2i(60), 140u);
  let cloud = fbm(uv, vec2i(5), 5u, 141u);
  return Surf(vec3f(0.8 + 0.35 * cloud), 0.5, 1.1 * smoothstep(0.0, 0.25, c.f2 - c.f1) + 1.2 * cloud, 0.5 + 0.2 * cloud, 1.0);
}

/** Strands along v. */
fn paint_hair(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.012 * warp2(uv, 5, 150u);
  let strand = noise(q, vec2i(70, 5), 151u) + 0.6 * noise(q, vec2i(170, 9), 152u);
  return Surf(vec3f(0.78 + 0.3 * strand), 0.5, 2.6 * strand, 0.42 + 0.12 * strand, 0.95);
}

fn paint_fur(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.03 * warp2(uv, 9, 160u);
  let tuft = noise(q, vec2i(40, 22), 161u) + 0.7 * noise(q, vec2i(110, 60), 162u);
  return Surf(vec3f(0.84 + 0.22 * tuft), 0.5, 5.0 * tuft, 0.95, 0.85);
}
