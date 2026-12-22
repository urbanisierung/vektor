// Procedural surface layers. Every noise wraps with an integer period, so all layers tile.
// Tangent convention: u right, v up (triplanar v = world +Y on walls); normal = (-dh/du, -dh/dv, 1).

const CONCRETE = 0u;
const FLOOR = 1u;
const ASPHALT = 2u;
const LINE_PAINT = 3u;
const METAL = 4u;
const RUBBER = 5u;
const PLASTER = 6u;
const ENAMEL = 7u;
const LAYERS = 8u;

/** World size of one repeat in metres, by layer. */
const SIZE = array<f32, 8>(4.0, 8.0, 5.0, 2.0, 1.0, 0.5, 2.5, 1.25);
const TAU = 6.2831853;

@group(0) @binding(0) var outAlbedo: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(1) var outProp: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(2) var inProp: texture_2d_array<f32>;
@group(0) @binding(3) var outSurface: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(4) var mipSrc: texture_2d_array<f32>;
@group(0) @binding(5) var mipDst: texture_storage_2d_array<rgba8unorm, write>;

struct Surf {
  tint: vec3f,   // linear multiplier of the material colour
  height: f32,   // 0..1, puddles fill from below
  relief: f32,   // millimetres, for normals and occlusion
  rough: f32,
  occ: f32,
}

fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}

fn wrap(i: vec2i, per: vec2i) -> vec2i {
  return ((i % per) + per) % per;
}

fn rand4(cell: vec2i, seed: u32) -> vec4f {
  let h = pcg(u32(cell.x) + pcg(u32(cell.y) + pcg(seed)));
  return vec4f(vec4u(h, h >> 8u, h >> 16u, h >> 24u) & vec4u(255u)) / 255.0;
}

/** Gradient noise, about -1..1. */
fn noise(uv: vec2f, per: vec2i, seed: u32) -> f32 {
  let p = uv * vec2f(per);
  let i = vec2i(floor(p));
  let f = p - floor(p);
  var g: array<f32, 4>;
  for (var k = 0; k < 4; k++) {
    let o = vec2i(k & 1, k >> 1);
    let a = rand4(wrap(i + o, per), seed).x * TAU;
    g[k] = dot(vec2f(cos(a), sin(a)), f - vec2f(o));
  }
  let w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return 1.5 * mix(mix(g[0], g[1], w.x), mix(g[2], g[3], w.x), w.y);
}

fn fbm(uv: vec2f, per: vec2i, octaves: u32, seed: u32) -> f32 {
  var sum = 0.0;
  var amp = 0.5;
  var p = per;
  for (var o = 0u; o < octaves; o++) {
    sum += amp * noise(uv, p, seed + o * 17u);
    amp *= 0.55;
    p *= 2;
  }
  return sum;
}

struct Cell {
  f1: f32,       // distances in cell units
  f2: f32,
  rand: vec4f,   // of the nearest cell
  d: vec2f,      // from the nearest point, cell units
}

fn worley(uv: vec2f, per: vec2i, seed: u32) -> Cell {
  let p = uv * vec2f(per);
  let i = vec2i(floor(p));
  var c = Cell(9.0, 9.0, vec4f(0.0), vec2f(0.0));
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let n = i + vec2i(x, y);
      let r = rand4(wrap(n, per), seed);
      let d = p - vec2f(n) - r.xy;
      let l = length(d);
      if (l < c.f1) {
        c.f2 = c.f1;
        c.f1 = l;
        c.rand = r;
        c.d = d;
      } else if (l < c.f2) {
        c.f2 = l;
      }
    }
  }
  return c;
}

/** Coverage of the half plane d < 0 by a pixel of width px. */
fn cover(d: f32, px: f32) -> f32 {
  return clamp(0.5 - d / px, 0.0, 1.0);
}

/** Signed wrapped difference in tile units. */
fn torus(a: vec2f) -> vec2f {
  return a - floor(a + 0.5);
}

/** Water running down a wall from somewhere above: thin, long, patchy. */
fn streaks(uv: vec2f, seed: u32) -> f32 {
  let w = uv + vec2f(0.006 * noise(uv, vec2i(9, 14), seed), 0.0);
  let lines = noise(w, vec2i(47, 3), seed + 1u) + 0.5 * noise(w, vec2i(131, 6), seed + 2u);
  let area = noise(uv, vec2i(5, 2), seed + 3u);
  return smoothstep(0.15, 0.85, lines) * smoothstep(-0.1, 0.55, area);
}

