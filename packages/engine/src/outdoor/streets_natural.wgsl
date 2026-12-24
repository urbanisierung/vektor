// The land itself, where a world is no New York (`Terrain.streets.natural`): meadows, fields, woods, rock and shores by cover,
// slope and height, with water that gets deep slowly. After streets_paint.wgsl; takes the place of `fs_page`.
@group(0) @binding(3) var bed_map: texture_2d<f32>; // metres over the water, below 0 under it

// Height and its slopes along x and z, along curves through all samples.
fn bed_at(p: vec2f) -> vec3f {
  let side = i32(textureDimensions(bed_map).x);
  let step = 2.0 * HALF / f32(side - 1);
  let q = (p + HALF) / step;
  let i = vec2i(floor(q));
  let f = fract(q);
  let a = 0.5 * f * (f * (2.0 - f) - 1.0);
  let b = 0.5 * (f * f * (3.0 * f - 5.0) + 2.0);
  let c = 0.5 * f * (f * (4.0 - 3.0 * f) + 1.0);
  let d = 0.5 * f * f * (f - 1.0);
  let da = 0.5 * (f * (4.0 - 3.0 * f) - 1.0);
  let db = 0.5 * f * (9.0 * f - 10.0);
  let dc = 0.5 * (f * (8.0 - 9.0 * f) + 1.0);
  let dd = 0.5 * f * (3.0 * f - 2.0);
  let wx = vec4f(a.x, b.x, c.x, d.x);
  let wy = vec4f(a.y, b.y, c.y, d.y);
  let sx = vec4f(da.x, db.x, dc.x, dd.x);
  let sy = vec4f(da.y, db.y, dc.y, dd.y);
  var out = vec3f(0.0);
  for (var y = 0; y < 4; y++) {
    var row = vec4f(0.0);
    for (var x = 0; x < 4; x++) {
      row[x] = textureLoad(bed_map, clamp(i + vec2i(x, y) - 1, vec2i(0), vec2i(side - 1)), 0).r;
    }
    let along = dot(row, wx);
    out += vec3f(along * wy[y], dot(row, sx) * wy[y] / step, along * sy[y] / step);
  }
  return out;
}

// All noise of the land is made in one loop, before anything is painted, and then only read. A shader that calls for noise
// wherever it needs some is compiled for a minute, since compilers copy the whole of it to every call.
// Size in metres (below 0: one octave, not three) and what sets it apart from others of that size.
const WAVES = array<vec2f, 21>(vec2f(1.1, 0.0), vec2f(2.6, 0.0), vec2f(4.5, 0.0), vec2f(9.0, 0.0), vec2f(17.0, 0.0), vec2f(47.0, 0.0),
  vec2f(3.0, 80.0), vec2f(13.0, 60.0), vec2f(13.0, 0.0), vec2f(13.0, 57.0), vec2f(-1.7, 0.0), vec2f(-1.7, 23.0), vec2f(-27.0, 70.0),
  vec2f(-6.0, 200.0), vec2f(-58.0, 0.0), vec2f(-173.0, 8.0), vec2f(-460.0, 3.0), vec2f(-137.0, 77.0), vec2f(-310.0, 0.0),
  vec2f(-310.0, 500.0), vec2f(-240.0, 900.0));
const DUST = 0;
const TUFT = 1;
const CLOD = 2;
const PATCH = 3;
const SCAR = 4;
const WIDE = 5;
const TUFT_2 = 6;
const PATCH_2 = 7;
const OFF_X = 8;
const OFF_Y = 9;
const FRAY_X = 10;
const FRAY_Y = 11;
const BUSH = 12;
const SPOTS = 13;
const MID = 14;
const BROAD = 15;
const VAST = 16;
const BLOOM = 17;
const BEND_X = 18;
const BEND_Y = 19;
const TRAIL = 20;
var<private> wave: array<f32, 21>;
fn make_waves(p: vec2f) {
  var waves = WAVES;
  var parts = vec3f(1.0, 0.41, 0.17);
  var three = vec3f(0.5, 0.3, 0.2);
  for (var k = 0; k < 63; k++) {
    let w = waves[k / 3];
    let o = k % 3;
    if w.x > 0.0 {
      wave[k / 3] += three[o] * grain(p + w.y, w.x * parts[o]);
    } else if o == 0 {
      wave[k / 3] = grain(p + w.y, -w.x);
    }
  }
}

struct Site {
  p: vec2f,
  height: f32,
  slope: f32,
  damp: f32, // 0..1: low and near the water
  kept: f32, // 0..1: flat enough to be divided and mown
}

