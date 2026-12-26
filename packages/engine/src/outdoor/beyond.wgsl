// The land beyond the terrain (beyond.ts): a polar map around the terrain's centre, its columns by bearing
// (clockwise from north), its rows outwards from the square of the border to a circle at `reach`. Row 0 lies
// INSET metres inside the border, row 1 on it. beyond.ts mirrors `ring_radius`.
struct Beyond {
  centre: vec2f,
  half: f32, // of the terrain's side, metres
  reach: f32,
  layers: vec4u, // materials: gentle ground, steep rock, snow, forest
  snow: f32,
  spacing: f32, // of the terrain's samples
  cells: u32, // of the terrain along one side
  natural: f32, // 1: around a `NaturalLand`, 2: by a `BeyondMap`
  peaks: array<vec4f, 16>, // 64 bearings
}

// createBeyond writes another width here on phones.
const MAP_SIZE = vec2u(2048u, 512u);
const COLUMNS = 1024u; // of the mesh
const TURN = 6.283185307;
const INSET = 12.0;
const SPREAD = 36.0; // the last step between rows over the first

// From north, clockwise.
fn heading(angle: f32) -> vec2f {
  return vec2f(sin(angle), -cos(angle));
}
fn to_square(angle: f32) -> f32 {
  let d = abs(heading(angle));
  return 1.0 / max(d.x, d.y);
}
// Of a row of the map.
fn ring_radius(angle: f32, row: f32) -> f32 {
  if row < 0.5 {
    return (beyond.half - INSET) * to_square(angle);
  }
  let edge = beyond.half * to_square(angle);
  let t = (row - 1.0) / f32(MAP_SIZE.y - 2u);
  return mix(edge, beyond.reach, (pow(SPREAD, t) - 1.0) / (SPREAD - 1.0));
}
// x and z of a texel of the map.
fn map_point(texel: vec2u) -> vec2f {
  let angle = f32(texel.x) / f32(MAP_SIZE.x) * TURN;
  return beyond.centre + heading(angle) * ring_radius(angle, f32(texel.y));
}

fn gradient(i: vec2i) -> vec2f {
  let q = bitcast<vec2u>(i) * vec2u(1597334673u, 3812015801u);
  let n = (q.x ^ q.y) * 2798796415u;
  return vec2f(f32(n >> 16u), f32((n * 1103515245u) >> 16u)) / 32768.0 - 1.0;
}
// Gradient noise, about -0.7..0.7, one feature per unit, and its slopes along x and y.
fn gnoise(p: vec2f) -> vec3f {
  let i = vec2i(floor(p));
  let f = fract(p);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  let ga = gradient(i);
  let gb = gradient(i + vec2i(1, 0));
  let gc = gradient(i + vec2i(0, 1));
  let gd = gradient(i + vec2i(1, 1));
  let a = dot(ga, f);
  let b = dot(gb, f - vec2f(1.0, 0.0));
  let c = dot(gc, f - vec2f(0.0, 1.0));
  let d = dot(gd, f - vec2f(1.0, 1.0));
  let k = a - b - c + d;
  let value = a + u.x * (b - a) + u.y * (c - a) + u.x * u.y * k;
  let slopes = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd)
    + du * (u.yx * k + vec2f(b, c) - a);
  return vec3f(value, slopes);
}