fn concrete(uv: vec2f, px: f32) -> Surf {
  let m = uv * 4.0;
  // Boards, 28 in 4 m, their edges slightly crooked.
  let by = uv.y * 28.0 + 0.05 * noise(uv, vec2i(9, 28), 1u);
  let row = i32(floor(by));
  let board = rand4(wrap(vec2i(row, 0), vec2i(28, 1)), 2u);
  let edge = min(fract(by), 1.0 - fract(by)) * (4000.0 / 28.0); // mm
  let along = uv.x * 2.0 + board.z;
  let butt = abs(along - round(along)) * 2000.0;
  let cut = rand4(wrap(vec2i(row, i32(floor(along))), vec2i(28, 2)), 3u);

  let warp = 0.004 * noise(uv, vec2i(7, 28), 4u);
  let grain = noise(uv + vec2f(0.0, warp), vec2i(5, 300), 5u + u32(row & 7)) +
    0.6 * noise(uv + vec2f(0.0, warp * 2.0), vec2i(13, 190), 6u);
  let grainy = 0.35 + 0.65 * cut.y;

  let cloud = fbm(uv, vec2i(3, 3), 4u, 7u);
  let mid = fbm(uv, vec2i(14, 14), 3u, 8u);
  let speck = noise(uv, vec2i(512, 512), 9u);

  var tone = 0.83 + (cut.x - 0.5) * 0.17 + cloud * 0.22 + mid * 0.1 + speck * 0.07 +
    grain * 0.035 * grainy;
  var hue = mix(vec3f(1.02, 1.0, 0.96), vec3f(0.96, 0.99, 1.03), clamp(0.5 + 2.0 * cloud, 0.0, 1.0));
  var relief = (cut.z - 0.5) * 2.6 + grain * 0.45 * grainy + mid * 0.6 + speck * 0.15;
  var rough = 0.85 + mid * 0.12 - (cut.w - 0.5) * 0.08;
  var occ = 1.0;

  // Fins where mortar bled between boards, and the butt joints.
  let fin = cover(edge - 2.5, px) * (0.5 + noise(uv, vec2i(90, 56), 10u));
  relief += fin * 1.6;
  tone -= 0.09 * cover(edge - 4.0, px) * (0.6 + board.w);
  let b = cover(butt - 2.5, px);
  tone -= 0.14 * b;
  relief -= 1.5 * b;

  // Formwork panel joints every 2 m.
  let jx = abs(uv.x * 2.0 - round(uv.x * 2.0)) * 2000.0 + 2.0 * noise(uv, vec2i(4, 60), 11u);
  let joint = cover(jx - 4.0, px);
  relief -= 3.0 * joint;
  tone = tone * (1.0 - 0.3 * joint) + 0.05 * cover(abs(jx - 14.0) - 8.0, 8.0);
  occ -= 0.3 * joint;

  // Air bubbles, clustered.
  let bub = worley(uv, vec2i(190, 190), 12u);
  let cluster = 0.05 + 0.2 * clamp(noise(uv, vec2i(11, 11), 13u) * 2.0, 0.0, 1.0);
  if (bub.rand.z < cluster) {
    let r = 2.5 + 5.0 * bub.rand.w * bub.rand.w;
    let hole = cover(bub.f1 * (4000.0 / 190.0) - r, px);
    relief -= hole * r * 0.5;
    tone -= hole * 0.28;
    occ -= hole * 0.25;
  }

  // Water from above, darker and a little brown, with a pale mineral rim.
  let s = streaks(uv, 14u);
  tone *= 1.0 - 0.26 * s;
  hue *= mix(vec3f(1.0), vec3f(1.03, 0.98, 0.9), s);
  rough -= 0.12 * s;

  // Tie holes: 1 m apart, three rows.
  let cellm = vec2f(1.0, 4.0 / 3.0);
  let t = m / cellm - vec2f(0.5);
  let id = wrap(vec2i(floor(t + 0.5)), vec2i(4, 3));
  let tr = rand4(id, 15u);
  let d = (t - floor(t + 0.5)) * cellm * 1000.0; // mm
  let l = length(d);
  let hole = cover(l - 17.0, px);
  relief += -9.0 * hole + 1.0 * cover(abs(l - 23.0) - 5.0, 6.0);
  tone = tone * (1.0 - 0.45 * hole) + 0.07 * cover(abs(l - 25.0) - 6.0, 8.0);
  occ -= 0.4 * hole;
  if (tr.x < 0.5) {
    let w = 9.0 + 12.0 * tr.y + 8.0 * noise(uv, vec2i(60, 20), 16u);
    let run = cover(abs(d.x) - w, 14.0) * smoothstep(0.0, -40.0, d.y) *
      (1.0 - smoothstep(100.0, 250.0 + 400.0 * tr.z, -d.y));
    hue *= mix(vec3f(1.0), vec3f(0.92, 0.74, 0.55), run * (0.35 + 0.65 * tr.w));
  }

  return Surf(hue * tone, 0.65 + cloud * 0.2, relief, rough, occ);
}

