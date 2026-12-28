// Fills layers of surface textures in compute. The game appends LAYERS, SIZE (metres per repeat, by layer)
// and `fn paint(layer: u32, uv: vec2f, px: f32) -> Surf`, where px is a texel in millimetres.
// Every noise wraps with an integer period, so all layers tile.
// Tangent convention: u right, v up (triplanar v = world +Y on walls); normal = (-dh/du, -dh/dv, 1).
const TAU = 6.2831853;

@group(0) @binding(0) var outAlbedo: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(1) var outProp: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(2) var inProp: texture_2d_array<f32>;
@group(0) @binding(3) var outSurface: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(4) var mipSrc: texture_2d_array<f32>;
@group(0) @binding(5) var mipDst: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(6) var<uniform> part: vec2u; // for `generate`: the layer, and its first row; for `derive`: the first layer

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

fn srgb(c: vec3f) -> vec3f {
  return select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308));
}

fn linear(c: vec3f) -> vec3f {
  return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045));
}

@compute @workgroup_size(8, 8)
fn generate(@builtin(global_invocation_id) id: vec3u) {
  let dim = textureDimensions(outAlbedo);
  let at = id.xy + vec2u(0u, part.y);
  if (any(at >= dim) || id.z > 0u) {
    return;
  }
  let layer = part.x;
  // Written with v pointing up; the renderer samples walls with v pointing down.
  var uv = (vec2f(at) + 0.5) / vec2f(dim);
  uv.y = 1.0 - uv.y;
  var sizes = SIZE;
  let px = sizes[layer] * 1000.0 / f32(dim.x); // texel in mm
  let s = paint(layer, uv, px);
  let colour = srgb(clamp(s.tint, vec3f(0.0), vec3f(1.0)));
  textureStore(outAlbedo, at, 0u, vec4f(colour, clamp(s.height, 0.0, 1.0)));
  textureStore(outProp, at, 0u,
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
  let texel = sizes[part.x + id.z] * 1000.0 / f32(dim.x);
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
