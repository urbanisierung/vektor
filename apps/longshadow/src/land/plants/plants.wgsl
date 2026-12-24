// The plants' layers: 0 leaf atlas A, 1 leaf atlas B, 2 beech bark, 3 pine bark.
// Colours are real albedo, linear: materials use base colour 1.
//
// A leaf card is 2 x 2 cells, each with one branchlet that enters at the middle of its lower edge. Inside a
// cell q runs 0..1, y up. Alpha (height) is a distance to the outline, 0.5 on it and saturating 6 texels
// away, so that `cutout: 0.5` cuts clean and mips hold. Colour is leaf colour everywhere, also outside.

const plant_CELL_MM = 500.0; // one cell of a leaf layer, for relief
const plant_MARGIN = 0.04; // of a cell, kept empty
const plant_BINS = 32; // per side of a cell, as in cards.ts
const plant_LEAF = 0;
const plant_ROD = 1;

/** The shapes of all cells: see cardData in cards.ts. */
@group(0) @binding(7) var<storage, read> plant_data: array<vec4f>;

struct PlantInk {
  col: vec3f,
  relief: f32,
  rough: f32,
  occ: f32,
}

/** The card as painted so far. */
struct PlantCard {
  ink: PlantInk,
  d: f32,   // to the nearest outline, cell units, negative inside
  cov: f32, // how much of this texel something covers
  t: f32,   // one texel, cell units
}