// How people have divided the land: quarters of some 600 m that lie each their own way, cut into strips, those into pieces.
struct Parcel {
  own: vec2i, // the quarter
  lane: vec2i, // the strip
  along: f32, // metres along the strips and across them
  across: f32,
  crop: f32, // two chances of the piece
  tone: f32,
  edge: f32, // metres to the nearest edge of the piece, and of the quarter
  border: f32,
}
var<private> parcel: Parcel;
fn parcel_at(place: vec2f) -> Parcel {
  let p = place + 30.0 * (vec2f(wave[BEND_X], wave[BEND_Y]) - 0.5);
  let size = 620.0;
  let i = vec2i(floor(p / size));
  var near = 1e9;
  var next = 1e9;
  var own = vec2i(0);
  for (var k = 0; k < 9; k++) {
    let c = i + vec2i(k % 3, k / 3) - 1;
    let at = (vec2f(c) + 0.15 + 0.7 * vec2f(hash2(c), hash2(c + 91))) * size;
    let d = distance(p, at);
    if d < near {
      next = near;
      near = d;
      own = c;
    } else {
      next = min(next, d);
    }
  }
  let turn = 3.14159 * hash2(own + 17);
  let axis = vec2f(cos(turn), sin(turn));
  let q = vec2f(dot(p, axis), dot(p, vec2f(-axis.y, axis.x)));
  let wide = mix(58.0, 150.0, hash2(own + 33));
  let strip = floor(q.y / wide);
  let lane = vec2i(i32(strip), own.x * 31 + own.y);
  let long = mix(170.0, 420.0, hash2(lane));
  let along = q.x / long + hash2(lane + 7);
  let piece = vec2i(i32(floor(along)), lane.x * 57 + lane.y);
  let e = min((0.5 - abs(fract(q.y / wide) - 0.5)) * wide, (0.5 - abs(fract(along) - 0.5)) * long);
  return Parcel(own, lane, q.x, q.y, hash2(piece), hash2(piece + 5), e, 0.5 * (next - near));
}

// Hedges, ditches and tracks between the pieces; `kept`: how much of it there is.
fn bounded(ground: vec3f, kept: f32) -> vec3f {
  let verge = 1.0 - smoothstep(1.0, 1.8 + 0.7 * spot.texel, parcel.edge - 1.5 * wave[SPOTS]);
  var c = mix(ground, vec3f(0.092, 0.088, 0.045) * (0.6 + 0.7 * wave[CLOD]), verge * 0.8 * kept);
  // Hedges have gaps, and their shade lies beside them.
  let grown = step(0.28, hash2(parcel.lane + 3)) * smoothstep(0.3, 0.38, wave[BUSH]) * kept;
  let bush = 2.0 + 2.6 * smoothstep(0.5, 0.7, wave[PATCH]);
  let hedge = grown * (1.0 - smoothstep(bush, bush + 0.6 + 0.6 * spot.texel, parcel.edge + 5.0 * (wave[TUFT_2] - 0.5)));
  c *= 1.0 - 0.45 * grown * (1.0 - smoothstep(bush, bush + 3.5, parcel.edge));
  c = mix(c, vec3f(0.03, 0.041, 0.018) * (0.2 + 1.6 * wave[TUFT]), hedge * 0.92);
  // Two ruts and grass between them.
  let track = 1.0 - smoothstep(1.7, 2.3 + 0.6 * spot.texel, parcel.border);
  let ruts = mix(1.0, smoothstep(0.35, 0.8, parcel.border), 1.0 - smoothstep(0.3, 1.2, spot.texel));
  return mix(c, vec3f(0.225, 0.185, 0.13) * (0.7 + 0.5 * wave[TUFT]), track * ruts * 0.85 * kept);
}

fn soil() -> vec3f {
  return vec3f(0.155, 0.122, 0.085) * (0.6 + 0.8 * wave[CLOD]);
}

