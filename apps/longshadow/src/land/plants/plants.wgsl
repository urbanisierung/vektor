// The plants' layers: 0 leaf atlas A, 1 leaf atlas B, 2 beech bark, 3 pine bark, 4.. left blank for impostors.
// Colours are real albedo, linear: materials use base colour 1.
//
// A leaf card is 2 x 2 cells, each with one twig that enters at the middle of its lower edge. Inside a cell
// q runs 0..1, y up. Alpha (height) is a distance to the outline, 0.5 on it and saturating 6 texels
// away, so that `cutout: 0.5` cuts clean and mips hold. Colour is leaf colour everywhere, also outside.

const PI = 3.14159265;
const CELL_MM = 500.0; // one cell of a leaf layer, for relief
const MARGIN = 0.04; // of a cell, kept empty

struct Ink {
  col: vec3f,
  relief: f32,
  rough: f32,
  occ: f32,
}

/** The card as painted so far. */
struct Card {
  ink: Ink,
  d: f32,   // to the nearest outline, cell units, negative inside
  cov: f32, // how much of this texel something covers
  t: f32,   // one texel, cell units
}

/** Lays one shape over what is there; `d` is its signed distance. What lies below gets its shadow. */
fn lay(c: ptr<function, Card>, d: f32, ink: Ink) {
  let t = (*c).t;
  if (d > 0.035 && (*c).d < d) {
    return;
  }
  if ((*c).cov > 0.0 && d > 0.0 && d < 0.028) {
    let s = 1.0 - d / 0.028;
    (*c).ink.col *= 1.0 - 0.34 * s * s;
    (*c).ink.occ *= 1.0 - 0.3 * s * s;
  }
  let k = cover(d, t);
  if (k > 0.0) {
    let w = select(k, 1.0, (*c).cov == 0.0);
    (*c).ink.col = mix((*c).ink.col, ink.col, w);
    (*c).ink.relief = mix((*c).ink.relief, ink.relief, w);
    (*c).ink.rough = mix((*c).ink.rough, ink.rough, w);
    (*c).ink.occ = mix((*c).ink.occ, ink.occ, w);
    (*c).cov += k * (1.0 - (*c).cov);
  } else if ((*c).cov == 0.0 && d < (*c).d) {
    (*c).ink = ink;
  }
  (*c).d = min((*c).d, d);
}

fn dirOf(a: f32) -> vec2f {
  return vec2f(cos(a), sin(a));
}

/** p in the frame of a: x along it, y to its left. */
fn into(p: vec2f, a: vec2f) -> vec2f {
  return vec2f(dot(p, a), a.x * p.y - a.y * p.x);
}

fn rnd(i: u32, seed: u32) -> vec4f {
  return rand4(vec2i(i32(i), i32(seed)), 900u + seed);
}

// The cards do not paint: they list the shapes that may reach this texel, and atlas() paints the list in
// one loop. Each painter then has one call site. Compilers inline every call, and with the painters inlined
// wherever a card draws, software WebGPU needed minutes to build this.
const WOOD = 0u;
const BLADE = 1u;
const BRUSH = 2u;
const HAW = 3u;
const DRUPES = 4u;
const BELL = 5u;
const FRAME = 6u; // the shapes that follow are in a frond's own frame

struct Shape {
  kind: u32,
  v: array<vec4f, 5>,
}

/** More than ever reach one texel. */
const SHAPES = 96u;
var<private> shapes: array<Shape, SHAPES>;
var<private> shapeCount: u32;

fn push(kind: u32, v0: vec4f, v1: vec4f, v2: vec4f, v3: vec4f, v4: vec4f) {
  if (shapeCount < SHAPES) {
    shapes[shapeCount] = Shape(kind, array<vec4f, 5>(v0, v1, v2, v3, v4));
    shapeCount += 1u;
  }
}

fn wood(q: vec2f, a: vec2f, b: vec2f, wa: f32, wb: f32, bark: vec3f) {
  let e = b - a;
  let p = q - a - e * clamp(dot(q - a, e) / dot(e, e), 0.0, 1.0);
  if (dot(p, p) <= 0.003) {
    push(WOOD, vec4f(a, b), vec4f(wa, wb, 0.0, 0.0), vec4f(bark, 0.0), vec4f(0.0), vec4f(0.0));
  }
}

/** A round, tapering, slightly knotty piece of wood from a to b. */
fn drawWood(c: ptr<function, Card>, q: vec2f, a: vec2f, b: vec2f, wa: f32, wb: f32, bark: vec3f) {
  let e = b - a;
  let h = clamp(dot(q - a, e) / dot(e, e), 0.0, 1.0);
  let p = q - a - e * h;
  let w = mix(wa, wb, h) * (1.0 + 0.12 * noise(q, vec2i(70, 70), 40u));
  let d = length(p) - w;
  if (d > 0.035) {
    return;
  }
  let r = clamp(length(p) / w, 0.0, 1.0);
  let round = sqrt(max(1.0 - r * r, 0.0));
  let skin = noise(q, vec2i(180, 180), 41u);
  let pale = smoothstep(0.15, 0.5, noise(q, vec2i(36, 36), 42u));
  var col = bark * (1.0 + 0.45 * skin);
  col = mix(col, vec3f(0.2, 0.21, 0.16), 0.5 * pale);
  lay(c, d, Ink(col * (0.6 + 0.4 * round), 1.0 + round * w * CELL_MM * 0.8 + skin * 0.5, 0.8, 0.75 + 0.25 * round));
}

struct Blade {
  base: vec2f,
  angle: f32,
  len: f32,
  half: f32,   // greatest half width
  bend: f32,   // sideways curve of the midrib, part of len
  round: f32,  // 0 pointed ovate .. 1 round
  teeth: f32,  // depth of the toothing, part of the half width
  veins: f32,  // side veins on each half
  fold: f32,   // -1..1, curl across
}

struct Skin {
  col: vec3f,
  vein: vec3f,
  dry: f32,   // browned edge and spots
  gloss: f32, // roughness
  lift: f32,  // mm above the card
}

fn blade(q: vec2f, l: Blade, s: Skin, id: u32) {
  let mid = l.base + dirOf(l.angle) * l.len * 0.5;
  let reach = l.len * 0.5 + 0.04 + abs(l.bend) * l.len;
  if (dot(q - mid, q - mid) <= reach * reach) {
    push(BLADE, vec4f(l.base, l.angle, l.len), vec4f(l.half, l.bend, l.round, l.teeth),
      vec4f(l.veins, l.fold, s.gloss, s.lift), vec4f(s.col, s.dry), vec4f(s.vein, f32(id)));
  }
}