/** Broad shallow hollows: about 28 % of the area ends below 0.35. */
fn basins(uv: vec2f, seed: u32) -> f32 {
  let w = vec2f(noise(uv, vec2i(5, 5), seed), noise(uv, vec2i(5, 5), seed + 1u));
  let n = fbm(uv + 0.05 * w, vec2i(3, 3), 3u, seed + 2u) + 0.25 * noise(uv, vec2i(2, 2), seed + 5u);
  return clamp(0.35 + (n + 0.15) * 0.85, 0.02, 0.92);
}

/** Rubber left by turning cars: xy = darkening, gloss. */
fn tyreArcs(uv: vec2f, px: f32) -> f32 {
  let w = uv * 8.0 + 0.05 * vec2f(noise(uv, vec2i(9, 9), 30u), noise(uv, vec2i(9, 9), 31u));
  var dark = 0.0;
  for (var a = 0; a < 11; a++) {
    let r = rand4(vec2i(a, 0), 32u);
    let q = rand4(vec2i(a, 1), 33u);
    let c = vec2f((f32(a % 4) + r.x) / 4.0, (f32(a / 4) + r.y) / 3.0) * 8.0;
    let d = torus((w - c) / 8.0) * 8.0;
    let radius = 1.3 + 1.2 * r.z;
    let l = length(d);
    if (l < radius - 0.3 || l > radius + 1.8) {
      continue;
    }
    let ang = atan2(d.y, d.x) - r.w * TAU;
    let off = abs(ang - TAU * round(ang / TAU));
    let ends = smoothstep(0.0, 0.8, 0.7 + 1.3 * q.x - off);
    if (ends <= 0.0) {
      continue;
    }
    // Two wheels of the same car, the outer one fainter.
    for (var k = 0; k < 2; k++) {
      let x = l - radius - f32(k) * 1.45;
      let band = 1.0 - smoothstep(0.06, 0.13, abs(x));
      if (band <= 0.0) {
        continue;
      }
      let tread = 0.55 + 0.45 * sin(x * (150.0 + 60.0 * q.y) + q.z * 6.0);
      dark = max(dark, band * ends * tread * (0.3 + 0.7 * q.w) * (1.0 - 0.45 * f32(k)));
    }
  }
  return dark;
}

/** Overlapping fans of a power float: -1..1. */
fn swirls(uv: vec2f) -> f32 {
  let per = vec2i(9, 9);
  let p = (uv + 0.012 * vec2f(noise(uv, vec2i(13, 13), 40u), noise(uv, vec2i(13, 13), 41u))) * 9.0;
  let i = vec2i(floor(p));
  var sum = 0.0;
  var total = 0.1;
  let grain = noise(uv, vec2i(70, 70), 43u);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let n = i + vec2i(x, y);
      let r = rand4(wrap(n, per), 42u);
      let d = p - vec2f(n) - r.xy;
      let l = length(d);
      var w = max(0.0, 1.0 - l / 1.2);
      w *= w * smoothstep(0.1, 0.9, sin(atan2(d.y, d.x) + r.z * TAU));
      let q = l + 0.05 * grain;
      sum += w * (sin(q * (26.0 + 14.0 * r.w)) + 0.7 * sin(q * 11.0 + r.z * 9.0));
      total += w + 0.12;
    }
  }
  return sum / total;
}

