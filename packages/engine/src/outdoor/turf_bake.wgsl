// How the pitch has grown and worn, once per stadium: growth, bare soil, sand, hue. After turf.wgsl's struct.
@group(0) @binding(0) var<uniform> turf: Turf;
@group(0) @binding(1) var finer: texture_2d<f32>;

fn hash2(p: vec2i) -> f32 {
  let q = bitcast<vec2u>(p) * vec2u(1597334673u, 3812015801u);
  let n = (q.x ^ q.y) * 1597334673u;
  return f32(n >> 8u) / 16777216.0;
}
fn noise(p: vec2f) -> f32 {
  let i = vec2i(floor(p));
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2i(1, 0)), u.x),
    mix(hash2(i + vec2i(0, 1)), hash2(i + vec2i(1, 1)), u.x),
    u.y,
  );
}
fn cloud(p: vec2f, octaves: i32) -> f32 {
  var sum = 0.0;
  var share = 0.5;
  var q = p + turf.seed * 97.0;
  for (var i = 0; i < octaves; i++) {
    sum += share * noise(q);
    q = mat2x2f(0.8, 0.6, -0.6, 0.8) * q * 2.03 + 17.0;
    share *= 0.5;
  }
  return sum / (1.0 - 2.0 * share * 0.5);
}

struct Cover {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex
fn vs(@builtin(vertex_index) i: u32) -> Cover {
  let uv = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Cover(vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0), uv);
}

fn soft(p: vec2f, middle: vec2f, size: vec2f) -> f32 {
  let q = (p - middle) / size;
  return exp(-dot(q, q));
}

@fragment
fn fs_grow(in: Cover) -> @location(0) vec4f {
  let p = (in.uv * 2.0 - 1.0) * turf.grass;
  let q = abs(p);
  let deep = turf.half.x - q.x;
  // Where feet are: goalmouths, the spots, the middle, the assistants' and the keepers' ways.
  var run = 0.75 * soft(vec2f(deep, p.y), vec2f(1.8, 0.0), vec2f(2.8, 3.4));
  run += 0.5 * soft(vec2f(deep, p.y), vec2f(11.0, 0.0), vec2f(1.6, 1.3));
  run += 0.35 * soft(p, vec2f(0.0), vec2f(3.0, 2.6));
  // Each assistant runs one half: opposite corners.
  let half = select(0.0, 1.0, p.x * p.y > 0.0);
  run += 0.6 * half * exp(-pow((q.y - turf.half.y - 0.75) / 0.42, 2.0)) * smoothstep(0.0, 8.0, q.x);
  run += 0.16 * exp(-pow(p.y / 15.0, 2.0));
  let fine = cloud(p * 1.9, 4);
  let wide = cloud(p * 0.11 + 5.0, 3);
  let use_of = run * turf.wear * 1.5;
  let soil = smoothstep(0.45, 1.25, use_of * (0.3 + 1.3 * fine) + 0.1 * turf.wear * smoothstep(0.62, 0.8, cloud(p * 0.7, 3)));
  // Mended with plugs of sand and seed.
  let cell = floor(p / 1.7);
  let own = hash2(vec2i(cell) + vec2i(i32(turf.seed * 999.0)));
  let middle = (cell + 0.3 + 0.4 * vec2f(hash2(vec2i(cell) + 3), hash2(vec2i(cell) + 9))) * 1.7;
  let size = 0.1 + 0.32 * hash2(vec2i(cell) + 21);
  let plug = step(1.0 - 0.3 * clamp(use_of - 0.3, 0.0, 0.7) - 0.0012 * turf.wear, own)
    * (1.0 - smoothstep(size * 0.75, size, length(p - middle) + 0.6 * (fine - 0.5) + 0.3 * (cloud(p * 5.0, 3) - 0.5)));
  let growth = saturate(0.5 + 0.55 * (cloud(p * 0.55, 4) - 0.5) + 0.75 * (wide - 0.5) - 0.32 * min(use_of, 1.0));
  let hue = saturate(0.5 + 1.1 * (cloud(p * 0.045 + 40.0, 2) - 0.5) + 0.6 * (cloud(p * 0.9 + 80.0, 3) - 0.5) + 0.25 * min(use_of, 1.0));
  return vec4f(growth, soil, 0.62 * plug, hue);
}

@fragment
fn fs_halve(in: Cover) -> @location(0) vec4f {
  let p = vec2i(in.at.xy) * 2;
  let top = vec2i(textureDimensions(finer)) - 1;
  return 0.25 * (textureLoad(finer, min(p, top), 0) + textureLoad(finer, min(p + vec2i(1, 0), top), 0)
    + textureLoad(finer, min(p + vec2i(0, 1), top), 0) + textureLoad(finer, min(p + 1, top), 0));
}