/** A leaf blade with midrib, side veins, teeth and curl. */
fn drawBlade(c: ptr<function, Card>, q: vec2f, l: Blade, s: Skin, id: u32) {
  let p = into(q - l.base, dirOf(l.angle));
  let u = p.x / l.len;
  let uc = clamp(u, 0.0, 1.0);
  let r = p.y - l.bend * l.len * uc * uc;
  let side = select(-1.0, 1.0, r > 0.0);
  let across = abs(r);
  // Ovate: blunt at the stalk, drawn out to the tip.
  let pointed = pow(uc, 0.62) * pow(1.0 - uc, 0.95) * 2.75;
  let circle = sqrt(max(1.0 - pow(abs(uc * 2.0 - 1.0), 2.0), 0.0)) * (1.0 - 0.45 * smoothstep(0.82, 1.0, uc));
  var hw = l.half * mix(pointed, circle, l.round);
  // Vein coordinate: veins leave the midrib slanting towards the tip.
  let along = uc * l.len - across * 0.85 + 0.1 * l.len * pow(across / max(l.half, 1e-4), 2.0);
  let gap = l.len * 0.82 / l.veins;
  let phase = along / gap + select(0.0, 0.35, side > 0.0);
  // A tooth ends each vein.
  hw *= 1.0 + l.teeth * (fract(phase + 0.5) - 0.55) * smoothstep(0.08, 0.25, uc) * (1.0 - smoothstep(0.85, 0.97, uc));
  hw *= 1.0 + 0.07 * noise(q, vec2i(23, 23), 50u + (id & 7u));
  var d = max((across - hw) * 0.85, max(-p.x, p.x - l.len));
  // Stalk.
  let stalk = length(vec2f(max(abs(p.x + 0.012) - 0.018, 0.0), p.y)) - 0.0033;
  d = min(d, stalk);
  if (d > 0.035) {
    return;
  }
  // Outside and over something painted: only the shadow and the distance matter, spare the colour.
  if ((*c).cov > 0.0 && d > (*c).t) {
    lay(c, d, (*c).ink);
    return;
  }
  let h = rnd(id, 51u);
  // Insects have been at it.
  if (h.x < 0.35 && l.len > 0.08) {
    let hole = vec2f(0.25 + 0.5 * h.y, (h.z - 0.5) * 1.1) * vec2f(l.len, l.half);
    let hr = 0.004 + 0.01 * h.w * h.w + 0.003 * noise(q, vec2i(90, 90), 52u);
    d = max(d, hr - length(vec2f(p.x, r) - hole));
  }
  let x = clamp(across / max(hw, 1e-4), 0.0, 1.0);
  let midW = 0.0045 * (1.0 - 0.8 * uc);
  let midrib = 1.0 - smoothstep(midW * 0.4, midW + (*c).t, across);
  let vd = abs(fract(phase) - 0.5) * gap * 0.76; // distance to the nearest side vein
  let veined = smoothstep(0.02, 0.1, uc) * (1.0 - smoothstep(0.8, 0.98, x)) * step(0.0, along) * step(along, l.len * 0.84);
  let vein = (1.0 - smoothstep(0.0005, 0.0022 + 0.5 * (*c).t, vd)) * veined * (1.0 - 0.55 * x);
  // Network of fine veins between them.
  let net = worley(q, vec2i(95, 95), 53u);
  let netline = 1.0 - smoothstep(0.02, 0.2, net.f2 - net.f1);
  let mottle = fbm(q, vec2i(11, 11), 3u, 54u + (id & 3u));
  let fine = noise(q, vec2i(260, 260), 55u);

  var col = s.col * (1.0 + 0.3 * mottle + 0.1 * fine - 0.09 * netline);
  // Darker along the veins' furrows, one half catches the light differently.
  col *= 1.0 + 0.07 * side * l.fold - 0.14 * (1.0 - smoothstep(0.0, gap * 0.22, vd)) * veined;
  col = mix(col, s.vein, clamp(0.75 * vein + 0.9 * midrib, 0.0, 1.0));
  // Brown eats in from the edge and tip.
  let burn = smoothstep(1.0 - 0.75 * s.dry, 1.12 - 0.5 * s.dry, 0.55 * x + 0.5 * uc * uc + 0.9 * mottle);
  let brown = vec3f(0.15, 0.07, 0.02) * (1.0 + 0.9 * mottle + 0.3 * fine);
  col = mix(col, vec3f(0.24, 0.17, 0.025), 0.7 * smoothstep(0.0, 0.3, burn) * (1.0 - burn) * s.dry);
  col = mix(col, brown, burn * step(0.01, s.dry));
  // Specks of fungus.
  let spot = worley(q, vec2i(38, 38), 56u + (id & 3u));
  if (spot.rand.z < 0.02 + 0.16 * s.dry) {
    col = mix(col, vec3f(0.075, 0.04, 0.015), 1.0 - smoothstep(0.08, 0.28, spot.f1));
  }
  col *= 1.0 - 0.12 * smoothstep(0.85, 1.0, x);
  if (stalk < 0.0) {
    col = s.vein * 0.75;
  }

  let bulge = sqrt(clamp(vd / (gap * 0.38), 0.0, 1.0)) * veined;
  let curl = l.fold * x * x * l.half * CELL_MM * 0.16;
  var relief = s.lift + curl + (1.0 - x) * 1.2 + bulge * 1.1 - midrib * 0.2 + vein * 0.25 + netline * -0.12
    + (h.y - 0.5) * r * CELL_MM * 0.5 + (h.z - 0.5) * (uc - 0.5) * l.len * CELL_MM * 0.35 + mottle * 0.8;
  relief += 1.1 * (1.0 - smoothstep(0.0, midW * 1.6, across));
  lay(c, d, Ink(col, relief, s.gloss + 0.05 * mottle + 0.06 * burn, 1.0 - 0.18 * midrib - 0.1 * (1.0 - smoothstep(0.0, 0.3, uc))));
}

/** A twig's way: a quadratic curve. */
struct Way {
  a: vec2f,
  b: vec2f,
  c: vec2f,
}

fn at(w: Way, t: f32) -> vec2f {
  return mix(mix(w.a, w.b, t), mix(w.b, w.c, t), t);
}

fn twigs(q: vec2f, w: Way, wa: f32, wb: f32, bark: vec3f, kink: f32) {
  var last = w.a;
  for (var k = 1; k <= 7; k++) {
    let t = f32(k) / 7.0;
    var p = at(w, t);
    if (k < 7) {
      p.x += kink * (f32(k & 1) - 0.5);
    }
    wood(q, last, p, mix(wa, wb, t - 1.0 / 7.0), mix(wa, wb, t), bark);
    last = p;
  }
}

/** Broadleaves in one cell. */
struct Sort {
  len: f32,
  half: f32, // part of len
  round: f32,
  teeth: f32,
  veins: f32,
  col: vec3f,
  pale: vec3f, // the yellowish end of the range
  vein: vec3f,
  browns: f32, // share of dry leaves
  gloss: f32,
  splay: f32,  // angle off the twig
}

/** How long a leaf from `base` towards `a` may be and stay on the card. */
fn room(base: vec2f, a: f32) -> f32 {
  let dir = dirOf(a);
  let lim = select(vec2f(MARGIN + 0.02), vec2f(1.0 - MARGIN - 0.02), dir > vec2f(0.0));
  let t = (lim - base) / select(dir, vec2f(1e-3), abs(dir) < vec2f(1e-3));
  return min(t.x, t.y);
}