fn floorSlab(uv: vec2f, px: f32) -> Surf {
  let w = vec2f(noise(uv, vec2i(6, 6), 50u), noise(uv, vec2i(6, 6), 51u));
  let cloud = fbm(uv + 0.06 * w, vec2i(5, 5), 4u, 52u);
  let mid = fbm(uv + 0.015 * w, vec2i(24, 24), 3u, 53u);
  let speck = noise(uv, vec2i(512, 512), 54u);
  let s = swirls(uv);

  var tone = 0.82 + cloud * 0.32 + mid * 0.15 + speck * 0.09 + s * 0.025;
  var hue = mix(vec3f(1.035, 1.0, 0.95), vec3f(0.96, 0.99, 1.03), clamp(0.5 + 1.8 * cloud, 0.0, 1.0));
  var rough = 0.5 + mid * 0.12 + s * 0.06 - cloud * 0.08;
  var relief = s * 0.1 + mid * 0.5 + speck * 0.08;
  // Low overall: rain is carried in by the cars, so much of the slab stands under water.
  var height = clamp(basins(uv, 55u) * 0.8 - 0.12, 0.0, 1.0) + mid * 0.03;
  var occ = 1.0;

  let tyre = tyreArcs(uv, px) * (0.75 + 0.5 * noise(uv, vec2i(150, 150), 56u));
  tone *= 1.0 - 0.58 * tyre;
  rough -= 0.14 * tyre;

  // Oil: a few soft pools with a darker heart, and drips.
  let o = worley(uv + 0.008 * vec2f(noise(uv, vec2i(40, 40), 57u), noise(uv, vec2i(40, 40), 58u)),
    vec2i(7, 7), 59u);
  if (o.rand.z < 0.3) {
    let r = 0.07 + 0.2 * o.rand.w;
    let e = o.f1 + 0.09 * noise(uv, vec2i(60, 60), 60u) + 0.04 * noise(uv, vec2i(170, 170), 63u);
    let halo = 1.0 - smoothstep(r * 0.7, r * 1.3, e);
    let oil = (0.45 * halo + 0.75 * (1.0 - smoothstep(0.0, r * 0.8, e))) * (0.6 + 0.4 * o.rand.x);
    tone *= 1.0 - 0.45 * oil;
    hue *= mix(vec3f(1.0), vec3f(1.04, 0.97, 0.86), oil);
    rough -= 0.18 * oil;
  }
  let drip = worley(uv, vec2i(60, 60), 61u);
  if (drip.rand.z < 0.07) {
    let k = cover(drip.f1 * (8000.0 / 60.0) - 8.0 - 20.0 * drip.rand.w, px);
    tone *= 1.0 - 0.3 * k;
    rough -= 0.1 * k;
  }

  // Hairline cracks: parts of a warped cell net.
  let jag = vec2f(fbm(uv, vec2i(20, 20), 3u, 62u), fbm(uv, vec2i(20, 20), 3u, 66u));
  let c = worley(uv + 0.035 * jag, vec2i(4, 4), 70u);
  let cw = (c.f2 - c.f1) * 1000.0; // mm, about
  let crack = cover(cw - 4.0, px) * smoothstep(0.02, 0.3, noise(uv, vec2i(6, 6), 71u));
  tone *= 1.0 - 0.55 * crack;
  relief -= 1.2 * crack;
  occ -= 0.3 * crack;

  let pit = worley(uv, vec2i(330, 330), 72u);
  if (pit.rand.z < 0.07) {
    let k = cover(pit.f1 * (8000.0 / 330.0) - 3.0 - 5.0 * pit.rand.w, px);
    tone *= 1.0 - 0.35 * k;
    relief -= 1.5 * k;
    occ -= 0.2 * k;
  }

  return Surf(hue * tone, height, relief, clamp(rough, 0.35, 0.65), occ);
}