/** Lays one shape over what is there; `d` is its signed distance. What lies below gets its shadow. */
fn plant_lay(c: ptr<function, PlantCard>, d: f32, ink: PlantInk) {
  if ((*c).cov > 0.0 && d > 0.0 && d < 0.022) {
    let s = 1.0 - d / 0.022;
    (*c).ink.col *= 1.0 - 0.3 * s * s;
    (*c).ink.occ *= 1.0 - 0.3 * s * s;
  }
  let k = cover(d, (*c).t);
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

/** One shape: its ends, then half width, bend or far half width, kind, roundness or roughness, colour and height. */
struct PlantPrim {
  ends: vec4f,
  shape: vec4f,
  col: vec4f,
}

/** A leaf blade from stalk to tip, with midrib, side veins, teeth and curl. `n` is noise at this texel. */
fn plant_leaf(c: ptr<function, PlantCard>, q: vec2f, s: PlantPrim, n: vec2f) {
  let e = s.ends.zw - s.ends.xy;
  let len = length(e);
  let dir = e / len;
  let o = q - s.ends.xy;
  let x0 = dot(o, dir);
  let u = x0 / len;
  let uc = clamp(u, 0.0, 1.0);
  let y = dir.x * o.y - dir.y * o.x;
  // Most shapes in a bin are not near this texel: leave before the powers.
  if (abs(y) > s.shape.x * 1.1 + abs(s.shape.y) * len + 0.028 || x0 < -0.04 || x0 > len + 0.028) {
    return;
  }
  let r = y - s.shape.y * len * uc * uc;
  let across = abs(r);
  let side = select(-1.0, 1.0, r > 0.0);
  // The same outline as halfWidth in cards.ts: blunt at the stalk, drawn out to the tip.
  let pointed = pow(uc, 0.62) * pow(1.0 - uc, 0.95) * 2.75;
  let circle = sqrt(max(1.0 - (uc * 2.0 - 1.0) * (uc * 2.0 - 1.0), 0.0)) * (1.0 - 0.45 * smoothstep(0.82, 1.0, uc));
  var hw = s.shape.x * mix(pointed, circle, s.shape.w);
  // Vein coordinate: veins leave the midrib slanting towards the tip. A tooth ends each.
  let gap = len * 0.2;
  let along_ = uc * len - across * 0.8;
  let phase = along_ / gap + select(0.0, 0.35, side > 0.0);
  hw *= 1.0 + 0.16 * (fract(phase + 0.5) - 0.55) * step(0.1, uc) * step(uc, 0.9);
  var d = max(across - hw, max(-x0, x0 - len));
  // Stalk.
  d = min(d, length(vec2f(max(abs(x0 + 0.006) - 0.01, 0.0), y)) - 0.0022);
  if (d > 0.026) {
    return;
  }
  let x = clamp(across / max(hw, 1e-4), 0.0, 1.0);
  let t = (*c).t;
  let midrib = 1.0 - smoothstep(0.2 * t, 1.1 * t, across);
  let veined = step(0.08, uc) * (1.0 - smoothstep(0.55, 0.95, x));
  let vein = (1.0 - smoothstep(0.1 * t, 1.2 * t, abs(fract(phase) - 0.5) * gap * 0.75)) * veined;
  let fold = s.shape.y * 9.0;
  var col = s.col.rgb * (1.0 + 0.28 * n.x + 0.14 * n.y);
  // One half catches the light differently; the blade darkens to its stalk and edge.
  col *= 1.0 + 0.16 * side * select(-1.0, 1.0, fold > 0.0);
  col *= (0.78 + 0.3 * smoothstep(0.0, 0.7, uc)) * (1.0 - 0.16 * smoothstep(0.7, 1.0, x));
  col = mix(col, col * 1.9 + vec3f(0.012, 0.016, 0.0), clamp(0.75 * midrib + 0.4 * vein, 0.0, 1.0));
  // Brown at the tip of some.
  let brown = smoothstep(0.62, 1.0, 0.5 * x + 0.5 * uc * uc + n.x) * step(0.82, fract(s.col.w * 7.31));
  col = mix(col, vec3f(0.17, 0.09, 0.022), 0.8 * brown);
  let relief = s.col.w + 1.4 * (1.0 - x) + fold * x * x * 1.5 + 1.2 * side * x - 0.5 * midrib
    + 0.6 * vein + (uc - 0.5) * fold * 3.0;
  plant_lay(c, d, PlantInk(col, relief, 0.82 + 0.08 * n.x, 1.0 - 0.16 * midrib - 0.2 * (1.0 - smoothstep(0.0, 0.3, uc))));
}

/** A round, tapering piece of wood or a needle, or a berry. */
fn plant_round(c: ptr<function, PlantCard>, q: vec2f, s: PlantPrim, n: vec2f, berry: bool) {
  let e = s.ends.zw - s.ends.xy;
  let h = clamp(dot(q - s.ends.xy, e) / max(dot(e, e), 1e-8), 0.0, 1.0);
  let p = q - s.ends.xy - e * h;
  let w = mix(s.shape.x, s.shape.y, h);
  let l = length(p);
  let d = l - w;
  if (d > 0.026) {
    return;
  }
  let x = clamp(l / w, 0.0, 1.0);
  let z = sqrt(1.0 - x * x);
  var col = s.col.rgb * (1.0 + 0.3 * n.x + 0.3 * n.y) * (0.55 + 0.55 * z);
  var relief = s.col.w + z * w * plant_CELL_MM * 0.7;
  if (berry) {
    col += 0.07 * (1.0 - smoothstep(0.1, 0.55, length(p / w - vec2f(-0.35, 0.4))));
  } else if (s.shape.w != 0.78) {
    // A needle or a tiny leaf: dark at its foot, yellower to the tip.
    col *= mix(vec3f(0.7), vec3f(1.45, 1.3, 0.85), smoothstep(0.1, 1.0, h));
  } else {
    // Bark, with pale crusts.
    col = mix(col, vec3f(0.2, 0.21, 0.16), 0.55 * smoothstep(0.1, 0.45, n.x));
  }
  plant_lay(c, d, PlantInk(col, relief, s.shape.w, 0.7 + 0.3 * z));
}

/** Mean colour of each cell, what shows where nothing is near. */
const plant_GROUND_COL = array<vec3f, 8>(
  vec3f(0.095, 0.165, 0.03), vec3f(0.067, 0.108, 0.036), vec3f(0.095, 0.165, 0.03), vec3f(0.067, 0.108, 0.036),
  vec3f(0.066, 0.135, 0.028), vec3f(0.058, 0.105, 0.027), vec3f(0.14, 0.1, 0.06), vec3f(0.062, 0.115, 0.028),
);

fn plant_atlas(layer: u32, uv: vec2f, px: f32) -> Surf {
  let q = fract(uv * 2.0);
  // Cell 0 top left in the finished texture: `uv.y` points up here.
  let cell = u32(uv.x >= 0.5) + 2u * u32(uv.y < 0.5) + 4u * layer;
  var mean = plant_GROUND_COL;
  // `px` is in millimetres of a repeat of 1 m, a cell is half of it.
  var c = PlantCard(PlantInk(mean[cell], 0.0, 0.55, 1.0), 1.0, 0.0, px / plant_CELL_MM);
  let n = vec2f(noise(uv, vec2i(40, 40), 40u), noise(uv, vec2i(170, 170), 41u));
  let bin = vec2i(q * f32(plant_BINS));
  let list = plant_data[i32(cell) * plant_BINS * plant_BINS + bin.y * plant_BINS + bin.x];
  let end = u32(list.x + list.y);
  for (var i = u32(list.x); i < end; i++) {
    let at = u32(plant_data[i >> 2u][i & 3u]);
    let s = PlantPrim(plant_data[at], plant_data[at + 1u], plant_data[at + 2u]);
    let kind = i32(s.shape.z);
    if (kind == plant_LEAF) {
      plant_leaf(&c, q, s, n);
    } else {
      plant_round(&c, q, s, n, kind != plant_ROD);
    }
  }
  let border = plant_MARGIN - min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y));
  let d = max(c.d, border + 6.0 * c.t);
  // Steeper for the leaves of trees, or the small mips would close the gaps between them.
  let soft = select(12.0, 5.0, cell == 0u || cell == 2u);
  let alpha = clamp(0.5 - d / (soft * c.t), 0.0, 1.0);
  // No cliff where nothing is: it would roughen the small mips.
  let relief = c.ink.relief * (1.0 - smoothstep(0.012, 0.024, d));
  return Surf(c.ink.col, alpha, relief, c.ink.rough, c.ink.occ);
}

