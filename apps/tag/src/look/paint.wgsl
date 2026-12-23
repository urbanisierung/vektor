// The courtyard's surfaces. Smooth, board and paving layers are sheets of panels of 4 x 4 m: the mesh picks one
// panel after the other (courtyard.ts), so joints run through and no two neighbours are alike.
// Smooth: 2 x 4 panels, board: 2 x 2, paving: 2 x 2 blocks of slabs. In the upper half of the wall
// sheets water has run down from the panel's upper edge.

const SMOOTH = 0u;
const BOARD = 1u;
const PAVING = 2u;
const TREAD = 3u;
const STEEL = 4u;

/** Water marks below an edge: `x` in metres, `y` metres below it. x = how dark, y = pale rim. */
fn runs(uv: vec2f, y: f32, reach: f32, seed: u32) -> vec2f {
  let bend = 0.004 * noise(uv, vec2i(9, 22), seed);
  let w = vec2f(uv.x + bend, uv.y);
  let fine = noise(w, vec2i(120, 2), seed + 1u) + 0.6 * noise(w, vec2i(260, 5), seed + 2u);
  let wide = noise(w, vec2i(26, 2), seed + 3u);
  let far = reach * (0.55 + 0.75 * wide + 0.35 * noise(w, vec2i(60, 1), seed + 4u));
  let body = (1.0 - smoothstep(0.15 * far, max(far, 0.06), y)) * (0.45 + 0.55 * smoothstep(-0.3, 0.7, fine));
  let rim = smoothstep(0.35, 0.8, fine) * (1.0 - smoothstep(0.3, 1.0, y / max(1.3 * far, 0.08)));
  return vec2f(clamp(body, 0.0, 1.0), rim);
}

/** Air bubbles in clusters: coverage, radius in mm. */
fn bubbles(uv: vec2f, per: i32, size: f32, share: f32, px: f32, seed: u32) -> vec2f {
  let b = worley(uv, vec2i(per, per), seed);
  let cluster = share * clamp(0.25 + 1.5 * noise(uv, vec2i(9, 9), seed + 1u), 0.0, 1.0);
  if (b.rand.z >= cluster) {
    return vec2f(0.0);
  }
  let r = 1.5 + 6.0 * b.rand.w * b.rand.w * b.rand.w;
  return vec2f(cover(b.f1 * size * 1000.0 / f32(per) - r, px), r);
}

fn stain(s: ptr<function, Surf>, r: vec2f) {
  // Soot and algae hold on where it stays wet, lime comes out beside it.
  (*s).tint *= mix(vec3f(1.0), vec3f(0.36, 0.35, 0.31), 0.9 * r.x);
  (*s).tint += vec3f(0.1, 0.097, 0.088) * r.y * (1.0 - r.x);
  (*s).rough -= 0.08 * r.x;
}