fn asphaltRoof(uv: vec2f, px: f32) -> Surf {
  let w = vec2f(noise(uv, vec2i(90, 90), 80u), noise(uv, vec2i(90, 90), 81u));
  let st = worley(uv + 0.0012 * w, vec2i(440, 440), 82u);
  let big = worley(uv + 0.002 * w, vec2i(190, 190), 83u);
  let cloud = fbm(uv, vec2i(4, 4), 4u, 84u);
  let mid = fbm(uv, vec2i(30, 30), 3u, 85u);

  // Stones show through where traffic wore the bitumen off.
  let bare = clamp(0.8 + 1.2 * mid + cloud, 0.3, 1.0);
  var stone = 1.0 - smoothstep(0.28, 0.62, st.f1);
  var shade = 0.6 + 1.1 * st.rand.z * st.rand.z;
  var tint = mix(vec3f(1.06, 0.99, 0.9), vec3f(0.95, 0.99, 1.05), st.rand.w);
  var relief = stone * (1.4 + 1.2 * st.rand.z);
  if (big.rand.z < 0.22) {
    let k = 1.0 - smoothstep(0.3, 0.45, big.f1);
    stone = max(stone, k);
    shade = mix(shade, 0.65 + 0.6 * big.rand.w, k);
    relief = mix(relief, 2.8, k);
  }
  var colour = mix(vec3f(0.48), tint * shade, stone * bare);
  colour *= 1.0 + cloud * 0.24 + mid * 0.22;
  var rough = mix(0.74, 0.92, stone * bare) + mid * 0.1;
  var height = basins(uv, 86u) + (stone - 0.4) * 0.09;
  var occ = 1.0 - 0.25 * (1.0 - stone);

  // Cracks poured full of hot bitumen.
  let jag = vec2f(fbm(uv, vec2i(9, 9), 4u, 90u), fbm(uv, vec2i(9, 9), 4u, 95u));
  let c = worley(uv + 0.045 * jag, vec2i(3, 3), 96u);
  let cw = (c.f2 - c.f1) * 830.0; // mm from the line, about
  let width = 13.0 + 8.0 * noise(uv, vec2i(25, 25), 97u);
  let on = smoothstep(-0.08, 0.08, noise(uv, vec2i(3, 3), 98u));
  let seal = cover(cw - width, px) * on;
  colour = mix(colour, vec3f(0.36, 0.36, 0.38), seal);
  rough = mix(rough, 0.4, seal);
  relief = mix(relief, 3.2 - 1.2 * clamp(cw / max(width, 1.0), 0.0, 1.0), seal);
  occ = mix(occ, 1.0, seal);

  return Surf(colour, height, relief, rough, occ);
}

fn linePaint(uv: vec2f, px: f32) -> Surf {
  let w = vec2f(noise(uv, vec2i(40, 40), 100u), noise(uv, vec2i(40, 40), 101u));
  let cloud = fbm(uv, vec2i(3, 3), 3u, 102u);
  let speck = noise(uv, vec2i(400, 400), 103u);
  let grit = worley(uv, vec2i(220, 220), 104u);

  // Wear: broad patches eaten by ragged holes.
  let wear = fbm(uv + 0.01 * w, vec2i(7, 7), 5u, 105u) + 0.45 * fbm(uv, vec2i(2, 2), 2u, 106u) +
    speck * 0.07;
  let gone = smoothstep(0.36, 0.41, wear);
  let thin = smoothstep(0.08, 0.38, wear);
  let tip = (1.0 - smoothstep(0.25, 0.55, grit.f1)) * thin * step(grit.rand.z, 0.6);
  let c = worley(uv + 0.012 * w, vec2i(11, 11), 107u);
  let crack = cover((c.f2 - c.f1) * 80.0 - 1.4, px) * smoothstep(-0.02, 0.25, cloud + 0.3 * w.x);
  let bare = clamp(max(max(gone, tip), crack * 0.85), 0.0, 1.0);

  let dirt = fbm(uv + 0.02 * w, vec2i(9, 9), 4u, 108u);
  var paint = vec3f(0.95, 0.95, 0.93) * (1.0 + 0.04 * speck - 0.12 * thin);
  paint *= mix(vec3f(1.0), vec3f(0.72, 0.65, 0.55), smoothstep(0.0, 0.5, dirt));
  let under = vec3f(0.2, 0.19, 0.19) * (1.0 + 0.5 * speck + 0.5 * (grit.rand.w - 0.5));
  let colour = mix(paint, under, bare);
  // A dark chipped rim around the holes.
  let rim = smoothstep(0.33, 0.36, wear) * (1.0 - gone);
  let relief = (1.0 - bare) * 1.4 + speck * 0.2 + bare * (grit.f1 - 0.5) * 0.7 +
    noise(uv, vec2i(130, 130), 109u) * 0.15;
  return Surf(colour * (1.0 - 0.2 * rim), 0.62 + 0.2 * (1.0 - bare) + 0.1 * cloud, relief,
    mix(0.55 + 0.15 * dirt, 0.85, bare), 1.0 - 0.15 * rim);
}