// Grass has no one colour: grazed, mown, left alone, dry on what is high and lush where it is wet.
fn grass(s: Site) -> vec3f {
  let small = wave[PATCH];
  let crop = mix(0.5, parcel.crop, s.kept);
  let dry = smoothstep(0.32, 0.72, 0.3 * wave[VAST] + 0.2 * wave[BROAD] + 0.3 * wave[MID] + 0.2 * small - 0.3 * s.damp + 0.3 * s.slope
    + 0.3 * (parcel.tone - 0.5) * s.kept);
  var c = mix(vec3f(0.056, 0.086, 0.028), vec3f(0.165, 0.147, 0.076), dry);
  var rough = 0.0;
  if crop < 0.3 { // hay: pale where it was cut, in swathes to and fro
    let swath = mix(0.5, smoothstep(-0.25, 0.25, sin(parcel.across * 0.7)), 1.0 - smoothstep(1.5, 5.0, spot.texel));
    c = mix(c, vec3f(0.15, 0.148, 0.075), 0.62) * (0.9 + 0.2 * swath);
  } else if crop > 0.68 { // left alone: tussocks, thistles, young bushes
    rough = 1.0;
    c = mix(c, vec3f(0.13, 0.113, 0.062), 0.55) * (0.7 + 0.6 * wave[TUFT_2]);
    c = mix(c, vec3f(0.036, 0.046, 0.02), 0.7 * smoothstep(0.64, 0.84, 0.6 * wave[SPOTS] + 0.4 * wave[TUFT]) * smoothstep(0.4, 0.6, wave[MID]));
  } else { // grazed: short, darker where cattle leaves it
    c *= 1.06 - 0.3 * smoothstep(0.6, 0.72, wave[TUFT_2]);
  }
  // No two pieces were sown, dunged or grazed alike.
  c *= mix(vec3f(1.0), mix(vec3f(0.62, 0.78, 0.6), vec3f(1.28, 1.2, 1.3), parcel.tone), 0.85 * s.kept);
  // Flowers, seen as a breath of colour.
  c = mix(c, vec3f(0.19, 0.17, 0.08), 0.25 * smoothstep(0.6, 0.85, wave[BLOOM]) * smoothstep(0.4, 0.75, wave[CLOD]));
  // Worn through to the soil: at gates, on tops, where animals lie, and along their trails.
  let worn = 0.6 * smoothstep(0.66, 0.78, 0.7 * wave[SCAR] + 0.3 * wave[MID] + 0.1 * s.slope) * (1.0 - 0.5 * rough);
  let trail = 1.0 - smoothstep(0.35, 0.8 + 0.6 * spot.texel, abs(wave[TRAIL] - 0.5 + 0.05 * (wave[MID] - 0.5)) * 126.0);
  c = mix(c, soil(), max(worn, 0.6 * trail * (1.0 - smoothstep(1.0, 2.5, spot.texel))));
  return c * (0.12 + 0.45 * small + 0.8 * wave[DUST] + 0.5 * wave[TUFT]);
}

// Meadows and, where farmers were before the town or the map says so, fields.
fn country(s: Site, farm: bool) -> vec3f {
  var crop = parcel.crop;
  if !farm {
    crop = select(0.0, 0.36 + 0.6 * fract(crop * 7.7),
      s.kept > 0.5 && hash2(parcel.own + 71) > 0.5 && crop > 0.42 && crop < 0.68);
  }
  var c: vec3f;
  if crop < 0.36 {
    c = grass(s);
  } else {
    let tone = parcel.tone;
    let y = parcel.across;
    let row = lines(y, 1.6, 0.7);
    // Soil is never the same over a whole field: thin on a rise, wet in a hollow.
    let uneven = 0.62 + 0.25 * wave[CLOD] + 0.3 * wave[WIDE] + 0.22 * wave[BROAD];
    if crop < 0.55 { // young corn, soil between its rows
      c = mix(mix(vec3f(0.066, 0.09, 0.034), vec3f(0.094, 0.112, 0.045), tone), vec3f(0.13, 0.1, 0.068), 0.22 + 0.3 * (1.0 - row));
    } else if crop < 0.75 { // ripe
      c = mix(vec3f(0.225, 0.18, 0.093), vec3f(0.29, 0.24, 0.135), tone) * (0.92 + 0.12 * row);
    } else if crop < 0.79 { // rape in bloom
      c = vec3f(0.27, 0.24, 0.045);
    } else if crop < 0.92 { // ploughed
      c = mix(vec3f(0.1, 0.075, 0.046), vec3f(0.165, 0.13, 0.085), tone) * (0.75 + 0.5 * row);
    } else { // stubble
      c = vec3f(0.19, 0.16, 0.095) * (0.85 + 0.3 * smoothstep(-0.3, 0.3, sin(y * 0.52)));
    }
    // Where the tractor drives.
    let q = abs(fract(y / 18.0) - 0.5) * 18.0;
    c *= uneven * (1.0 - 0.25 * within(q, 0.75, 1.25) * (1.0 - smoothstep(3.0, 9.0, spot.texel)));
  }
  return bounded(c, select(0.8 * s.kept, 1.0, farm));
}