fn smoothPanels(uv: vec2f, px: f32) -> Surf {
  let m = vec2f(uv.x, 1.0 - uv.y) * 4.0; // metres, y down
  let id = vec2i(floor(m / vec2f(2.0, 1.0)));
  let q = m - vec2f(id) * vec2f(2.0, 1.0);
  let own = rand4(id, 200u);
  let cloud = fbm(uv, vec2i(3, 3), 5u, 201u);
  let blot = fbm(uv + 0.02 * vec2f(cloud, -cloud), vec2i(11, 11), 4u, 206u);
  let mid = fbm(uv, vec2i(40, 40), 3u, 211u);
  let speck = noise(uv, vec2i(700, 700), 215u);

  // Slick formwork leaves a marbled skin, each lift a little different.
  let marble = smoothstep(0.0, 0.5, abs(blot + 0.35 * cloud));
  var tone = 0.8 + (own.x - 0.5) * 0.13 + cloud * 0.2 + (marble - 0.4) * 0.12 + mid * 0.06 + speck * 0.05;
  var relief = mid * 0.25 + speck * 0.1 + cloud * 0.8;
  var s = Surf(vec3f(1.0), 0.6 + cloud * 0.2, 0.0, 0.62 + 0.14 * marble + mid * 0.12, 1.0);

  let big = bubbles(uv, 230, 4.0, 0.17, px, 220u);
  let small = bubbles(uv, 520, 4.0, 0.3, px, 223u);
  relief -= big.x * big.y * 0.55 + small.x * 1.0;
  tone *= 1.0 - 0.38 * big.x - 0.2 * small.x;
  s.occ -= 0.4 * big.x;

  // The joint between two boards: a fine ridge that was knocked off, grout bled dark beside it.
  let e = min(min(q.x, 2.0 - q.x), min(q.y, 1.0 - q.y)) * 1000.0 + 1.2 * noise(uv, vec2i(80, 80), 226u);
  let joint = cover(e - 4.0, px);
  relief -= 3.2 * joint;
  tone *= 1.0 - 0.5 * joint;
  tone *= 1.0 - 0.13 * (1.0 - smoothstep(4.0, 60.0 + 50.0 * own.y, e)) * smoothstep(-0.3, 0.5, blot + own.z - 0.4);
  s.occ -= 0.35 * joint;

  // Tie holes with their cones.
  let d = (q - vec2f(select(0.5, 1.5, q.x > 1.0), select(0.25, 0.75, q.y > 0.5))) * 1000.0;
  let l = length(d);
  let cone = 1.0 - smoothstep(11.0, 20.0, l);
  relief -= 16.0 * cone;
  tone *= 1.0 - 0.62 * cone;
  tone += 0.05 * cover(abs(l - 27.0) - 5.0, 6.0);
  s.occ -= 0.55 * cone;

  // Hairline cracks in some panels.
  if (own.w > 0.62) {
    let jag = vec2f(fbm(uv, vec2i(20, 20), 3u, 230u), fbm(uv, vec2i(20, 20), 3u, 234u));
    let c = worley(uv + 0.03 * jag, vec2i(5, 5), 238u);
    let crack = cover((c.f2 - c.f1) * 800.0 - 2.2, px) * smoothstep(0.0, 0.25, noise(uv, vec2i(7, 7), 239u));
    tone *= 1.0 - 0.45 * crack;
    relief -= 0.8 * crack;
  }

  s.tint = mix(vec3f(1.03, 1.0, 0.95), vec3f(0.97, 1.0, 1.02), clamp(0.5 + 1.8 * cloud + own.y - 0.5, 0.0, 1.0)) * tone;
  // Rust from the ties.
  let rust = cover(abs(d.x + 3.0 * noise(uv, vec2i(50, 60), 240u)) - 6.0, 9.0) * smoothstep(8.0, 40.0, d.y)
    * (1.0 - smoothstep(40.0, 170.0, d.y)) * step(0.7, rand4(id * 2 + vec2i(step(vec2f(1.0, 0.5), q)), 241u).x);
  s.tint *= mix(vec3f(1.0), vec3f(0.9, 0.7, 0.5), 0.7 * rust);
  s.relief = relief;
  if (id.y < 2) {
    stain(&s, runs(uv, q.y, 0.35 + 0.6 * own.w, 242u));
  }
  return s;
}