/** Leaves alternating along a twig, the last one at its end. */
fn sprig(q: vec2f, w: Way, n: u32, src: f32, sort: Sort, first: u32) {
  for (var k = 0u; k < n; k++) {
    let id = first + k;
    let h = rnd(id, 1u);
    let g = rnd(id, 2u);
    let end = k + 1u == n;
    let t = select(src + (0.98 - src) * (f32(k) + 0.4 * h.x) / f32(n - 1u), 1.0, end);
    let p = at(w, t);
    let tan = normalize(at(w, min(t + 0.05, 1.0)) - at(w, max(t - 0.05, 0.0)));
    let side = select(-1.0, 1.0, ((k + first) & 1u) == 0u);
    var a = atan2(tan.y, tan.x) + select(side * sort.splay * (0.75 + 0.5 * h.y), (h.y - 0.5) * 0.5, end);
    // Leaves turn their blades outwards and hang a little.
    a += (h.z - 0.5) * 0.3;
    let base = p + dirOf(a) * 0.028;
    var len = sort.len * (0.78 + 0.4 * h.w) * select(1.0, 0.92, end) * (0.8 + 0.2 * smoothstep(0.0, 0.3, t));
    len = clamp(room(base, a), sort.len * 0.55, len);
    let age = g.x * g.x;
    var col = mix(sort.col, sort.pale, age) * (0.82 + 0.36 * g.y);
    var dry = max(g.z - 0.6, 0.0) * 0.9;
    if (g.w < sort.browns) {
      col = mix(sort.pale, vec3f(0.19, 0.095, 0.022), 0.6 + 0.4 * h.x);
      dry = 0.85;
    }
    wood(q, p, base, 0.0042, 0.0032, sort.vein * 0.6);
    let leaf = Blade(base, a, len, len * sort.half * (0.9 + 0.2 * g.y), (h.x - 0.5) * 0.16, sort.round,
      sort.teeth, sort.veins, (g.x - 0.35) * 1.6);
    let skin = Skin(col, mix(col * 1.7, sort.vein, 0.5), dry, sort.gloss + 0.08 * (h.z - 0.5),
      2.0 + 0.45 * f32(k % 5u) + 2.0 * h.z);
    blade(q, leaf, skin, id);
  }
}

const TWIG = vec3f(0.085, 0.06, 0.042);

fn beechCard(q: vec2f) {
  let sort = Sort(0.335, 0.41, 0.12, 0.09, 6.0, vec3f(0.066, 0.122, 0.022), vec3f(0.165, 0.19, 0.028),
    vec3f(0.2, 0.22, 0.055), 0.08, 0.5, 0.95);
  let main = Way(vec2f(0.5, MARGIN), vec2f(0.44, 0.42), vec2f(0.53, 0.78));
  let left = Way(vec2f(0.478, 0.21), vec2f(0.32, 0.27), vec2f(0.19, 0.53));
  let right = Way(vec2f(0.485, 0.36), vec2f(0.68, 0.4), vec2f(0.78, 0.66));
  twigs(q, left, 0.008, 0.0035, TWIG, 0.014);
  sprig(q, left, 7u, 0.28, sort, 40u);
  twigs(q, right, 0.008, 0.0035, TWIG, 0.014);
  sprig(q, right, 7u, 0.22, sort, 60u);
  twigs(q, main, 0.012, 0.004, TWIG, 0.018);
  sprig(q, main, 10u, 0.26, sort, 80u);
}

fn orchardCard(q: vec2f) {
  let sort = Sort(0.215, 0.415, 0.5, 0.06, 5.0, vec3f(0.052, 0.102, 0.024), vec3f(0.14, 0.17, 0.035),
    vec3f(0.17, 0.2, 0.07), 0.05, 0.46, 1.05);
  let main = Way(vec2f(0.5, MARGIN), vec2f(0.55, 0.45), vec2f(0.46, 0.82));
  let left = Way(vec2f(0.515, 0.2), vec2f(0.35, 0.25), vec2f(0.18, 0.4));
  let right = Way(vec2f(0.52, 0.3), vec2f(0.7, 0.33), vec2f(0.84, 0.48));
  let upper = Way(vec2f(0.515, 0.5), vec2f(0.36, 0.56), vec2f(0.23, 0.72));
  let top = Way(vec2f(0.508, 0.56), vec2f(0.66, 0.63), vec2f(0.74, 0.79));
  let bark = vec3f(0.075, 0.055, 0.045);
  twigs(q, left, 0.008, 0.003, bark, 0.02);
  sprig(q, left, 8u, 0.2, sort, 100u);
  twigs(q, right, 0.008, 0.003, bark, 0.02);
  sprig(q, right, 8u, 0.2, sort, 120u);
  twigs(q, upper, 0.007, 0.003, bark, 0.02);
  sprig(q, upper, 7u, 0.25, sort, 140u);
  twigs(q, top, 0.007, 0.003, bark, 0.02);
  sprig(q, top, 7u, 0.25, sort, 160u);
  twigs(q, main, 0.013, 0.0035, bark, 0.026);
  sprig(q, main, 10u, 0.22, sort, 180u);
}

fn bushCard(q: vec2f) {
  let sort = Sort(0.182, 0.4, 0.4, 0.1, 4.0, vec3f(0.058, 0.108, 0.026), vec3f(0.15, 0.18, 0.032),
    vec3f(0.15, 0.18, 0.06), 0.06, 0.52, 0.95);
  let bark = vec3f(0.07, 0.048, 0.035);
  for (var k = 0u; k < 7u; k++) {
    let h = rnd(k, 3u);
    let a = 1.5708 + (f32(k) - 3.0) * 0.36 + (h.x - 0.5) * 0.15;
    let src = vec2f(0.5, 0.06 + 0.035 * f32(k % 3u));
    let tip = vec2f(0.5, 0.2) + dirOf(a) * vec2f(0.38, 0.62) * (0.9 + 0.16 * h.y);
    let bow = mix(src, tip, 0.5) + vec2f((h.z - 0.5) * 0.1, 0.08);
    let w = Way(src, bow, tip);
    twigs(q, w, 0.009, 0.003, bark, 0.022);
    sprig(q, w, 11u, 0.14, sort, 200u + 16u * k);
  }
  // Haws.
  for (var k = 0u; k < 14u; k++) {
    let h = rnd(k, 4u);
    let at0 = vec2f(0.5, 0.52) + (vec2f(h.x, h.y) - 0.5) * vec2f(0.55, 0.45);
    let near = at0 + (vec2f(h.z, h.w) - 0.5) * 0.04;
    for (var j = 0; j < 2; j++) {
      let o = select(near, at0, j == 0);
      if (distance(q, o) < 0.046) {
        push(HAW, vec4f(o, h.z, 0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0));
      }
    }
  }
}

fn drawHaw(c: ptr<function, Card>, p: vec2f, tone: f32) {
  let d = length(p) - 0.011;
  if (d < 0.035) {
    let z = sqrt(max(1.0 - dot(p, p) / (0.011 * 0.011), 0.0));
    var col = vec3f(0.22, 0.016, 0.01) * (0.6 + 0.8 * tone) * (0.45 + 0.55 * z);
    col += 0.06 * (1.0 - smoothstep(0.001, 0.005, length(p - vec2f(-0.004, 0.004))));
    lay(c, d, Ink(col, 6.0 + 6.0 * z, 0.3, 0.7 + 0.3 * z));
  }
}

/** One needle: from `a` to `b`, `w` half wide, pointed. */
fn needle(c: ptr<function, Card>, p: vec2f, a: vec2f, b: vec2f, w: f32, col: vec3f, lift: f32) {
  let e = b - a;
  let h = clamp(dot(p - a, e) / dot(e, e), 0.0, 1.0);
  let o = p - a - e * h;
  if (dot(o, o) > 0.0009) {
    return;
  }
  let hw = w * (1.0 - 0.6 * smoothstep(0.7, 1.0, h));
  let l = length(o);
  let d = l - hw;
  if (d > 0.025) {
    return;
  }
  let x = clamp(l / hw, 0.0, 1.0);
  let round = sqrt(1.0 - x * x);
  // Brown sheath at the foot, paler yellow tip, a light keel.
  var k = mix(vec3f(0.17, 0.11, 0.05), col, smoothstep(0.02, 0.13, h));
  k = mix(k, col * vec3f(1.9, 1.6, 0.8), smoothstep(0.72, 1.0, h));
  k *= 0.72 + 0.28 * round + 0.35 * (1.0 - smoothstep(0.0, 0.45, x));
  lay(c, d, Ink(k, lift + 1.6 * round + 2.5 * h, 0.48, 0.65 + 0.35 * smoothstep(0.0, 0.4, h)));
}