fn canopy(s: Site) -> vec3f {
  let p = s.p;
  let kinds = 0.5 * wave[TRAIL] + 0.5 * wave[MID];
  let leaf = mix(vec3f(0.032, 0.046, 0.02), vec3f(0.058, 0.066, 0.027), smoothstep(0.35, 0.7, kinds));
  let dark = mix(leaf, vec3f(0.018, 0.031, 0.019), smoothstep(0.5, 0.75, wave[BEND_X] + 0.0009 * s.height));
  // Round crowns, lit on one side, dark between them.
  var crown = 0.45;
  if spot.texel < 5.0 {
    let q = p / 8.0;
    let i = vec2i(floor(q - 0.5));
    var best = 1e9;
    var side = 0.0;
    for (var k = 0; k < 4; k++) {
      let c = i + vec2i(k & 1, k >> 1u);
      let own = hash2(c + 11);
      let d = q - vec2f(c) - 0.2 - 0.6 * vec2f(own, fract(own * 57.0));
      let far = dot(d, d) * (0.8 + 0.7 * fract(own * 231.0));
      if far < best {
        best = far;
        side = d.x * 0.5 - d.y * 0.6 + 0.35 * (fract(own * 913.0) - 0.5);
      }
    }
    crown = mix(0.45, saturate(1.05 - 1.5 * best) * (0.7 + 0.6 * side), 1.0 - smoothstep(2.0, 5.0, spot.texel));
  }
  let far = dark * (0.4 + 1.1 * crown + 0.45 * wave[TUFT_2]);
  // Up close one looks through the crowns: needles, moss and brown leaves.
  let floor_ = mix(vec3f(0.062, 0.043, 0.025), vec3f(0.035, 0.052, 0.018), smoothstep(0.4, 0.65, wave[CLOD])) * (0.55 + 0.6 * wave[DUST]);
  return mix(floor_, far, smoothstep(0.12, 0.8, spot.texel));
}

fn stone(s: Site) -> vec3f {
  // Beds of rock run level around a hill; cracks cross them.
  let bed = s.height / 5.5 + 1.1 * wave[MID] + 0.3 * wave[PATCH];
  let band = mix(0.5, noise(vec2f(bed, s.p.x * 0.004)), 1.0 - smoothstep(0.5, 3.0, spot.texel * max(s.slope, 0.1)));
  var c = mix(vec3f(0.15, 0.145, 0.14), vec3f(0.215, 0.185, 0.145), wave[TRAIL]) * (0.55 + 0.5 * band + 0.45 * wave[CLOD]);
  let crack = min(abs(wave[SPOTS] - 0.5), abs(wave[BUSH] - 0.5) * 3.0);
  c *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.07, crack)) * (1.0 - smoothstep(0.4, 1.6, spot.texel));
  // Lichen and grass hold on where it is not too steep.
  let green = smoothstep(0.55, 0.75, wave[PATCH_2] + 0.35 * (0.75 - s.slope));
  return mix(c, vec3f(0.07, 0.083, 0.032), 0.7 * green);
}

fn heath(s: Site) -> vec3f {
  let bush = smoothstep(0.42, 0.62, wave[SCAR]);
  let shrub = mix(vec3f(0.055, 0.052, 0.024), vec3f(0.1, 0.055, 0.062), 0.65 * smoothstep(0.55, 0.8, wave[BLOOM]));
  // Pale grass, green where water seeps, dark peat, and stones where the wind takes the soil: patches of a hundred metres.
  let high = 0.45 * wave[BROAD] + 0.35 * wave[MID] + 0.2 * wave[SCAR];
  var open = mix(vec3f(0.062, 0.078, 0.03), vec3f(0.165, 0.142, 0.075), smoothstep(0.34, 0.6, high));
  open = mix(open, vec3f(0.07, 0.054, 0.036), 0.8 * smoothstep(0.52, 0.66, 0.6 * wave[TRAIL] + 0.4 * wave[WIDE]));
  open = mix(open, vec3f(0.19, 0.175, 0.15), smoothstep(0.56, 0.7, high + 0.35 * s.slope * wave[PATCH]));
  let c = mix(open, shrub, 0.8 * bush) * (0.5 + 0.55 * wave[TUFT] + 0.5 * wave[WIDE]);
  let boulder = 0.8 * smoothstep(0.66, 0.74, 0.6 * wave[SPOTS] + 0.4 * wave[TUFT_2]) * smoothstep(0.45, 0.6, high) * (1.0 - smoothstep(1.0, 2.5, spot.texel));
  return mix(c, vec3f(0.2, 0.19, 0.175) * (0.6 + 0.6 * wave[DUST]), boulder);
}