fn boardPanels(uv: vec2f, px: f32) -> Surf {
  let m = vec2f(uv.x, 1.0 - uv.y) * 4.0;
  let id = vec2i(floor(m / 2.0));
  let q = m - vec2f(id) * 2.0;
  // Upright planks, 32 in 4 m, none quite straight.
  let bx = uv.x * 32.0 + 0.045 * noise(uv, vec2i(32, 7), 250u);
  let plank = i32(floor(bx));
  let key = vec2i(plank & 31, id.y);
  let r = rand4(key, 251u);
  let t = rand4(key, 252u);
  let edge = min(fract(bx), 1.0 - fract(bx)) * 125.0; // mm
  let seed = 253u + u32(plank & 7);
  let warp = 0.01 * noise(uv, vec2i(32, 5), 262u);
  // Annual rings of a flat-sawn plank: the lines close into flames.
  let x = (fract(bx) - 0.5) * 2.0;
  let flame = x * x * (1.2 + r.w) + (uv.y + warp) * (6.0 + 7.0 * t.x) + 0.12 * noise(uv, vec2i(64, 40), 263u);
  let rings = sin(flame * TAU * 2.5);
  let grain = noise(uv + vec2f(warp, 0.0), vec2i(420, 9), seed) + 0.6 * noise(uv, vec2i(700, 21), 264u);
  let cloud = fbm(uv, vec2i(3, 3), 4u, 265u);
  let mid = fbm(uv, vec2i(26, 26), 3u, 270u);
  let speck = noise(uv, vec2i(700, 700), 274u);

  let strong = 0.3 + 0.7 * t.y;
  var tone = 0.78 + (r.x - 0.5) * 0.24 + cloud * 0.17 + mid * 0.09 + speck * 0.05
    + strong * (grain * 0.05 + rings * 0.03);
  var relief = (r.y - 0.5) * 5.0 + strong * (grain * 0.55 + rings * 0.35) + mid * 0.7 + speck * 0.12;
  var s = Surf(vec3f(1.0), 0.6, 0.0, 0.84 + mid * 0.12 - (r.z - 0.5) * 0.1, 1.0);

  // Fins of mortar between the planks.
  let fin = cover(edge - 2.2, px) * clamp(0.6 + 1.2 * noise(uv, vec2i(64, 70), 275u), 0.0, 1.0);
  relief += 3.4 * fin;
  tone += 0.06 * fin;
  tone *= 1.0 - 0.22 * cover(abs(edge - 5.0) - 2.6, px) * (0.4 + r.w);
  s.occ -= 0.18 * cover(edge - 7.0, 6.0);

  // Knots.
  let k = worley(uv, vec2i(32, 11), 276u);
  if (k.rand.z < 0.1) {
    let l = length(k.d * vec2f(125.0, 364.0) * vec2f(1.0, 0.7));
    let knot = 1.0 - smoothstep(9.0, 15.0, l);
    relief += knot * (1.2 + 0.7 * sin(l * 0.9));
    tone *= 1.0 - 0.14 * knot;
  }
  let big = bubbles(uv, 250, 4.0, 0.16, px, 277u);
  relief -= big.x * big.y * 0.6;
  tone *= 1.0 - 0.28 * big.x;
  s.occ -= 0.35 * big.x;
  // Gravel nests where the concrete was not shaken down.
  let nest = smoothstep(0.34, 0.6, fbm(uv, vec2i(6, 6), 3u, 280u)) * smoothstep(0.0, 0.5, noise(uv, vec2i(48, 48), 284u) + 0.3);
  if (nest > 0.0) {
    let st = worley(uv, vec2i(260, 260), 285u);
    let stone = 1.0 - smoothstep(0.25, 0.6, st.f1);
    relief += nest * (stone * 4.0 - 4.5);
    tone *= mix(1.0, 0.62 + 0.45 * stone * (0.7 + 0.5 * st.rand.w), nest);
    s.occ -= 0.35 * nest * (1.0 - stone);
  }

  // The day's work ends every 2 m.
  let lift = min(q.y, 2.0 - q.y) * 1000.0 + 2.0 * noise(uv, vec2i(90, 30), 286u);
  let joint = cover(lift - 5.0, px);
  relief -= 4.0 * joint;
  tone *= 1.0 - 0.42 * joint;
  s.occ -= 0.3 * joint;

  s.tint = mix(vec3f(1.03, 1.0, 0.95), vec3f(0.96, 0.99, 1.02), clamp(0.5 + 2.0 * cloud + (r.z - 0.5) * 0.5, 0.0, 1.0)) * tone;
  s.relief = relief;
  if (id.y == 0) {
    stain(&s, runs(uv, q.y, 0.5 + 0.7 * rand4(id, 287u).x, 288u));
  }
  return s;
}

