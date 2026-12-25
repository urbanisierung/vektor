// What grows and what is painted at a place of the pitch, for the ground and for the blades alike. After common.wgsl
// and the helpers of surface.wgsl.
struct Turf {
  half: vec2f, // between the lines
  grass: vec2f,
  around: vec2f,
  repeat: f32,
  stripe: f32,
  color: vec3f,
  mow: u32,
  wear: f32,
  wet: f32,
  snow: f32,
  zoom: f32, // turfplan.ts: distances count as divided by this
  areas: array<vec4f, 2>, // technical areas, min and max
  most: f32, // blades: BladePlan
  full: f32,
  reach: f32,
  seed: f32,
  layer: f32,
}
@group(1) @binding(0) var<uniform> turf: Turf;
@group(1) @binding(1) var growth_map: texture_2d<f32>; // turf_bake.wgsl: growth, bare soil, sand, hue
@group(1) @binding(2) var trace_map: texture_2d<f32>; // turf_trace.wgsl: torn, pressed, swept
@group(1) @binding(4) var trilinear: sampler;

const LINE = 0.06; // half of 12 cm

struct Look {
  color: vec3f, // in the mean, without the paint
  lean: vec2f, // which way the mower has laid the blades, up to 1
  tall: f32, // 1 as mown
  soil: f32,
  sand: f32,
  paint: f32,
  torn: f32,
  pressed: f32,
  swept: f32,
  clear: f32, // near a line: no snow
  made: f32, // artificial
  hue: f32, // 0..1, in patches some metres wide
}

// Share of a pixel `width` wide around d that lies within +-half: a box filter, so that a thin line fades but never breaks.
fn band(d: f32, half: f32, width: f32) -> f32 {
  let w = max(width, 0.002);
  return saturate((min(d + 0.5 * w, half) - max(d - 0.5 * w, -half)) / w);
}

struct Lines {
  cover: f32,
  away: f32, // metres to the nearest
}
fn straight(l: ptr<function, Lines>, across: f32, along: f32, reach: f32, wide: vec2f) {
  // `along` runs from the middle of the line, `reach` is half its length. wide: of the pixel, across and along.
  (*l).cover = max((*l).cover, band(across, LINE, wide.x) * band(along, reach, wide.y));
  (*l).away = min((*l).away, length(vec2f(across, max(abs(along) - reach, 0.0))));
}
fn ring(l: ptr<function, Lines>, p: vec2f, radius: f32, wide: vec2f, there: f32) {
  let r = length(p);
  let across = r - radius;
  let w = dot(abs(p) / max(r, 1e-3), wide);
  (*l).cover = max((*l).cover, band(across, LINE, w) * there);
  (*l).away = min((*l).away, select(9.0, abs(across), there > 0.0));
}

// The markings, by law. `wide`: the pixel along x and z.
fn markings(p: vec2f, wide: vec2f) -> Lines {
  var l = Lines(0.0, 9.0);
  let q = abs(p);
  let h = turf.half - vec2f(LINE); // the lines belong to what they enclose
  straight(&l, q.y - h.y, q.x, turf.half.x, wide.yx);
  straight(&l, q.x - h.x, q.y, turf.half.y, wide);
  straight(&l, q.x, q.y, turf.half.y, wide);
  ring(&l, q, 9.15 - LINE, wide, 1.0);
  // Spots: discs.
  let spot = vec2f(q.x - (turf.half.x - 11.0), q.y);
  let blob = max(wide.x, wide.y);
  l.cover = max(l.cover, max(band(length(q), 0.11, blob), band(length(spot), 0.11, blob)) * min(1.0, 0.22 / max(min(wide.x, wide.y), 0.01)));
  l.away = min(l.away, min(length(q), length(spot)));
  // Penalty and goal area.
  let deep = turf.half.x - q.x;
  straight(&l, deep - (16.5 - LINE), q.y, 20.16, wide);
  straight(&l, q.y - (20.16 - LINE), deep - 8.25, 8.25, wide.yx);
  straight(&l, deep - (5.5 - LINE), q.y, 9.16, wide);
  straight(&l, q.y - (9.16 - LINE), deep - 2.75, 2.75, wide.yx);
  // The arc before the penalty area, and the quarter circles in the corners.
  ring(&l, spot, 9.15 - LINE, wide, saturate((deep - 16.5) / max(wide.x, 0.002) + 0.5));
  let corner = turf.half - q;
  ring(&l, corner, 1.0 - LINE, wide, step(0.0, min(corner.x, corner.y)));
  return l;
}