fn strand(s: Site) -> vec3f {
  let ripple = 0.5 + 0.5 * sin(dot(s.p, vec2f(5.1, 2.3)) + 5.0 * wave[FRAY_X]);
  let fine = mix(0.5, ripple, 1.0 - smoothstep(0.08, 0.3, spot.texel));
  let c = mix(vec3f(0.42, 0.345, 0.235), vec3f(0.5, 0.43, 0.315), wave[SCAR]);
  // Seaweed and wood in a line that the highest waves have left.
  let wrack = (1.0 - smoothstep(0.0, 0.09, abs(s.height - 0.75 - 0.25 * wave[OFF_X]))) * smoothstep(0.45, 0.7, wave[TUFT]);
  return mix(c * (0.82 + 0.2 * wave[DUST] + 0.12 * fine), vec3f(0.08, 0.06, 0.035), 0.7 * wrack);
}

fn reeds() -> vec3f {
  let c = mix(vec3f(0.045, 0.058, 0.02), vec3f(0.16, 0.135, 0.06), smoothstep(0.35, 0.62, wave[SCAR]));
  return c * (0.55 + 0.5 * wave[DUST] + 0.4 * wave[TUFT_2]);
}

// Colour, and how rough and soft it is. 1 soft: crowns of trees, which shade each other from afar (streets.wgsl); 0.7: rock.
fn ground_of(kind: u32, s: Site) -> array<vec3f, 2> {
  switch kind {
    case WOOD: { return array(canopy(s), vec3f(0.97, 1.0, 1.0)); }
    case 4u: { return array(strand(s), vec3f(0.92, 0.85, 1.0)); }
    case 6u: { return array(vec3f(0.235, 0.226, 0.21) * (0.7 + 0.3 * wave[PATCH] + 0.25 * wave[TUFT]), vec3f(0.85, 0.45, 1.0)); }
    case REEDS: { return array(reeds(), vec3f(0.9, 0.93, 1.0)); }
    case ROCK: { return array(stone(s), vec3f(0.88, 0.7, 1.0)); }
    case 14u: { return array(vec3f(0.095, 0.094, 0.091) * (0.65 + 0.4 * wave[SCAR] + 0.25 * wave[TUFT]), vec3f(0.88, 0.15, 1.0)); }
    case 19u: { return array(heath(s), vec3f(0.95, 0.93, 1.0)); }
    default: { return array(country(s, kind == 18u), vec3f(0.95, 0.93, 1.0)); }
  }
}
const WOOD = 3u;
const REEDS = 8u;
const ROCK = 11u;