/** Smooth silver-grey skin: wrinkles around the trunk, lenticels, scars, lichen and algae. */
fn plant_beechBark(uv: vec2f, px: f32) -> Surf {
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

struct PlantPlates {
  edge: f32, // mm to the nearest furrow
  rand: vec4f,
}

/** Upright plates: distance to the border between the two nearest points, in mm. */
fn plant_plates(uv: vec2f, per: vec2i, seed: u32) -> PlantPlates {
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
  return PlantPlates(edge, rand4(wrap(id, per), seed + 1u));
}

/** Old pine: flaky grey plates with red-brown furrows between. */
fn plant_pineBark(uv: vec2f, px: f32) -> Surf {
  let warp = vec2f(fbm(uv, vec2i(7, 5), 4u, 700u), fbm(uv, vec2i(7, 5), 4u, 704u));
  let jag = vec2f(noise(uv, vec2i(48, 30), 708u), noise(uv, vec2i(48, 30), 709u));
  let w = uv + 0.035 * warp + 0.005 * jag;
  let pl = plant_plates(w, vec2i(8, 4), 710u);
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
  return plant_atlas(0u, uv, px);
}
fn paint_brush(uv: vec2f, px: f32) -> Surf {
  return plant_atlas(1u, uv, px);
}
fn paint_beechbark(uv: vec2f, px: f32) -> Surf {
  return plant_beechBark(uv, px);
}
fn paint_pinebark(uv: vec2f, px: f32) -> Surf {
  return plant_pineBark(uv, px);
}
