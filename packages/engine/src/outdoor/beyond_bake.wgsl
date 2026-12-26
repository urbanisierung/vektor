// Fills the map of the land beyond: heights first, then normals and hollows from them, then mips. After
// beyond.wgsl.
@group(0) @binding(0) var<uniform> beyond: Beyond;
// Once round the border: height, height smoothed, slope outwards, height smoothed widely.
@group(0) @binding(1) var<storage, read> border: array<vec4f>;
@group(0) @binding(2) var source: texture_2d<f32>;

@group(0) @binding(3) var real: texture_2d<f32>; // the heights of a `BeyondMap`

const SEA_BED = -30.0;
const TWIST = mat2x2f(0.8, 0.6, -0.6, 0.8);

@vertex
fn vs_bake(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let uv = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
}

// Perimeter position (in samples) of a point on the border, offset from the centre.
fn around(q: vec2f) -> f32 {
  let n = f32(beyond.cells);
  let at = (q + beyond.half) / beyond.spacing;
  // By the longer offset: rounding leaves points on the border a hair inside it.
  if abs(q.y) >= abs(q.x) {
    return select(3.0 * n - at.x, at.x, q.y < 0.0);
  }
  return select(4.0 * n - at.y, n + at.y, q.x > 0.0);
}
fn border_at(k: f32) -> vec4f {
  let len = 4.0 * f32(beyond.cells);
  let wrapped = k - floor(k / len) * len;
  let i = u32(wrapped);
  return mix(border[i % u32(len)], border[(i + 1u) % u32(len)], fract(wrapped));
}

fn fbm(p: vec2f) -> f32 {
  var q = p;
  var sum = 0.0;
  var amplitude = 0.7;
  for (var i = 0; i < 4; i++) {
    sum += gnoise(q).x * amplitude;
    q = TWIST * q * 2.03 + 11.7;
    amplitude *= 0.5;
  }
  return sum; // about -0.6..0.6
}

// Ridged multifractal, 0..1: each octave counts where the one before made a ridge. `finest`: the shortest
// wave, in units of p, that the map can hold.
fn ridges(p: vec2f, finest: f32) -> f32 {
  var q = p;
  var sum = 0.0;
  var total = 0.0;
  var amplitude = 1.0;
  var weight = 1.0;
  var wave = 1.0;
  for (var i = 0; i < 9; i++) {
    var n = 1.0 - abs(gnoise(q).x) * 1.6;
    n = mix(0.6, n * n, smoothstep(finest, 2.0 * finest, wave));
    sum += n * amplitude * weight;
    total += amplitude;
    weight = saturate(n * 1.6);
    q = TWIST * q * 2.07 + 5.3;
    amplitude *= 0.5;
    wave /= 2.07;
  }
  return sum / total;
}

fn peak_at(q: vec2f) -> f32 {
  let turn = atan2(q.x, -q.y) / TURN;
  let at = fract(turn) * 64.0;
  let i = u32(at);
  let a = beyond.peaks[(i / 4u) % 16u][i % 4u];
  let j = (i + 1u) % 64u;
  return mix(a, beyond.peaks[j / 4u][j % 4u], fract(at));
}