struct Mixed {
  colour: vec3f,
  more: vec3f, // rough, soft, open
}
const KINDS = 24u;
fn land_at(p: vec2f, bed: vec3f, slope: f32) -> Mixed {
  let s = Site(p, bed.x, slope, 1.0 - smoothstep(0.6, 9.0, bed.x), 1.0 - smoothstep(0.1, 0.24, slope));
  // The map's squares of 4 m, looked at from places that are off by a few metres; more of them where a texel is coarse. What
  // lies there is painted once, however many squares it has.
  let off = (vec2f(wave[OFF_X], wave[OFF_Y]) - 0.5) * 13.0 + (vec2f(wave[FRAY_X], wave[FRAY_Y]) - 0.5) * 2.4;
  let looks = select(2, 1, spot.texel < 3.0);
  var shares = array<f32, KINDS>();
  for (var l = 0; l < 4 * looks * looks; l++) {
    let look = vec2i((l >> 2u) % looks, (l >> 2u) / looks);
    let sub = ((vec2f(look) + 0.5) / f32(looks) - 0.5) * spot.texel;
    let q = (p + sub + off + HALF) / COVER_STEP;
    let f = smoothstep(vec2f(0.15), vec2f(0.85), fract(q));
    let corner = vec2i(l & 1, (l >> 1u) & 1);
    let w = mix(1.0 - f, f, vec2f(corner));
    var kind = area_at(vec2i(floor(q)) + corner);
    if kind < 3u || kind >= KINDS { // meadows; the map's water ends a little elsewhere
      kind = 0u;
    }
    shares[kind] += w.x * w.y / f32(looks * looks);
  }
  // Steep land is rock and scree, whatever the map says. Reeds stand in clumps along the water.
  let frayed = bed.x + 0.5 * (wave[SCAR] - 0.5);
  let firm = max(shares[4], shares[ROCK]); // sand and rock stay what they are
  let bare = smoothstep(0.62, 0.86, slope + 0.35 * (wave[PATCH_2] - 0.5));
  let clump = (1.0 - firm) * smoothstep(0.44, 0.56, wave[WIDE]) * smoothstep(0.35, 0.5, wave[CLOD]) * (1.0 - smoothstep(0.75, 1.3, frayed))
    * smoothstep(0.04, 0.2, frayed) * (1.0 - smoothstep(0.1, 0.3, slope));
  parcel = parcel_at(p);
  var out = Mixed(vec3f(0.0), vec3f(0.0));
  var all = 0.0;
  for (var kind = 0u; kind < KINDS; kind++) {
    var share = shares[kind] * (1.0 - max(bare, clump));
    if kind == ROCK {
      share += bare * (1.0 - clump);
    } else if kind == REEDS {
      share += clump;
    }
    if share < 0.02 {
      continue;
    }
    let one = ground_of(kind, s);
    out.colour += share * one[0];
    out.more += share * one[1];
    all += share;
  }
  out.colour /= all;
  out.more /= all;
  // Along the water: rank grass, then wet mud with stones.
  if bed.x < 2.4 {
    let rank = 1.0 - smoothstep(0.9, 2.2, frayed);
    let soft = (1.0 - firm) * (1.0 - clump);
    let beach = 1.0 - smoothstep(0.25, 0.75 + 0.4 * wave[BUSH], frayed);
    let stones = smoothstep(0.62, 0.7, wave[FRAY_Y]) * (1.0 - smoothstep(0.4, 1.2, spot.texel));
    let mud = mix(vec3f(0.17, 0.142, 0.1), vec3f(0.25, 0.22, 0.17), wave[PATCH_2]) * (0.65 + 0.5 * wave[TUFT]);
    out.colour = mix(out.colour, vec3f(0.062, 0.07, 0.03) * (0.6 + 0.8 * wave[TUFT]), 0.55 * rank * soft);
    out.colour = mix(out.colour, mix(mud, vec3f(0.24, 0.23, 0.21), 0.7 * stones), 0.9 * beach * soft);
    let wet = 1.0 - smoothstep(0.03, 0.42, bed.x);
    out.colour *= 1.0 - 0.5 * wet;
    out.more.x = mix(out.more.x, 0.38, wet);
  }
  return out;
}

// What one sees in the water: its bed, greener and darker with every metre.
fn sea_at(deep: f32, slope: f32) -> Mixed {
  let ground = mix(vec3f(0.19, 0.165, 0.11), vec3f(0.1, 0.1, 0.055), smoothstep(0.35, 0.7, wave[PATCH_2])) * (0.7 + 0.5 * wave[TUFT]);
  let gone = mix(vec3f(0.012, 0.027, 0.026), vec3f(0.03, 0.04, 0.028), wave[VAST]);
  let seen = mix(gone, ground * exp(-deep * vec3f(0.95, 0.42, 0.6)), exp(-0.38 * deep));
  // How near the land is, 0..1 over 12 m, stands for roughness there.
  return Mixed(seen, vec3f(saturate(1.0 - deep / max(slope, 0.02) / 12.0) * 0.8, 0.0, 1.0));
}

@fragment
fn fs_natural(in: Flat) -> Paint {
  let p = in.p;
  make_waves(p);
  let bed = bed_at(p);
  let slope = length(bed.yz);
  // Shores fray by a hand's breadth of height.
  let level = bed.x + 0.16 * (wave[CLOD] - 0.5) + 0.1 * (wave[BUSH] - 0.5);
  let edge = 0.5 * max(slope, 0.01) * spot.texel + 0.012;
  let water = 1.0 - smoothstep(-edge, edge, level);
  var sum = Mixed(vec3f(0.0), vec3f(0.0));
  if water < 1.0 {
    let land = land_at(p, bed, slope);
    sum = Mixed(land.colour * (1.0 - water), land.more * (1.0 - water));
  }
  if water > 0.0 {
    let sea = sea_at(max(-bed.x, 0.0), slope);
    sum = Mixed(sum.colour + sea.colour * water, sum.more + sea.more * water);
  }
  return Paint(vec4f(sqrt(max(sum.colour, vec3f(0.0))), water), vec4f(sum.more, 0.0));
}