struct Brush {
  len: f32,    // of the needles
  angle: f32,  // off the twig
  gap: f32,    // between needles
  w: f32,
  col: vec3f,
  lift: f32,
}

/** How far the needles of a brush reach from its twig. */
fn brushReach(br: Brush) -> f32 {
  return br.len * 1.1 + 0.03;
}

/** Needles in pairs all along a twig from a to b, and a tuft at its end. */
fn brush(q: vec2f, a: vec2f, b: vec2f, br: Brush, seed: u32) {
  let e = b - a;
  let n = length(e);
  let p = into(q - a, e / n);
  let far = brushReach(br);
  if (p.x >= -far && p.x <= n + far && abs(p.y) <= far) {
    push(BRUSH, vec4f(a, b), vec4f(br.len, br.angle, br.gap, br.w), vec4f(br.col, br.lift),
      vec4f(f32(seed), 0.0, 0.0, 0.0), vec4f(0.0));
  }
}

fn drawBrush(c: ptr<function, Card>, q: vec2f, a: vec2f, b: vec2f, br: Brush, seed: u32) {
  let e = b - a;
  let n = length(e);
  let u = e / n;
  let p = into(q - a, u);
  let far = brushReach(br);
  let side = select(-1.0, 1.0, p.y > 0.0);
  let local = vec2f(p.x, abs(p.y));
  let count = i32(n / br.gap);
  for (var row = 0u; row < 3u; row++) {
    let slope = br.angle * (0.65 + 0.35 * f32(row));
    let shade = 0.62 + 0.19 * f32(row);
    let k0 = i32((local.x - local.y / tan(slope)) / br.gap);
    for (var k = max(k0 - 4, 0); k <= min(k0 + 4, count); k++) {
      let h = rand4(vec2i(k, i32(row) * 2 + i32(side)), seed);
      let src = vec2f((f32(k) + 0.33 * f32(row) + 0.5 * h.x) * br.gap, 0.0);
      let ang = slope + (h.y - 0.5) * 0.3;
      let len = br.len * (0.72 + 0.4 * h.z) * (1.0 - 0.25 * src.x / max(n, 0.2));
      let bend = src + dirOf(ang) * len * 0.55;
      let tip = bend + dirOf(ang - 0.18 * (h.w - 0.3)) * len * 0.45;
      let col = br.col * shade * (0.75 + 0.55 * h.w);
      var tail = src;
      var to = bend;
      var w = br.w;
      for (var half = 0; half < 2; half++) {
        needle(c, local, tail, to, w, col, br.lift + 2.0 * f32(row) + h.z);
        tail = bend;
        to = tip;
        w = br.w * 0.85;
      }
    }
  }
  if (length(vec2f(p.x - n, p.y)) < far) {
    for (var k = 0; k < 15; k++) {
      let h = rand4(vec2i(k, 77), seed);
      let ang = (f32(k) - 7.0) * 0.17 + (h.x - 0.5) * 0.2;
      let src = vec2f(n - 0.02 * h.y, 0.0);
      needle(c, p, src, src + dirOf(ang) * br.len * (0.65 + 0.35 * h.z), br.w,
        br.col * (0.9 + 0.5 * h.w), br.lift + 5.0 + h.y);
    }
  }
}

fn pineCard(q: vec2f) {
  let bark = vec3f(0.15, 0.08, 0.04);
  let col = vec3f(0.038, 0.083, 0.043);
  let br = Brush(0.19, 0.9, 0.0095, 0.0044, col, 2.0);
  var src = array<vec2f, 6>(vec2f(0.5, 0.17), vec2f(0.5, 0.2), vec2f(0.49, 0.4), vec2f(0.49, 0.43),
    vec2f(0.5, 0.6), vec2f(0.5, 0.04));
  var to = array<vec2f, 6>(vec2f(0.2, 0.37), vec2f(0.81, 0.4), vec2f(0.22, 0.65), vec2f(0.79, 0.68),
    vec2f(0.34, 0.83), vec2f(0.53, 0.84));
  for (var k = 0u; k < 6u; k++) {
    wood(q, src[k], to[k], select(0.009, 0.015, k == 5u), 0.006, bark);
    let start = select(mix(src[k], to[k], 0.16), vec2f(0.502, 0.2), k == 5u);
    var b = br;
    b.col *= 0.9 + 0.22 * rnd(k, 5u).x;
    b.lift = 1.0 + 2.0 * f32(k % 3u);
    brush(q, start, to[k], b, 300u + k);
    // The twig shows through between the needles.
    wood(q, src[k], mix(src[k], to[k], 0.8), select(0.006, 0.01, k == 5u), 0.003, bark);
  }
}

/** A frond, pinnate twice. */
fn fernCard(q: vec2f) {
  let axis = Way(vec2f(0.5, MARGIN), vec2f(0.45, 0.55), vec2f(0.55, 0.95));
  let green = vec3f(0.062, 0.135, 0.025);
  let stem = vec3f(0.13, 0.12, 0.028);
  let pairs = 12;
  for (var k = 0; k < pairs; k++) {
    for (var s = 0; s < 2; s++) {
      let side = f32(s * 2 - 1);
      let t = 0.13 + 0.82 * (f32(k) + 0.5 * f32(s)) / f32(pairs);
      let h = rand4(vec2i(k, s), 310u);
      let o = at(axis, t);
      let tan = normalize(at(axis, t + 0.02) - at(axis, t - 0.02));
      // Longest a third of the way up.
      let len = 0.5 * pow(1.02 - t, 0.6) * smoothstep(-0.12, 0.34, t) * (0.9 + 0.2 * h.x);
      let a = atan2(tan.y, tan.x) - side * (1.3 - 0.5 * t + 0.14 * (h.y - 0.5));
      let mid = o + dirOf(a) * len * 0.5;
      if (distance(q, mid) > len * 0.5 + 0.09) {
        continue;
      }
      let curl = side * 0.09 * len; // tips turn up
      let p = frond(q, o, a, curl, len);
      push(FRAME, vec4f(o, a, curl), vec4f(len, 0.0, 0.0, 0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0));
      let col = green * (0.85 + 0.35 * h.z) * mix(vec3f(1.0), vec3f(1.5, 1.3, 0.8), t * t * 0.6 + select(0.0, 1.2, h.w < 0.07));
      let lift = 3.0 + 3.0 * t + 1.5 * h.x;
      let gap = max(len / 9.0, 0.018);
      let j0 = i32(p.x / gap);
      for (var j = max(j0 - 2, 0); j <= j0 + 1; j++) {
        let x = (f32(j) + 0.6) * gap;
        if (x > len - gap * 0.5) {
          break;
        }
        let w = rand4(vec2i(j, k * 2 + s), 311u);
        let pl = max(len * 0.21 * (1.0 - pow(x / len, 2.0) * 0.82), gap * 0.8);
        for (var m = 0; m < 2; m++) {
          let ms = f32(m * 2 - 1);
          let pinnule = Blade(vec2f(x + 0.25 * gap * f32(m), 0.0), ms * (1.2 - 0.25 * x / len) + (w.x - 0.5) * 0.2,
            pl * (0.9 + 0.2 * w.y), min(pl * 0.38, gap * 0.6), -ms * 0.12, 0.6, 0.1, 4.0, 0.5);
          blade(p, pinnule, Skin(col * (0.9 + 0.2 * w.z), col * 1.7, 0.0, 0.55, lift + 0.4 * w.w), u32(j * 2 + m + k * 40));
        }
      }
      // Its end and its rib.
      blade(p, Blade(vec2f(len - gap, 0.0), 0.0, gap * 1.9, gap * 0.36, 0.0, 0.1, 0.25, 4.0, 0.3),
        Skin(col, col * 1.7, 0.0, 0.55, lift), u32(k));
      wood(p, vec2f(0.0), vec2f(len - gap, 0.0), 0.004, 0.0016, stem);
      push(FRAME, vec4f(0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0));
    }
  }
  twigs(q, axis, 0.011, 0.002, stem, 0.0);
  blade(q, Blade(at(axis, 0.93), 1.33, 0.075, 0.016, 0.0, 0.2, 0.3, 5.0, 0.3),
    Skin(green * 1.4, green * 2.4, 0.0, 0.55, 6.0), 5u);
}