/** Short random scratches, one per cell: coverage 0..1. */
fn scratches(uv: vec2f, per: i32, halfW: f32, px: f32, size: f32, seed: u32) -> f32 {
  let p = uv * f32(per);
  let i = vec2i(floor(p));
  var k = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let n = i + vec2i(x, y);
      let r = rand4(wrap(n, vec2i(per)), seed);
      let q = rand4(wrap(n, vec2i(per)), seed + 1u);
      let d = p - vec2f(n) - r.xy;
      let a = (r.z - 0.5) * 2.4 + select(0.0, 1.57, q.w < 0.25);
      let dir = vec2f(cos(a), sin(a));
      let len = 0.1 + 0.75 * r.w * r.w;
      let t = clamp(dot(d, dir), -len, len);
      let mm = length(d - dir * t) * size * 1000.0 / f32(per);
      k = max(k, cover(mm - halfW, px) * (1.0 - abs(t) / len * 0.7) * q.x);
    }
  }
  return k;
}

fn metal(uv: vec2f, px: f32) -> Surf {
  let brush = noise(uv, vec2i(3, 420), 120u) + 0.7 * noise(uv, vec2i(11, 230), 121u) +
    0.5 * noise(uv, vec2i(2, 90), 122u);
  let cloud = fbm(uv, vec2i(3, 3), 3u, 123u);
  let smudge = fbm(uv + 0.05 * noise(uv, vec2i(5, 5), 124u), vec2i(5, 5), 4u, 125u);
  let spangle = worley(uv, vec2i(34, 34), 126u);
  let speck = noise(uv, vec2i(500, 500), 127u);
  let fine = scratches(uv, 14, 0.7, px, 1.0, 128u);
  let deep = scratches(uv, 5, 1.1, px, 1.0, 130u);
  let dirt = smoothstep(0.0, 0.6, smudge) * 0.7;

  var tone = 0.85 + brush * 0.05 + cloud * 0.12 + (spangle.rand.z - 0.5) * 0.07 + speck * 0.03 -
    0.16 * dirt + 0.12 * fine + 0.14 * deep;
  let hue = mix(vec3f(0.98, 0.99, 1.02), vec3f(1.0, 0.93, 0.84), dirt);
  let rough = 0.38 + brush * 0.05 + cloud * 0.1 + 0.24 * dirt - 0.14 * fine - 0.18 * deep +
    (spangle.rand.w - 0.5) * 0.06;
  let relief = brush * 0.035 - fine * 0.07 - deep * 0.18;
  return Surf(hue * tone, 0.7 + cloud * 0.1, relief, rough, 1.0);
}

fn rubber(uv: vec2f, px: f32) -> Surf {
  let wob = 0.06 * noise(uv, vec2i(6, 20), 140u);
  let rib = smoothstep(-0.5, 0.5, sin((uv.y * 40.0 + wob) * TAU));
  let cloud = fbm(uv, vec2i(4, 4), 4u, 141u);
  let grain = noise(uv, vec2i(300, 300), 142u);
  let mid = noise(uv, vec2i(90, 90), 143u);
  let dust = smoothstep(-0.15, 0.45, cloud + 0.25 * mid) * (1.0 - 0.6 * rib);
  let nick = scratches(uv, 7, 0.6, px, 0.5, 144u);

  var colour = vec3f(0.66 + 0.1 * rib + 0.07 * grain);
  colour = mix(colour, vec3f(1.0, 0.92, 0.8), dust * (0.65 + 0.35 * grain));
  colour *= 1.0 + 0.25 * nick;
  let relief = rib * 1.1 + grain * 0.12 + mid * 0.12 - nick * 0.3;
  return Surf(colour, 0.4 + 0.4 * rib, relief, 0.82 + 0.13 * dust + 0.04 * grain,
    1.0 - 0.3 * (1.0 - rib));
}