// Dashes around the technical areas.
fn areas(p: vec2f, wide: vec2f) -> f32 {
  var cover = 0.0;
  for (var i = 0u; i < 2u; i++) {
    let a = turf.areas[i];
    if a.z <= a.x {
      continue;
    }
    let middle = 0.5 * (a.xy + a.zw);
    let h = 0.5 * (a.zw - a.xy);
    let q = p - middle;
    let dash = band(fract(q.x) - 0.5, 0.27, wide.x);
    let dash_z = band(fract(q.y) - 0.5, 0.27, wide.y);
    cover = max(cover, band(abs(q.y) - h.y, 0.04, wide.y) * band(q.x, h.x, wide.x) * dash);
    cover = max(cover, band(abs(q.x) - h.x, 0.04, wide.x) * band(q.y, h.y, wide.y) * dash_z);
  }
  return cover;
}

// -1..1, back and forth every `size`, soft over a hand's width and over the pixel.
fn back_and_forth(x: f32, size: f32, wide: f32) -> f32 {
  let d = (abs(fract(x / (2.0 * size)) - 0.5) - 0.25) * 2.0 * size;
  return clamp(d / (0.07 + 0.5 * wide), -1.0, 1.0);
}
fn mown(p: vec2f, wide: vec2f) -> vec2f {
  let s = turf.stripe;
  let straight_on = back_and_forth(p.x + 0.5 * s, s, wide.x);
  switch turf.mow {
    case 1u: {
      return vec2f(0.75 * back_and_forth(p.y + 0.5 * s, s, wide.y), 0.75 * straight_on);
    }
    case 2u: {
      let r = max(length(p), 0.01);
      return vec2f(-p.y, p.x) / r * back_and_forth(r, s, dot(abs(p) / r, wide));
    }
    case 3u: {
      let d = vec2f(0.7071, 0.7071);
      return vec2f(-d.y, d.x) * back_and_forth(dot(p, d), s, 0.7 * (wide.x + wide.y));
    }
    default: {
      return vec2f(0.0, straight_on);
    }
  }
}

fn look_at(p: vec2f, wide: vec2f) -> Look {
  let foot = min(wide.x, wide.y);
  let uv = 0.5 + 0.5 * p / turf.grass;
  let level = log2(max(foot * f32(textureDimensions(growth_map).x) / (2.0 * turf.grass.x), 1.0));
  let grown = textureSampleLevel(growth_map, trilinear, uv, level);
  let trace = textureSampleLevel(trace_map, linear_clamp, uv, 0.0);
  let edge = turf.grass - abs(p);
  let made = 1.0 - saturate(min(edge.x / max(wide.x, 0.002), edge.y / max(wide.y, 0.002)) + 0.5);
  let natural = 1.0 - made;

  // Mowers wobble by a hand.
  let wobble = (grown.a - 0.5) * 0.25;
  let lines = markings(p, wide);
  var out: Look;
  out.lean = mown(p + wobble, wide) * natural * (1.0 - 0.8 * trace.g);
  out.soil = grown.g * natural;
  out.sand = grown.b * natural;
  out.torn = trace.r * natural;
  out.pressed = trace.g * natural;
  out.swept = trace.b * natural;
  out.paint = max(lines.cover, areas(p, wide));
  out.clear = natural * (1.0 - smoothstep(0.32, 0.5, lines.away + 0.2 * (grown.a - 0.5)));
  out.made = made;
  out.hue = grown.a;
  out.tall = (0.75 + 0.5 * grown.r) * (1.0 - 0.75 * out.pressed) * (1.0 - saturate(1.3 * out.soil));
  // Some patches fed better than others: deeper and bluer, or paler and yellow.
  let hue = mix(vec3f(0.84, 0.95, 1.04), vec3f(1.24, 1.07, 0.86), grown.a);
  out.color = turf.color * mix(hue * (0.74 + 0.52 * grown.r), vec3f(0.5, 0.62, 0.8), made);
  return out;
}

var<private> shine: f32 = 1.0; // see turf.ts
const SOIL = vec3f(0.085, 0.056, 0.032);
const SAND = vec3f(0.36, 0.28, 0.17);
const CHALK = vec3f(0.74, 0.76, 0.74);
const SNOW = vec3f(0.8, 0.84, 0.9);

// Blades that lean away from the eye show their broad shining side, those that lean towards it their tips and the shade between.
fn sheen(lean: vec2f, from_eye: vec3f) -> f32 {
  return 1.0 + 0.17 * dot(lean, from_eye.xz) * (1.0 - 0.35 * abs(from_eye.y));
}
// What is left of a mirror image over grass for an eye that looks along it: 0.15 flat, 1 from the gantry upwards.
fn low_down(from_eye: vec3f) -> f32 {
  return mix(0.15, 1.0, smoothstep(0.06, 0.45, abs(from_eye.y)));
}
// How thick real blades stand here: 1 at the camera, 0 where the picture on the ground is all there is.
fn blades_at(world: vec3f) -> f32 {
  if turf.reach <= 0.0 {
    return 0.0;
  }
  let d = distance(world, g.camera);
  return (1.0 - smoothstep(0.62, 0.98, d / (turf.zoom * turf.reach))) * (1.0 - smoothstep(34.0, 44.0, d));
}
fn wetness_at(look: Look) -> f32 {
  return turf.wet * (1.0 - 0.7 * look.swept);
}