fn thorns(q: vec2f, w: Way, wa: f32) {
  for (var k = 0u; k < 14u; k++) {
    let t = 0.05 + 0.065 * f32(k);
    let o = at(w, t);
    let tan = normalize(at(w, t + 0.02) - at(w, t - 0.02));
    let side = select(-1.0, 1.0, (k & 1u) == 0u);
    let out = vec2f(-tan.y, tan.x) * side;
    let tip = o + out * (wa * (1.0 - 0.5 * t) + 0.017) - tan * 0.012;
    wood(q, o, tip, 0.006, 0.0006, vec3f(0.2, 0.08, 0.045));
  }
}

/** Five leaflets on a stalk, or three. */
fn compound(q: vec2f, src: vec2f, hub: vec2f, len: f32, leaflets: u32, id: u32) {
  wood(q, src, hub, 0.0055, 0.004, vec3f(0.1, 0.075, 0.03));
  let dir = normalize(hub - src);
  let base = atan2(dir.y, dir.x);
  var turn = array<f32, 5>(0.0, 1.15, -1.15, 2.2, -2.2);
  for (var k = leaflets; k > 0u; k--) {
    let i = k - 1u;
    let h = rnd(id + i, 6u);
    let a = base + turn[i] + (h.x - 0.5) * 0.25;
    let want = len * select(select(0.68, 0.84, i < 3u), 1.0, i == 0u) * (0.9 + 0.2 * h.y);
    let l = clamp(room(hub + dirOf(a) * 0.018, a), len * 0.4, want);
    let col = mix(vec3f(0.042, 0.092, 0.024), vec3f(0.1, 0.14, 0.03), h.z * h.z);
    let red = select(0.0, 1.0, h.w < 0.1);
    let leaf = Blade(hub + dirOf(a) * 0.018, a, l, l * 0.39, (h.z - 0.5) * 0.15, 0.25, 0.22, 7.0, 0.7);
    blade(q, leaf, Skin(mix(col, vec3f(0.17, 0.05, 0.02), red), mix(col * 2.0, vec3f(0.16, 0.17, 0.07), 0.5),
      red * 0.4 + max(h.w - 0.75, 0.0), 0.5, 3.0 + f32(i) * 0.6 + 2.0 * h.x), id + i);
  }
}

fn brambleCard(q: vec2f) {
  let stem = vec3f(0.11, 0.045, 0.035);
  let cane = Way(vec2f(0.5, MARGIN), vec2f(0.36, 0.56), vec2f(0.66, 0.76));
  let shoot = Way(vec2f(0.47, 0.22), vec2f(0.64, 0.3), vec2f(0.74, 0.34));
  twigs(q, shoot, 0.009, 0.005, stem, 0.012);
  thorns(q, shoot, 0.009);
  compound(q, at(shoot, 1.0), vec2f(0.76, 0.36), 0.24, 5u, 400u);
  compound(q, at(cane, 0.2), vec2f(0.28, 0.26), 0.25, 5u, 410u);
  compound(q, at(cane, 0.66), vec2f(0.27, 0.77), 0.2, 3u, 460u);
  compound(q, at(shoot, 0.5), vec2f(0.68, 0.2), 0.19, 3u, 470u);
  compound(q, at(cane, 0.45), vec2f(0.56, 0.66), 0.18, 3u, 480u);
  twigs(q, cane, 0.014, 0.006, stem, 0.014);
  thorns(q, cane, 0.014);
  compound(q, at(cane, 0.55), vec2f(0.25, 0.55), 0.25, 5u, 420u);
  compound(q, at(cane, 0.75), vec2f(0.71, 0.55), 0.24, 5u, 430u);
  compound(q, at(cane, 0.92), vec2f(0.42, 0.75), 0.23, 5u, 440u);
  compound(q, at(cane, 1.0), vec2f(0.74, 0.78), 0.18, 3u, 450u);
  // Two clusters of fruit, some still red.
  var spots = array<vec2f, 2>(vec2f(0.56, 0.51), vec2f(0.34, 0.405));
  for (var s = 0u; s < 2u; s++) {
    wood(q, at(cane, select(0.35, 0.58, s == 0u)), spots[s], 0.004, 0.003, stem);
    for (var k = 0u; k < 6u; k++) {
      let h = rnd(k + 8u * s, 7u);
      let o = spots[s] + (vec2f(h.x, h.y) - 0.5) * 0.085;
      if (distance(q, o) > 0.06) {
        continue;
      }
      let ripe = select(vec3f(0.012, 0.006, 0.014), vec3f(0.19, 0.015, 0.012), h.z < 0.3);
      push(DRUPES, vec4f(o, 0.0, 0.0), vec4f(ripe, 0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0));
    }
  }
}

/** A blackberry: a ring of drupelets and one in the middle. */
fn drawDrupes(c: ptr<function, Card>, q: vec2f, ripe: vec3f) {
  for (var j = 0u; j < 9u; j++) {
    let p = q - select(dirOf(f32(j) * 0.785) * 0.0145, vec2f(0.0), j == 8u);
    let d = length(p) - 0.0098;
    if (d < 0.03) {
      let z = sqrt(max(1.0 - dot(p, p) / 0.0001, 0.0));
      var col = ripe * (0.5 + 0.9 * z);
      col += 0.12 * (1.0 - smoothstep(0.0005, 0.0035, length(p - vec2f(-0.003, 0.0035))));
      lay(c, d, Ink(col, 8.0 + 4.0 * z + select(0.0, 3.0, j == 8u), 0.28, 0.6 + 0.4 * z));
    }
  }
}