fn plaster(uv: vec2f, px: f32) -> Surf {
  let stip = noise(uv, vec2i(330, 330), 150u) + 0.7 * noise(uv, vec2i(170, 150), 151u);
  let lap = noise(uv + vec2f(0.004 * noise(uv, vec2i(4, 9), 152u), 0.0), vec2i(14, 2), 153u);
  let cloud = fbm(uv, vec2i(3, 3), 4u, 154u);
  let mid = fbm(uv, vec2i(12, 12), 3u, 155u);
  let wall = noise(uv, vec2i(40, 40), 156u);

  var tone = 0.9 + cloud * 0.16 + mid * 0.07 + lap * 0.045 + stip * 0.015;
  var colour = vec3f(tone);
  var relief = stip * 0.42 + lap * 0.25 + wall * 0.4 + mid * 0.5;
  var rough = 0.68 + mid * 0.1 + stip * 0.03;
  var occ = 1.0;

  let s = streaks(uv, 160u);
  colour *= mix(vec3f(1.0), vec3f(0.76, 0.71, 0.6), s);
  let dirt = smoothstep(0.08, 0.45, fbm(uv, vec2i(6, 6), 4u, 157u));
  colour *= mix(vec3f(1.0), vec3f(0.84, 0.8, 0.73), dirt);

  // Knocks that took the paint off down to grey filler.
  let jag = vec2f(fbm(uv, vec2i(40, 40), 3u, 158u), fbm(uv, vec2i(40, 40), 3u, 159u));
  let c = worley(uv + 0.022 * jag, vec2i(13, 13), 163u);
  if (c.rand.z < 0.14) {
    let mm = c.f1 * (2500.0 / 13.0) - 6.0 - 34.0 * c.rand.w * c.rand.w;
    let chip = cover(mm, px);
    let lip = cover(abs(mm - 3.0) - 3.0, px);
    colour = mix(colour, vec3f(0.42, 0.42, 0.4) * (1.0 + 0.2 * stip), chip);
    colour *= 1.0 + 0.07 * lip;
    relief += -1.6 * chip + 0.3 * lip;
    rough = mix(rough, 0.92, chip);
    occ -= 0.15 * chip;
  }
  let scuff = scratches(uv, 6, 1.6, px, 2.5, 164u) * smoothstep(0.0, 0.3, mid);
  colour *= 1.0 - 0.3 * scuff;

  return Surf(colour, 0.65 + cloud * 0.15, relief, rough, occ);
}

fn enamel(uv: vec2f, px: f32) -> Surf {
  let peel = noise(uv, vec2i(190, 190), 170u) + 0.5 * noise(uv, vec2i(330, 330), 171u);
  let cloud = fbm(uv, vec2i(3, 3), 4u, 172u);
  let mid = fbm(uv, vec2i(14, 14), 3u, 173u);
  let dust = smoothstep(0.0, 0.45, fbm(uv, vec2i(7, 7), 4u, 174u));

  var colour = vec3f(0.93 + cloud * 0.12 + mid * 0.04) * mix(vec3f(1.0), vec3f(0.82, 0.77, 0.68), dust);
  var rough = 0.3 + 0.25 * dust + mid * 0.06;
  var relief = peel * 0.085 + mid * 0.1;
  var occ = 1.0;

  let jag = vec2f(fbm(uv, vec2i(45, 45), 3u, 175u), fbm(uv, vec2i(45, 45), 3u, 178u));
  let c = worley(uv + 0.016 * jag, vec2i(9, 9), 181u);
  if (c.rand.z < 0.28) {
    let cell = 1250.0 / 9.0;
    let r = 3.0 + 13.0 * c.rand.w * c.rand.w;
    let mm = c.f1 * cell - r;
    let chip = cover(mm, px);
    // Rust creeping under the enamel, and a thin run below the chip.
    let halo = (1.0 - smoothstep(2.0, r * 2.0 + 9.0, mm)) * (1.0 + mid);
    let below = -c.d.y * cell;
    let run = cover(abs(c.d.x * cell + 3.0 * mid) - r * 0.45, 6.0) * step(0.0, below) *
      (1.0 - smoothstep(r, r * 7.0, below));
    colour *= mix(vec3f(1.0), vec3f(0.82, 0.5, 0.26), clamp(max(halo, run * 0.75), 0.0, 1.0));
    colour = mix(colour, vec3f(0.34, 0.17, 0.09) * (1.0 + 0.6 * peel), chip);
    rough = mix(rough + 0.2 * halo, 0.82, chip);
    relief += -0.5 * chip + 0.2 * cover(mm - 3.0, px);
    occ -= 0.15 * chip;
  }
  let scuff = scratches(uv, 8, 0.6, px, 1.25, 182u);
  colour *= 1.0 - 0.2 * scuff;
  rough += 0.2 * scuff;

  return Surf(colour, 0.7 + cloud * 0.1, relief, rough, occ);
}

fn srgb(c: vec3f) -> vec3f {
  return select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308));
}

fn linear(c: vec3f) -> vec3f {
  return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045));
}