/** Gravel in cement: x = stone coverage, y = brightness, z = relief, w = which stone. */
fn gravel(uv: vec2f, per: i32, seed: u32) -> vec4f {
  let w = 0.0011 * vec2f(noise(uv, vec2i(180, 180), seed), noise(uv, vec2i(180, 180), seed + 1u));
  let c = worley(uv + w, vec2i(per, per), seed + 2u);
  let stone = smoothstep(0.02, 0.16, c.f2 - c.f1) * step(0.18, c.rand.z);
  return vec4f(stone, 0.6 + 0.75 * c.rand.w * c.rand.w, stone * (1.0 - 0.8 * c.f1 * c.f1), c.rand.x);
}

fn paving(uv: vec2f, px: f32) -> Surf {
  let m = vec2f(uv.x, 1.0 - uv.y) * 4.0;
  // Slabs of 1 x 0.5 m in running bond; the bond closes every 2 m.
  let row = i32(floor(m.y * 2.0));
  let x = m.x + select(0.0, 0.5, (row & 1) == 1);
  let block = vec2i(i32(floor(m.x * 0.5)), i32(floor(m.y * 0.5)));
  let id = vec2i(i32(floor(x)) & 3, row);
  let q = vec2f(fract(x), fract(m.y * 2.0) * 0.5);
  // Half slabs at the block's border keep their own colour on both sides.
  let own = rand4(id + block * 16, 300u);
  let tilt = rand4(id + block * 16, 301u);
  let e = min(min(q.x, 1.0 - q.x), min(q.y, 0.5 - q.y)) * 1000.0 + 2.5 * noise(uv, vec2i(130, 130), 302u);

  let cloud = fbm(uv, vec2i(3, 3), 4u, 303u);
  let dirt = fbm(uv + 0.02 * cloud, vec2i(9, 9), 4u, 307u);
  let mid = fbm(uv, vec2i(60, 60), 3u, 311u);
  let speck = noise(uv, vec2i(700, 700), 314u);
  let g = gravel(uv, 330, 315u);
  // The skin of cement is worn off along the middle, the stones show.
  let bare = smoothstep(-0.25, 0.35, cloud + 0.8 * dirt + (own.w - 0.5) * 0.6) * g.x;
  var tone = 0.82 + (own.x - 0.5) * 0.22 + cloud * 0.12 + mid * 0.09 + speck * 0.05;
  var hue = mix(vec3f(1.04, 1.0, 0.94), vec3f(0.97, 1.0, 1.02), own.y);
  hue *= mix(vec3f(1.0), mix(vec3f(1.08, 0.98, 0.87), vec3f(0.92, 0.98, 1.05), g.w), 0.7 * bare);
  tone *= mix(1.0, g.y, 0.75 * bare);
  var relief = mid * 0.4 + speck * 0.1 + bare * g.z * 1.4 + (tilt.x - 0.5) * 2.0
    + dot(q - vec2f(0.5, 0.25), tilt.yz - 0.5) * 5.0;
  var s = Surf(vec3f(1.0), 0.0, 0.0, 0.8 - 0.1 * bare + mid * 0.1, 1.0);

  // Grime, old gum, rust, and moss in the joints.
  let grime = smoothstep(0.05, 0.6, dirt);
  tone *= 1.0 - 0.27 * grime;
  let gum = worley(uv, vec2i(22, 22), 320u);
  if (gum.rand.z < 0.2) {
    let k = cover(gum.f1 * 182.0 - 9.0 - 7.0 * gum.rand.w - 2.0 * mid, px);
    tone *= 1.0 - 0.4 * k;
    relief += 0.5 * k;
    s.rough -= 0.12 * k;
  }
  let edge = 1.0 - smoothstep(4.0, 11.0, e);
  relief -= 5.0 * edge * edge;
  let joint = cover(e - 4.5, px);
  let moss = joint * smoothstep(-0.05, 0.4, noise(uv, vec2i(13, 13), 322u) + 0.4 * noise(uv, vec2i(90, 90), 323u));
  tone *= 1.0 - 0.13 * (1.0 - smoothstep(5.0, 70.0, e)) * (0.5 + grime);
  var colour = hue * tone;
  colour = mix(colour, vec3f(0.27, 0.25, 0.22) * (1.0 + 0.5 * speck), joint);
  colour = mix(colour, vec3f(0.2, 0.27, 0.09) * (1.0 + 0.6 * speck), moss);
  relief += 2.5 * moss;
  s.rough = mix(s.rough, 0.95, joint);
  s.occ -= 0.45 * joint * (1.0 - moss);
  s.tint = colour;
  s.relief = relief;
  s.height = clamp(0.4 + 0.5 * cloud - 0.3 * joint, 0.0, 1.0);
  return s;
}