@fragment
fn fs_height(@builtin(position) position: vec4f) -> @location(0) f32 {
  let texel = vec2u(position.xy);
  let p = map_point(texel);
  let q = p - beyond.centre;
  let h = beyond.half;
  // The nearest point of the border.
  var on = clamp(q, vec2f(-h), vec2f(h));
  var d = distance(q, on);
  if texel.y == 0u {
    if abs(q.x) > abs(q.y) { on.x = sign(q.x) * h; } else { on.y = sign(q.y) * h; }
    d = -distance(q, on);
  }
  let k = around(on);
  let here = border_at(k);
  if d <= 0.0 {
    return here.x + here.z * d;
  }
  // The edge carried on: its detail fades first, then its slope.
  let edge = mix(here.x, here.y, smoothstep(0.0, 150.0, d)) + here.z * d * exp(-d / 110.0)
    + fbm(p / 300.0) * 16.0 * smoothstep(10.0, 220.0, d);

  // The coast wanders off the line that the border gives it.
  let drift = vec2f(fbm(p / 1100.0 + 3.0), fbm(p / 420.0 + 31.0));
  let broad = border_at(k + (drift.x + 0.3 * drift.y) * min(d * 0.5, 600.0) / beyond.spacing).w;
  let shore = broad + fbm(p / 650.0 + 17.0) * 19.0 * smoothstep(50.0, 1200.0, d);
  let dry = smoothstep(-2.0, 12.0, shore);

  let spacing = max(ring_radius(0.0, f32(texel.y) + 1.0) - ring_radius(0.0, f32(texel.y)), 4.0);
  let warp = vec2f(fbm(p / 2600.0 + 5.0), fbm(p / 2600.0 + 47.0));
  let range = ridges(p / 3400.0 + warp * 0.55, spacing * 5.0 / 3400.0);
  let massif = 0.72 + 0.55 * fbm(p / 4700.0 + 23.0);
  let peak = peak_at(q);
  let low = 16.0 + 30.0 * fbm(p / 900.0 + 71.0) + 10.0 * fbm(p / 260.0)
    + 40.0 * range * smoothstep(400.0, 2000.0, d);
  let rise = pow(max(range * 1.2 - 0.06, 0.0), 1.6) * massif * 1.15;
  var land = low + max(peak - low, 0.0) * smoothstep(100.0, 2200.0, d) * rise;
  // Summits lean against a ceiling a little over the bearing's height.
  let top = max(peak, 45.0);
  if land > top {
    land = top + 0.15 * top * (1.0 - exp((top - land) / (0.15 * top)));
  }
  let far = mix(SEA_BED + 8.0 * fbm(p / 500.0), land, dry);
  return mix(edge, far, smoothstep(150.0, 900.0, d));
}

// The true land, joined to the terrain's edge.
@fragment
fn fs_real(@builtin(position) position: vec4f) -> @location(0) f32 {
  let texel = vec2u(position.xy);
  let q = map_point(texel) - beyond.centre;
  let h = beyond.half;
  var on = clamp(q, vec2f(-h), vec2f(h));
  var d = distance(q, on);
  if texel.y == 0u {
    if abs(q.x) > abs(q.y) { on.x = sign(q.x) * h; } else { on.y = sign(q.y) * h; }
    d = -distance(q, on);
  }
  let here = border_at(around(on));
  if d <= 0.0 {
    return here.x + here.z * d;
  }
  let edge = here.x + here.z * d * exp(-d / 60.0);
  return mix(edge, textureLoad(real, texel, 0).r, smoothstep(0.0, 130.0, d));
}

fn place(x: i32, y: i32) -> vec3f {
  let at = vec2u(u32(x) % MAP_SIZE.x, u32(clamp(y, 0, i32(MAP_SIZE.y) - 1)));
  let p = map_point(at);
  return vec3f(p.x, textureLoad(source, at, 0).r, p.y);
}

// normal x and z, height, and how much of a ridge (1) or a hollow (0) it is.
@fragment
fn fs_shape(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let at = vec2i(position.xy);
  let h = textureLoad(source, at, 0).r;
  let across = place(at.x + 1, at.y) - place(at.x - 1, at.y);
  let out = place(at.x, at.y + 1) - place(at.x, at.y - 1);
  let n = normalize(cross(across, out));
  var round = 0.0;
  var reach = 0.0;
  for (var k = 2; k <= 6; k += 4) {
    let a = place(at.x + k * 2, at.y);
    let b = place(at.x - k * 2, at.y);
    let c = place(at.x, at.y + k);
    let e = place(at.x, at.y - k);
    round += h - 0.25 * (a.y + b.y + c.y + e.y);
    reach += 0.25 * (distance(a.xz, b.xz) * 0.5 + distance(c.xz, e.xz) * 0.5);
  }
  return vec4f(n.x, n.z, h, saturate(0.5 + 2.5 * round / max(reach, 1.0)));
}

@fragment
fn fs_mip(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let size = textureDimensions(source);
  let at = vec2u(position.xy) * 2u;
  var sum = vec4f(0.0);
  for (var i = 0u; i < 4u; i++) {
    sum += textureLoad(source, min(at + vec2u(i & 1u, i >> 1u), size - 1u), 0);
  }
  return sum * 0.25;
}