@compute @workgroup_size(8, 8)
fn generate(@builtin(global_invocation_id) id: vec3u) {
  let dim = textureDimensions(outAlbedo);
  if (any(id.xy >= dim) || id.z >= LAYERS) {
    return;
  }
  // Written with v pointing up; the renderer samples walls with v pointing down.
  var uv = (vec2f(id.xy) + 0.5) / vec2f(dim);
  uv.y = 1.0 - uv.y;
  var sizes = SIZE;
  let px = sizes[id.z] * 1000.0 / f32(dim.x); // texel in mm
  var s: Surf;
  switch id.z {
    case CONCRETE: { s = concrete(uv, px); }
    case FLOOR: { s = floorSlab(uv, px); }
    case ASPHALT: { s = asphaltRoof(uv, px); }
    case LINE_PAINT: { s = linePaint(uv, px); }
    case METAL: { s = metal(uv, px); }
    case RUBBER: { s = rubber(uv, px); }
    case PLASTER: { s = plaster(uv, px); }
    default: { s = enamel(uv, px); }
  }
  let colour = srgb(clamp(s.tint, vec3f(0.0), vec3f(1.0)));
  textureStore(outAlbedo, id.xy, id.z, vec4f(colour, clamp(s.height, 0.0, 1.0)));
  textureStore(outProp, id.xy, id.z,
    vec4f(s.relief, clamp(s.rough, 0.05, 1.0), clamp(s.occ, 0.0, 1.0), 0.0));
}

fn relief(p: vec2i, dim: vec2i, layer: u32) -> f32 {
  return textureLoad(inProp, wrap(p, dim), layer, 0).x;
}

/** Normals and cavity occlusion from the relief. */
@compute @workgroup_size(8, 8)
fn derive(@builtin(global_invocation_id) id: vec3u) {
  let dim = vec2i(textureDimensions(inProp));
  let p = vec2i(id.xy);
  if (any(p >= dim) || id.z >= LAYERS) {
    return;
  }
  var sizes = SIZE;
  let texel = sizes[id.z] * 1000.0 / f32(dim.x);
  let prop = textureLoad(inProp, p, id.z, 0);
  let gx = relief(p + vec2i(1, 0), dim, id.z) - relief(p - vec2i(1, 0), dim, id.z);
  let gy = relief(p + vec2i(0, 1), dim, id.z) - relief(p - vec2i(0, 1), dim, id.z);
  let n = normalize(vec3f(-gx, -gy, 2.0 * texel));
  var around = 0.0;
  for (var k = 0; k < 8; k++) {
    let a = f32(k) * TAU / 8.0;
    around += relief(p + vec2i(round(vec2f(cos(a), sin(a)) * 4.0)), dim, id.z);
  }
  let cavity = max(around / 8.0 - prop.x, 0.0) / (3.0 * texel);
  let occ = clamp(prop.z - cavity, 0.25, 1.0);
  textureStore(outSurface, id.xy, id.z, vec4f(n.xy * 0.5 + 0.5, prop.y, occ));
}

/** Box filter in linear light; alpha (height) is linear already. */
@compute @workgroup_size(8, 8)
fn mipAlbedo(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= textureDimensions(mipDst)) || id.z >= LAYERS) {
    return;
  }
  var sum = vec4f(0.0);
  for (var k = 0u; k < 4u; k++) {
    let t = textureLoad(mipSrc, id.xy * 2u + vec2u(k & 1u, k >> 1u), id.z, 0);
    sum += vec4f(linear(t.rgb), t.a);
  }
  sum /= 4.0;
  textureStore(mipDst, id.xy, id.z, vec4f(srgb(sum.rgb), sum.a));
}

/** Averages normals; what they lose in length becomes roughness. */
@compute @workgroup_size(8, 8)
fn mipSurface(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= textureDimensions(mipDst)) || id.z >= LAYERS) {
    return;
  }
  var n = vec3f(0.0);
  var rough = 0.0;
  var occ = 0.0;
  for (var k = 0u; k < 4u; k++) {
    let t = textureLoad(mipSrc, id.xy * 2u + vec2u(k & 1u, k >> 1u), id.z, 0);
    let xy = t.xy * 2.0 - 1.0;
    n += vec3f(xy, sqrt(max(1.0 - dot(xy, xy), 0.0))) * 0.25;
    rough += t.z * 0.25;
    occ += t.w * 0.25;
  }
  let len = clamp(length(n), 0.05, 1.0);
  // Toksvig: variance of the normals adds to alpha squared (alpha = roughness squared).
  let a2 = rough * rough * rough * rough + (1.0 - len) / len * 0.5;
  let dir = normalize(n);
  textureStore(mipDst, id.xy, id.z,
    vec4f(dir.xy * 0.5 + 0.5, min(sqrt(sqrt(a2)), 1.0), occ));
}