/** Washed concrete: steps and slabs, rough enough to run on. */
fn treads(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(3, 3), 4u, 330u);
  let mid = fbm(uv, vec2i(18, 18), 4u, 334u);
  let speck = noise(uv, vec2i(600, 600), 338u);
  let fine = gravel(uv, 210, 340u);
  let coarse = gravel(uv + 0.31, 95, 344u);
  let wear = smoothstep(-0.25, 0.3, cloud + 0.7 * mid);
  let use_coarse = step(0.75, coarse.w) * coarse.x;
  let stone = mix(fine.x, 1.0, use_coarse) * (0.35 + 0.65 * wear);
  let light = mix(fine.y, coarse.y, use_coarse);
  var tint = vec3f(0.8 + cloud * 0.16 + mid * 0.1 + speck * 0.06);
  tint *= mix(vec3f(1.0), mix(vec3f(1.1, 0.98, 0.85), vec3f(0.9, 0.98, 1.06), fract(fine.w * 7.0)) * light, 0.7 * stone);
  tint *= 1.0 - 0.24 * smoothstep(0.0, 0.5, mid - 0.4 * cloud);
  let relief = stone * (0.8 * fine.z + 1.6 * use_coarse * coarse.z) + mid * 0.5 + speck * 0.12;
  return Surf(tint, 0.5 + cloud * 0.4, relief, 0.86 - 0.12 * stone, 1.0 - 0.15 * (1.0 - stone) * wear);
}

/** Painted steel that has seen winters: rust where the paint came off. */
fn steel(uv: vec2f, px: f32) -> Surf {
  let cloud = fbm(uv, vec2i(3, 3), 4u, 350u);
  let mid = fbm(uv, vec2i(14, 14), 4u, 354u);
  let peel = noise(uv, vec2i(300, 300), 358u);
  let fine = noise(uv, vec2i(480, 480), 359u);
  let rag = mid + 0.55 * cloud + 0.22 * fine + 0.25 * noise(uv, vec2i(120, 120), 361u);
  let gone = smoothstep(0.36, 0.52, rag);
  let halo = smoothstep(0.1, 0.45, rag);
  let run = smoothstep(0.35, 0.8, noise(uv, vec2i(60, 3), 360u) + 0.5 * cloud) * 0.5;
  var tint = vec3f(0.42, 0.44, 0.46) * (1.0 + 0.2 * cloud + 0.05 * peel);
  tint = mix(tint, vec3f(0.5, 0.34, 0.22), 0.45 * max(halo, run));
  tint = mix(tint, mix(vec3f(0.2, 0.09, 0.045), vec3f(0.42, 0.19, 0.08), clamp(0.5 + 1.4 * fine + mid, 0.0, 1.0)), gone);
  let relief = 0.05 * peel - gone * (0.25 - 0.3 * fine);
  return Surf(tint, 0.5, relief, mix(0.46 + 0.1 * cloud, 0.92, gone), 1.0);
}

fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    case SMOOTH: { return smoothPanels(uv, px); }
    case BOARD: { return boardPanels(uv, px); }
    case PAVING: { return paving(uv, px); }
    case TREAD: { return treads(uv, px); }
    default: { return steel(uv, px); }
  }
}
