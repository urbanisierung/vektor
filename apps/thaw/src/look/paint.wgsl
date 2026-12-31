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

/** What one sees in ice: dark and green where it is thick, light where a crack goes through, strings of air that rose. `thin` 0..1: how near an edge is. */
struct Ice { tint: vec3f, relief: f32, rough: f32 }
fn ice_at(uv: vec2f, thin: f32, seed: u32) -> Ice {
  let q = uv + 0.05 * warp2(uv, 3, seed + 1u);
  let hue = fbm(uv, vec2i(2), 3u, seed + 2u);
  // Layers of the lake, one winter day over the other.
  let layers = noise(q, vec2i(2, 17), seed + 3u) * 0.6 + noise(q, vec2i(3, 41), seed + 4u) * 0.4;
  let cloud = fbm(q, vec2i(3), 5u, seed + 5u);
  // Planes on which it has split: each takes the light in its own way, brightest at its edge.
  let c = worley(q, vec2i(3), seed + 6u);
  let gap = c.f2 - c.f1;
  let plane = (c.rand.x - 0.45) * exp(-gap * 5.0) * step(0.35, c.rand.y);
  let line = (1.0 - smoothstep(0.0, 0.022, gap)) * smoothstep(0.1, 0.6, c.rand.w + 0.5 * cloud);
  let fine = veins(uv, 13, 0.04, seed + 7u) * smoothstep(0.25, 0.6, noise(uv, vec2i(4), seed + 8u));
  let strings = smoothstep(0.35, 0.75, noise(uv, vec2i(23, 2), seed + 9u));
  let air = strings * bubbles(uv, 41, seed + 10u) + 0.7 * bubbles(uv, 67, seed + 11u);
  let frost = smoothstep(0.2, 0.65, fbm(uv, vec2i(5), 5u, seed + 12u) + 0.25 * thin);
  let thick = mix(vec3f(0.035, 0.235, 0.30), vec3f(0.10, 0.22, 0.46), smoothstep(-0.35, 0.4, hue));
  let body = mix(thick, vec3f(0.24, 0.60, 0.74), clamp(0.34 + 0.55 * cloud + 0.22 * layers + 0.75 * thin * thin, 0.0, 1.0));
  var tint = mix(body, vec3f(0.62, 0.90, 0.95), clamp(0.9 * plane + 0.62 * thin * thin * thin, 0.0, 1.0));
  tint = mix(tint, vec3f(0.96, 1.0, 1.0), clamp(0.85 * line + 0.4 * fine + 0.75 * air + 0.3 * frost, 0.0, 1.0));
  return Ice(tint, 1.6 * cloud - 1.4 * line + 0.8 * plane, 0.07 + 0.1 * clamp(0.4 + cloud, 0.0, 1.0) + 0.42 * frost + 0.2 * line);
}

/** Walls of lake ice: blocks twice as wide as high, frozen together, so that the joints are seams of light and not of mortar. */
fn paint_block(uv: vec2f, px: f32) -> Surf {
  let rows = 2.0;
  let row = floor(uv.y * rows);
  let shift = select(0.0, 0.5, i32(row) % 2 == 1);
  let q = vec2f(fract(uv.x + shift), fract(uv.y * rows));
  let r = rand4(vec2i(0, i32(row)), 91u);
  let edge = min(min(q.x, 1.0 - q.x) * 2.0, min(q.y, 1.0 - q.y)) + 0.02 * fbm(uv, vec2i(11), 4u, 7u);
  let thin = 0.62 * (1.0 - smoothstep(0.0, 0.16, edge));
  let ice = ice_at(uv + r.xy, thin, 20u);
  let seam = 1.0 - smoothstep(0.004, 0.012, edge);
  let tint = mix(ice.tint, vec3f(0.80, 0.95, 1.0), 0.22 * seam);
  return Surf(tint, 0.6, 2.6 * smoothstep(0.0, 0.04, edge) + ice.relief, mix(ice.rough, 0.6, seam), 1.0);
}

/** The inside of one block, two metres by one, behind its clear front: v is up. */
fn paint_deep(uv: vec2f, px: f32) -> Surf {
  let edge = min(uv.y, 1.0 - uv.y) + 0.03 * fbm(uv, vec2i(5), 4u, 180u);
  let thin = 1.0 - smoothstep(0.0, 0.42, edge);
  let ice = ice_at(uv, thin, 181u);
  // Brighter above, where the light comes in, and nearly black-green at its foot.
  let fall = mix(0.55, 1.25, smoothstep(0.0, 1.0, uv.y)) * mix(1.0, 1.3, thin);
  return Surf(clamp(ice.tint * fall, vec3f(0.0), vec3f(1.0)), 0.5, 1.4 * ice.relief, 0.35, 1.0);
}

/** Ice that froze as it fell: clear, clouded, cracked. */
fn paint_clear(uv: vec2f, px: f32) -> Surf {
  let flow = noise(uv, vec2i(9, 3), 57u) + 0.5 * noise(uv, vec2i(22, 9), 58u);
  let ice = ice_at(uv, 0.45 + 0.3 * flow, 50u);
  return Surf(mix(ice.tint, vec3f(1.0), 0.12), 0.5, 3.0 * flow + 0.6 * ice.relief, ice.rough, 1.0);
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
  let under = ice_at(uv + r.xy, 0.25 + 0.4 * r.z, 66u);
  let tint = mix(vec3f(0.8, 0.95, 1.0), mix(under.tint, vec3f(0.95, 0.99, 1.0), clamp(0.14 + 0.2 * r.x + 0.2 * cloud + 0.4 * crack + 0.3 * scr, 0.0, 1.0)), body);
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

/** Scales of slate, round below, each a little different, with snow that has kept in the cracks. */
fn paint_roof(uv: vec2f, px: f32) -> Surf {
  let rows = 10.0;
  let row = floor(uv.y * rows);
  let shift = select(0.0, 0.5, i32(row) % 2 == 1);
  let q = vec2f(fract(uv.x * 8.0 + shift), fract(uv.y * rows));
  let r = rand4(vec2i(i32(floor(uv.x * 8.0 + shift)) % 8, i32(row)), 105u);
  let low = 0.22 * (1.0 - sqrt(max(0.0, 1.0 - pow(abs(q.x * 2.0 - 1.0), 2.0))));
  let body = smoothstep(0.02, 0.07, min(1.0 - q.y - low, min(q.x, 1.0 - q.x)));
  let snow = smoothstep(0.1, 0.4, fbm(uv, vec2i(6), 4u, 106u)) * (1.0 - body);
  return Surf(mix(vec3f(0.55 + 0.45 * r.x), vec3f(1.9), snow), 0.5, 7.0 * body * (1.0 - 0.6 * q.y), 0.4 + 0.3 * r.y + 0.3 * snow, mix(0.6, 1.0, body));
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