/** A dead twig: forks of forks, buds, lichen and a few leaves that stayed. */
fn dryCard(q: vec2f) {
  let bark = vec3f(0.135, 0.11, 0.088);
  let main = Way(vec2f(0.5, MARGIN), vec2f(0.56, 0.45), vec2f(0.47, 0.94));
  for (var k = 0u; k < 9u; k++) {
    let h = rnd(k, 8u);
    let t = 0.1 + 0.092 * f32(k);
    let side = select(-1.0, 1.0, (k & 1u) == 0u);
    let o = at(main, t);
    let a = 1.5708 - side * (0.75 + 0.4 * h.x);
    let len = (0.43 - 0.22 * t) * (0.8 + 0.35 * h.y);
    let bow = o + dirOf(a) * len * 0.55;
    let end = clamp(bow + dirOf(a + side * (0.35 + 0.3 * h.z)) * len * 0.5, vec2f(0.07), vec2f(0.93));
    let w = Way(o, bow, end);
    if (distance(q, bow) > len * 0.75 + 0.1) {
      continue;
    }
    twigs(q, w, 0.0085 - 0.003 * t, 0.0028, bark * (0.85 + 0.35 * h.w), 0.016);
    for (var j = 0u; j < 6u; j++) {
      let g = rnd(k * 8u + j, 9u);
      let u = 0.2 + 0.14 * f32(j);
      let p = at(w, u);
      let tan = normalize(at(w, u + 0.05) - at(w, u - 0.05));
      let flip = select(-1.0, 1.0, (j & 1u) == 0u);
      let b = atan2(tan.y, tan.x) + flip * (0.65 + 0.6 * g.x);
      let l = len * (0.16 + 0.26 * g.y) * (1.0 - 0.5 * u);
      let m = p + dirOf(b) * l * 0.6;
      let e = m + dirOf(b - flip * (0.5 * g.z)) * l * 0.5;
      wood(q, p, m, 0.0042, 0.003, bark);
      wood(q, m, e, 0.003, 0.0016, bark * 0.9);
      wood(q, m, m + dirOf(b + flip * 0.9) * l * 0.35, 0.0024, 0.0014, bark);
      // Bud.
      wood(q, e, e + dirOf(b) * 0.012, 0.0045, 0.0012, vec3f(0.14, 0.065, 0.03));
    }
  }
  twigs(q, main, 0.0165, 0.0035, bark, 0.022);
  for (var k = 0u; k < 11u; k++) {
    let h = rnd(k, 10u);
    let o = at(main, 0.2 + 0.75 * h.x) + vec2f((h.y - 0.5) * 0.45, (h.z - 0.5) * 0.12);
    let col = mix(vec3f(0.15, 0.068, 0.022), vec3f(0.27, 0.17, 0.065), h.w);
    let leaf = Blade(o, -1.5708 + (h.z - 0.5) * 2.4, 0.1 + 0.05 * h.y, 0.024 + 0.016 * h.w, (h.x - 0.5) * 0.5, 0.2, 0.18, 6.0, 1.0);
    blade(q, leaf, Skin(col, col * 1.4, 0.6, 0.72, 5.0 + h.y), 500u + k);
  }
}

/** Upright woody stems thick with tiny leaves, small bells above. */
fn heatherCard(q: vec2f) {
  let bark = vec3f(0.11, 0.062, 0.04);
  for (var k = 0u; k < 15u; k++) {
    let h = rnd(k, 11u);
    // The outer stems first, the middle ones in front.
    let i = select(f32(k / 2u), 14.0 - f32(k / 2u), (k & 1u) == 1u);
    let x = (i - 7.0) / 7.0;
    let root = vec2f(0.5 + 0.05 * x, 0.07 + 0.05 * h.z);
    let tip = vec2f(0.5 + 0.4 * x + 0.12 * (h.x - 0.5), 0.94 - 0.28 * x * x - 0.3 * h.y);
    let w = Way(root, vec2f(0.5 + 0.34 * x + 0.14 * (h.w - 0.5), 0.34), tip);
    wood(q, vec2f(0.5, MARGIN), root, 0.012, 0.006, bark);
    twigs(q, w, 0.006, 0.0022, bark, 0.01);
    let tone = 0.8 + 0.45 * h.w;
    let dead = select(vec3f(1.0), vec3f(2.3, 1.25, 0.8), h.z < 0.14);
    var last = at(w, 0.22);
    for (var s = 1u; s <= 3u; s++) {
      let next = at(w, 0.22 + 0.26 * f32(s));
      let br = Brush(0.052, 0.75, 0.0105, 0.0047, vec3f(0.062, 0.092, 0.032) * tone * dead, 2.0 + h.x * 3.0);
      brush(q, last, next, br, 320u + k * 3u + s);
      last = next;
    }
    // Side shoots break up the spikes.
    for (var s = 0u; s < 3u; s++) {
      let g = rnd(k * 3u + s, 13u);
      let t = 0.28 + 0.2 * f32(s) + 0.1 * g.x;
      let o = at(w, t);
      let end = o + dirOf(1.5708 + select(-0.8, 0.8, (s & 1u) == 0u) + (g.y - 0.5) * 0.5) * (0.07 + 0.08 * g.z);
      var br = Brush(0.033, 0.7, 0.0095, 0.0038, vec3f(0.075, 0.108, 0.034) * tone * dead, 4.0 + 3.0 * g.w);
      brush(q, o, clamp(end, vec2f(0.09), vec2f(0.91)), br, 380u + k * 3u + s);
    }
    // Bells hanging along the upper part.
    for (var j = 0u; j < 16u; j++) {
      let g = rnd(k * 16u + j, 12u);
      let t = 0.62 + 0.024 * f32(j);
      let o = at(w, t) + vec2f((g.x - 0.5) * 0.055, (g.y - 0.5) * 0.02);
      if (distance(q, o) > 0.045 || h.z < 0.14) {
        continue;
      }
      push(BELL, vec4f(o, g.z, g.w), vec4f(g.y, 0.0, 0.0, 0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0));
    }
  }
}

fn drawBell(c: ptr<function, Card>, q: vec2f, turn: f32, size: f32, pink: f32) {
  let p = into(q, dirOf(-1.5708 + (turn - 0.5) * 1.6));
  let l = 0.0135 * (0.75 + 0.5 * size);
  let d = (length((p - vec2f(l * 0.5, 0.0)) / vec2f(l * 0.85, l * 0.55)) - 1.0) * l * 0.55;
  if (d < 0.03) {
    var col = mix(vec3f(0.17, 0.05, 0.11), vec3f(0.34, 0.17, 0.24), pink);
    col = mix(col, vec3f(0.2, 0.11, 0.06), select(0.0, 1.0, size < 0.2));
    col *= 0.6 + 0.6 * smoothstep(0.0, l * 1.3, p.x);
    let z = clamp(-d / (l * 0.5), 0.0, 1.0);
    lay(c, d, Ink(col, 8.0 + 3.0 * sqrt(z), 0.55, 0.75 + 0.25 * z));
  }
}

/** A point in the frame of a frond from `o` towards `dir`, whose tip turns up by `curl` over `len`. */
fn frond(q: vec2f, o: vec2f, dir: f32, curl: f32, len: f32) -> vec2f {
  var p = into(q - o, dirOf(dir));
  let up = clamp(p.x / len, 0.0, 1.0);
  p.y -= curl * up * up;
  return p;
}

/** Paints the listed shapes, in the order they were listed. */
fn drawShapes(c: ptr<function, Card>, q: vec2f) {
  var p = q;
  for (var i = 0u; i < shapeCount; i++) {
    let s = shapes[i];
    let a = s.v[0];
    let b = s.v[1];
    let k = s.v[2];
    let col = s.v[3];
    let vein = s.v[4];
    switch s.kind {
      case WOOD: { drawWood(c, p, a.xy, a.zw, b.x, b.y, k.xyz); }
      case BLADE: {
        let leaf = Blade(a.xy, a.z, a.w, b.x, b.y, b.z, b.w, k.x, k.y);
        drawBlade(c, p, leaf, Skin(col.xyz, vein.xyz, col.w, k.z, k.w), u32(vein.w));
      }
      case BRUSH: { drawBrush(c, p, a.xy, a.zw, Brush(b.x, b.y, b.z, b.w, k.xyz, k.w), u32(col.x)); }
      case HAW: { drawHaw(c, p - a.xy, a.z); }
      case DRUPES: { drawDrupes(c, p - a.xy, b.xyz); }
      case BELL: { drawBell(c, p - a.xy, a.z, a.w, b.x); }
      default: { p = select(q, frond(q, a.xy, a.z, a.w, b.x), b.x > 0.0); }
    }
  }
}

/** Mean colour of each cell, what shows where nothing is near. */
const GROUND_COL = array<vec3f, 8>(
  vec3f(0.08, 0.135, 0.024), vec3f(0.04, 0.078, 0.038), vec3f(0.065, 0.11, 0.027), vec3f(0.07, 0.115, 0.028),
  vec3f(0.07, 0.14, 0.028), vec3f(0.058, 0.098, 0.027), vec3f(0.13, 0.1, 0.07), vec3f(0.09, 0.08, 0.05),
);

fn atlas(layer: u32, uv: vec2f, px: f32) -> Surf {
  let q = fract(uv * 2.0);
  // Cell 0 top left in the finished texture: `uv.y` points up here.
  let cell = u32(uv.x >= 0.5) + 2u * u32(uv.y < 0.5) + 4u * layer;
  var mean = GROUND_COL;
  // `px` is in millimetres of a repeat of 1 m, a cell is half of it.
  var c = Card(Ink(mean[cell], 0.0, 0.55, 1.0), 1.0, 0.0, px / CELL_MM);
  shapeCount = 0u;
  // By layer first: it is a constant where atlas() is inlined, so each copy keeps only its own four cards.
  if (layer == 0u) {
    switch cell {
      case 0u: { beechCard(q); }
      case 1u: { pineCard(q); }
      case 2u: { orchardCard(q); }
      default: { bushCard(q); }
    }
  } else {
    switch cell {
      case 4u: { fernCard(q); }
      case 5u: { brambleCard(q); }
      case 6u: { dryCard(q); }
      default: { heatherCard(q); }
    }
  }
  drawShapes(&c, q);
  let border = MARGIN - min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y));
  let d = max(c.d, border + 6.0 * c.t);
  let alpha = clamp(0.5 - d / (12.0 * c.t), 0.0, 1.0);
  // No cliff where nothing is: it would roughen the small mips.
  let relief = c.ink.relief * (1.0 - smoothstep(0.014, 0.034, d));
  return Surf(c.ink.col, alpha, relief, c.ink.rough, c.ink.occ);
}

/** Smooth silver-grey skin: wrinkles around the trunk, lenticels, scars, lichen and algae. */
fn beechBark(uv: vec2f, px: f32) -> Surf {
  let warp = vec2f(fbm(uv, vec2i(5, 5), 4u, 600u), fbm(uv, vec2i(5, 5), 4u, 604u));
  let w = uv + 0.035 * warp;
  let blot = fbm(w, vec2i(3, 2), 5u, 608u);
  let mid = fbm(w, vec2i(14, 10), 4u, 613u);
  let grain = noise(uv, vec2i(240, 240), 618u);
  let fine = noise(uv, vec2i(520, 520), 619u);
  var col = mix(vec3f(0.135, 0.128, 0.108), vec3f(0.27, 0.262, 0.232), smoothstep(-0.45, 0.45, blot + 0.4 * mid));
  col *= 1.0 + 0.22 * mid + 0.13 * grain + 0.09 * fine;
  var relief = mid * 1.6 + grain * 0.3 + fine * 0.1;
  var rough = 0.72 + 0.1 * mid;
  var occ = 1.0;

  // Horizontal wrinkles, short and broken, crowded in bands.
  let wr = uv + vec2f(0.012 * warp.x, 0.012 * warp.y + 0.006 * noise(uv, vec2i(18, 24), 620u));
  let l1 = noise(wr, vec2i(9, 75), 621u) + 0.5 * noise(wr, vec2i(20, 160), 622u);
  let band = smoothstep(-0.15, 0.35, noise(w, vec2i(3, 7), 623u));
  let crease = (1.0 - smoothstep(0.02, 0.16, abs(l1))) * band * smoothstep(-0.3, 0.2, noise(uv, vec2i(14, 30), 624u));
  col *= 1.0 - 0.38 * crease;
  relief += -1.5 * crease + l1 * band * 0.8;

  // Lenticels: little corky dashes in rows.
  let len = worley(wr, vec2i(34, 80), 625u);
  if (len.rand.z < 0.3) {
    let e = length(len.d * vec2f(0.75 + len.rand.w, 2.6));
    let dot_ = 1.0 - smoothstep(0.3, 0.55, e);
    col = mix(col, vec3f(0.27, 0.215, 0.15) * (0.7 + 0.6 * len.rand.x), 0.6 * dot_);
    relief += 0.7 * dot_;
  }

  // Where a twig once sat: an eye with a chevron above, the beech's mark.
  let s = worley(uv, vec2i(3, 3), 626u);
  if (s.rand.z < 0.65) {
    let p = s.d / 3.0 * 1000.0; // mm
    let size = 0.6 + 0.8 * s.rand.w;
    let eye = length(p / vec2f(17.0, 10.0)) / size + 0.25 * mid + 0.1 * grain;
    let k = 1.0 - smoothstep(0.8, 1.1, eye);
    let rim = 1.0 - smoothstep(0.0, 0.5, abs(eye - 1.35));
    col = mix(col, vec3f(0.055, 0.045, 0.035) * (1.0 + grain), 0.85 * k);
    col *= 1.0 - 0.2 * rim;
    relief += -2.5 * k + 1.8 * rim;
    let ax = abs(p.x);
    let brow = abs(p.y - 26.0 * size + ax * 0.55 + 6.0 * warp.y + 2.0 * grain);
    let chevron = (1.0 - smoothstep(1.0, 4.5 * size, brow + ax * 0.035)) * (1.0 - smoothstep(30.0, 75.0, ax / size));
    col = mix(col, vec3f(0.07, 0.06, 0.047), 0.75 * chevron);
    relief += 1.2 * chevron * sin((p.y + ax * 0.55) * 1.2);
  }

  // Algae run down in green veils.
  let algae = smoothstep(0.02, 0.45, fbm(w, vec2i(3, 2), 5u, 630u) + 0.35 * noise(w, vec2i(26, 6), 631u))
    * (0.6 + 0.4 * smoothstep(-0.3, 0.3, grain + mid));
  col = mix(col, vec3f(0.082, 0.108, 0.036) * (1.0 + 0.5 * grain + 0.4 * fine), 0.7 * algae);

  // Lichen: ragged pale crusts with fruiting specks, and small dark ones.
  let ragged = fbm(w, vec2i(9, 9), 5u, 636u) + 0.25 * noise(uv, vec2i(90, 90), 641u);
  let patch_ = smoothstep(0.17, 0.23, ragged + 0.5 * noise(uv, vec2i(3, 3), 642u) - 0.05);
  let edge = patch_ * (1.0 - smoothstep(0.23, 0.33, ragged + 0.5 * noise(uv, vec2i(3, 3), 642u) - 0.05));
  let crust = worley(w, vec2i(130, 130), 643u);
  let lichen = vec3f(0.34, 0.37, 0.28) * (0.8 + 0.35 * crust.rand.x + 0.2 * fine) + 0.07 * edge;
  col = mix(col, lichen, 0.9 * patch_);
  relief += patch_ * (0.6 + 0.6 * crust.f1) + 0.3 * edge;
  rough = mix(rough, 0.92, patch_);
  let speck = worley(w, vec2i(60, 60), 644u);
  if (speck.rand.z < 0.25 * smoothstep(-0.1, 0.3, noise(uv, vec2i(7, 7), 645u))) {
    let k = 1.0 - smoothstep(0.15, 0.3, speck.f1 + 0.2 * grain);
    col = mix(col, select(vec3f(0.06, 0.054, 0.043), vec3f(0.38, 0.4, 0.31), speck.rand.w > 0.55), k * (0.5 + 0.5 * speck.rand.x));
    relief += 0.4 * k;
  }
  return Surf(col, 0.5 + 0.3 * blot, relief, rough, occ);
}

struct Plates {
  edge: f32, // mm to the nearest furrow
  rand: vec4f,
}

/** Upright plates: distance to the border between the two nearest points, in mm. */
fn plates(uv: vec2f, per: vec2i, seed: u32) -> Plates {
  let p = uv * vec2f(per);
  let i = vec2i(floor(p));
  let size = 1000.0 / vec2f(per);
  var best = 1e9;
  var at0 = vec2f(0.0);
  var id = vec2i(0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let n = i + vec2i(x, y);
      let d = (vec2f(n) + rand4(wrap(n, per), seed).xy - p) * size;
      // Stretched up the trunk.
      let l = dot(d * vec2f(1.0, 0.45), d * vec2f(1.0, 0.45));
      if (l < best) {
        best = l;
        at0 = d;
        id = n;
      }
    }
  }
  var edge = 1e9;
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let n = i + vec2i(x, y);
      if (all(n == id)) {
        continue;
      }
      let d = (vec2f(n) + rand4(wrap(n, per), seed).xy - p) * size;
      let a = at0 * vec2f(1.0, 0.45);
      let b = d * vec2f(1.0, 0.45);
      let ab = (b - a) * vec2f(1.0, 0.45); // the border's normal, back in mm
      edge = min(edge, 0.5 * (dot(b, b) - dot(a, a)) / max(length(ab), 1e-3));
    }
  }
  return Plates(edge, rand4(wrap(id, per), seed + 1u));
}

/** Old pine: flaky grey plates with red-brown furrows between. */
fn pineBark(uv: vec2f, px: f32) -> Surf {
  let warp = vec2f(fbm(uv, vec2i(7, 5), 4u, 700u), fbm(uv, vec2i(7, 5), 4u, 704u));
  let jag = vec2f(noise(uv, vec2i(48, 30), 708u), noise(uv, vec2i(48, 30), 709u));
  let w = uv + 0.035 * warp + 0.005 * jag;
  let pl = plates(w, vec2i(8, 4), 710u);
  let mid = fbm(uv, vec2i(12, 9), 4u, 712u);
  let grain = noise(uv, vec2i(260, 180), 716u);
  let fine = noise(uv, vec2i(520, 520), 717u);
  let fibre = noise(w, vec2i(140, 16), 718u) + 0.5 * noise(w, vec2i(300, 40), 719u);

  let edge = pl.edge - 5.0 + 4.0 * noise(uv, vec2i(30, 24), 720u) + 6.0 * noise(uv, vec2i(9, 6), 721u) + 2.0 * grain;
  // Furrows with sloping walls, plates with flat tops.
  let rise = smoothstep(-2.0, 14.0, edge);
  // The plates are stacks of thin scales, each ending in its own ragged step.
  let sw = w + 0.012 * vec2f(mid, fbm(uv, vec2i(16, 12), 4u, 721u));
  let stack = fbm(sw, vec2i(11, 17), 4u, 725u) * 3.6 + fbm(sw, vec2i(5, 7), 3u, 730u) * 2.4;
  let tier = floor(stack + 0.5);
  let f = stack + 0.5 - tier;
  let step_ = tier + smoothstep(0.0, 0.14, f);
  let lip = (1.0 - smoothstep(0.0, 0.16, abs(f - 0.14))) * rise;
  let under = (1.0 - smoothstep(0.0, 0.2, 1.0 - f)) * rise; // shadow below the next scale
  let scale_ = rand4(vec2i(i32(tier), 3), 733u);

  var relief = 11.0 * rise + rise * (step_ * 1.5 + pl.rand.x * 3.0) + mid * 1.5 + grain * 0.5 + fibre * 0.6 * (1.0 - 0.5 * rise) + fine * 0.2;
  // Weathered tops are grey, freshly shed scales warm brown.
  let weather = smoothstep(-0.25, 0.4, fbm(sw, vec2i(6, 6), 4u, 734u) + 0.22 * step_ - 0.05);
  var top = mix(vec3f(0.19, 0.105, 0.062), vec3f(0.175, 0.152, 0.132), weather);
  top *= 0.78 + 0.45 * scale_.x + 0.25 * (pl.rand.y - 0.5);
  top = mix(top, vec3f(0.27, 0.25, 0.22), 0.55 * smoothstep(0.1, 0.4, fbm(uv, vec2i(9, 7), 5u, 738u)) * weather);
  top *= 1.0 + 0.35 * grain + 0.22 * fine + 0.25 * fibre + 0.25 * mid;
  top += 0.05 * lip;
  top *= 1.0 - 0.42 * under;

  // Red-brown inner bark, nearly black at the bottom of the cracks.
  var furrow = mix(vec3f(0.095, 0.04, 0.019), vec3f(0.19, 0.083, 0.035), smoothstep(-0.3, 0.5, fibre + mid));
  furrow *= 1.0 + 0.3 * grain;
  furrow = mix(furrow, vec3f(0.035, 0.018, 0.011), (1.0 - smoothstep(-5.0, 2.0, edge)) * smoothstep(-0.4, 0.3, mid + fibre));

  let t = smoothstep(2.0, 12.0, edge + 3.0 * fibre);
  var col = mix(furrow, top, t);

  // Cross cracks through the plates.
  let cr = worley(w + 0.006 * jag, vec2i(7, 13), 742u);
  let cross_ = (1.0 - smoothstep(0.015, 0.09, cr.f2 - cr.f1)) * rise * smoothstep(-0.1, 0.3, noise(uv, vec2i(11, 8), 743u));
  relief -= 3.0 * cross_;
  col = mix(col, vec3f(0.07, 0.032, 0.018), 0.7 * cross_);

  // Old lichen on the weather side.
  let li = smoothstep(0.22, 0.34, fbm(w, vec2i(6, 5), 5u, 744u)) * t * smoothstep(-0.2, 0.4, grain + 0.5 * fine);
  col = mix(col, vec3f(0.24, 0.27, 0.2), 0.75 * li);

  let occ = clamp(0.5 + 0.5 * rise - 0.2 * under - 0.2 * cross_, 0.0, 1.0);
  return Surf(col, 0.3 + 0.5 * rise, relief, 0.86 - 0.08 * t * scale_.y, occ);
}

fn paint_twigs(uv: vec2f, px: f32) -> Surf {
  return atlas(0u, uv, px);
}
fn paint_brush(uv: vec2f, px: f32) -> Surf {
  return atlas(1u, uv, px);
}
fn paint_beechbark(uv: vec2f, px: f32) -> Surf {
  return beechBark(uv, px);
}
fn paint_pinebark(uv: vec2f, px: f32) -> Surf {
  return pineBark(uv, px);
}
// Trees from afar: the engine draws them in (addImpostor).
fn paint_far0(uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(0.0), 0.0, 0.0, 1.0, 1.0);
}
fn paint_far1(uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(0.0), 0.0, 0.0, 1.0, 1.0);
}
fn paint_far2(uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(0.0), 0.0, 0.0, 1.0, 1.0);
}
fn paint_far3(uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(0.0), 0.0, 0.0, 1.0, 1.0);
}
fn paint_far4(uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(0.0), 0.0, 0.0, 1.0, 1.0);
}
