// Paints a page of the ground from the map's shapes (streets.ts). Layer 0: square root of the colour, share of
// water. Layer 1: roughness, how soft the ground is (0 a road, 0.5 pavement, 1 lawn), contact shade, light of lamps.
// Everything is laid over what is there by how much of a texel it covers.
struct Spot {
  low: vec2f, // x and z of the page's corner, borders included
  size: f32, // metres a side
  texel: f32,
  origin: vec2f, // of the tile
  tile: f32, // metres a side
  spare: f32,
  areas: u32, // where the tile's lists start, in words
  roads: u32,
  fields: u32,
  walls: u32,
  shores: u32,
  whole: u32, // 1: with houses and paths
  roofs: u32,
}
@group(0) @binding(0) var<storage, read> words: array<u32>;
@group(0) @binding(1) var<uniform> spot: Spot;
@group(0) @binding(2) var cover_map: texture_2d<u32>;

struct Paint {
  @location(0) look: vec4f,
  @location(1) more: vec4f,
}
fn paint(color: vec3f, rough: f32, soft: f32, cover: f32) -> Paint {
  return Paint(vec4f(sqrt(max(color, vec3f(0.0))), cover), vec4f(rough, soft, 1.0, cover));
}

// ---- patterns ----

fn hash2(p: vec2i) -> f32 {
  let q = bitcast<vec2u>(p) * vec2u(1597334673u, 3812015801u);
  let n = (q.x ^ q.y) * 1597334673u;
  return f32(n >> 8u) / 16777216.0;
}
fn noise(p: vec2f) -> f32 {
  let i = vec2i(floor(p));
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2i(1, 0)), u.x),
    mix(hash2(i + vec2i(0, 1)), hash2(i + vec2i(1, 1)), u.x), u.y);
}
// Noise of features `size` metres wide, flat once a texel is as large.
fn grain(p: vec2f, size: f32) -> f32 {
  let seen = 1.0 - smoothstep(0.3, 1.0, spot.texel / size);
  if seen <= 0.0 {
    return 0.5;
  }
  let turned = mat2x2f(0.8, 0.6, -0.6, 0.8) * p / size;
  return mix(0.5, noise(turned + size * 17.0), seen);
}
fn grains(p: vec2f, size: f32) -> f32 {
  // A loop, so that a compiler gets one copy of `grain`, not three, at every call.
  var parts = vec3f(1.0, 0.41, 0.17);
  var shares = vec3f(0.5, 0.3, 0.2);
  var sum = 0.0;
  for (var k = 0; k < 3; k++) {
    sum += shares[k] * grain(p, size * parts[k]);
  }
  return sum;
}
// Share of a texel around x (metres) inside from..to.
fn within(x: f32, a: f32, b: f32) -> f32 {
  let t = spot.texel;
  return saturate((min(x + 0.5 * t, b) - max(x - 0.5 * t, a)) / t);
}
// The same for a line of `width` at every multiple of `period`.
fn lines(x: f32, period: f32, width: f32) -> f32 {
  let q = (fract(x / period + 0.5) - 0.5) * period;
  let fine = within(q, -0.5 * width, 0.5 * width);
  return mix(fine, width / period, smoothstep(0.35, 0.7, spot.texel / period));
}
fn ring(d: f32, r: f32, width: f32) -> f32 {
  return within(d, r - 0.5 * width, r + 0.5 * width);
}

fn asphalt(p: vec2f, age: f32) -> vec3f {
  let wide = grains(p, 23.0);
  let small = grains(p, 1.7);
  var c = mix(0.052, 0.115, age) * (0.72 + 0.4 * wide + 0.22 * small);
  // Cracks run where a slow noise crosses its middle, only where the road is old.
  if spot.texel < 0.3 {
    let warp = p + 1.3 * vec2f(noise(p * 0.9), noise(p * 0.9 + 9.0));
    let crack = abs(noise(warp * 0.31) - 0.5);
    let old = smoothstep(0.45, 0.7, noise(p * 0.06 + 3.0));
    c *= 1.0 - 0.5 * old * (1.0 - smoothstep(0.0, 0.012 + 0.03 * spot.texel, crack));
    c *= 0.88 + 0.24 * hash2(vec2i(floor(p * 16.0)));
  }
  return vec3f(1.0, 0.985, 0.96) * c;
}
fn slabs(p: vec2f, size: f32) -> vec3f {
  let cell = vec2i(floor(p / size));
  let own = mix(0.5, hash2(cell), 1.0 - smoothstep(0.3, 1.0, spot.texel / size));
  let joint = max(lines(p.x, size, 0.03), lines(p.y, size, 0.03));
  let c = 0.215 * (0.87 + 0.1 * own + 0.34 * (grains(p, 7.0) - 0.5) + 0.12 * (grains(p, 0.6) - 0.5));
  // Old chewing gum.
  let gum = step(0.985, hash2(vec2i(floor(p * 7.0)))) * (1.0 - smoothstep(0.08, 0.2, spot.texel));
  return vec3f(1.0, 0.965, 0.9) * c * (1.0 - 0.35 * joint) * (1.0 - 0.45 * gum);
}
fn lawn(p: vec2f) -> vec3f {
  let wide = grains(p, 31.0);
  let small = grains(p, 2.3);
  let dry = smoothstep(0.5, 0.8, 0.6 * wide + 0.4 * grains(p + 70.0, 9.0));
  let c = mix(vec3f(0.036, 0.068, 0.016), vec3f(0.105, 0.105, 0.04), dry * 0.75);
  return c * (0.62 + 0.45 * small + 0.35 * wide);
}
fn earth(p: vec2f) -> vec3f {
  return vec3f(0.135, 0.105, 0.072) * (0.6 + 0.8 * grains(p, 5.0));
}
// What a town has between its houses: yards, asphalt, concrete, all mixed far away.
fn lots(p: vec2f) -> vec3f {
  let q = vec2f(p.x * 0.88 + p.y * 0.48, p.y * 0.88 - p.x * 0.48);
  let kind = mix(0.5, hash2(vec2i(floor(q / vec2f(9.0, 17.0)))), 1.0 - smoothstep(4.0, 14.0, spot.texel));
  let worn = grains(p, 38.0);
  let hard = mix(asphalt(p, 1.0) * 1.35, slabs(p, 3.0) * 0.7, smoothstep(0.35, 0.65, 0.55 * kind + 0.45 * worn));
  return hard;
}
fn yard(p: vec2f) -> vec3f {
  let q = vec2f(p.x * 0.88 + p.y * 0.48, p.y * 0.88 - p.x * 0.48);
  let own = mix(0.45, hash2(vec2i(floor(q / vec2f(6.5, 11.0)))), 1.0 - smoothstep(3.0, 9.0, spot.texel));
  let green = mix(lawn(p), earth(p), smoothstep(0.5, 0.85, grains(p, 4.0)) * 0.7);
  return mix(green, slabs(p, 1.5) * 0.85, smoothstep(0.55, 0.65, own));
}

// ---- the whole page: from the coarse map, where no tile is known ----

struct Flat {
  @builtin(position) clip: vec4f,
  @location(0) p: vec2f,
}
fn on_page(p: vec2f) -> vec4f {
  let q = (p - spot.low) / spot.size * 2.0 - 1.0;
  return vec4f(q.x, -q.y, 0.0, 1.0);
}
@vertex
fn vs_page(@builtin(vertex_index) v: u32) -> Flat {
  let p = spot.low + spot.size * vec2f(f32((v << 1u) & 2u), f32(v & 2u));
  return Flat(on_page(p), p);
}
// Half the side of the world, and metres between the samples of `cover_map`, 2049 a side. Constants of the pipeline:
// divisions by them are compiled as by numbers written here.
override HALF: f32 = 20480.0;
override COVER_STEP: f32 = 20.0;
override GARDENS: bool = false;
fn area_at(q: vec2i) -> u32 {
  if any(q < vec2i(0)) || any(q > vec2i(2048)) {
    return 1u;
  }
  return textureLoad(cover_map, q, 0).r & 127u;
}
// Water that no way leads to from the sea lies as high as its park, see markLakes. Near a shore the coarse map is
// often off by one.
fn inland(p: vec2f) -> f32 {
  let q = vec2i(round((p + HALF) / COVER_STEP));
  for (var k = 0; k < 9; k++) {
    if textureLoad(cover_map, clamp(q + vec2i(k % 3, k / 3) - 1, vec2i(0), vec2i(2048)), 0).r == 1u {
      return 0.0;
    }
  }
  return 1.0;
}
@fragment
fn fs_page(in: Flat) -> Paint {
  let q = (in.p + HALF) / COVER_STEP;
  let i = vec2i(floor(q));
  let f = fract(q);
  let w = vec4f((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  var out = Paint(vec4f(0.0), vec4f(0.0));
  for (var k = 0; k < 4; k++) {
    let kind = area_at(i + vec2i(k & 1, k >> 1u));
    let one = cover_look(kind, in.p, 0u);
    out.look += w[k] * vec4f(one.look.rgb, f32(kind == 1u));
    out.more += w[k] * vec4f(one.more.rgb, 0.0);
  }
  return out;
}

@vertex
fn vs_tile(@builtin(vertex_index) v: u32) -> Flat {
  let q = vec2f(f32((0x1au >> v) & 1u), f32((0x34u >> v) & 1u));
  let p = spot.origin + spot.tile * q;
  return Flat(on_page(p), p);
}
// Gardens and tiled roofs begin some way off Manhattan. Any world but New York's has them everywhere.
fn suburb(p: vec2f) -> f32 {
  if GARDENS || HALF != 20480.0 {
    return 1.0;
  }
  let along = vec2f(6000.0, -12400.0);
  let from_tip = p - vec2f(-3500.0, 3500.0);
  let off = length(from_tip - along * saturate(dot(from_tip, along) / dot(along, along)));
  return smoothstep(2500.0, 8000.0, off + (grains(p, 900.0) - 0.5) * 2500.0);
}
fn roof_at(q: vec2i) -> f32 {
  let c = vec2u(clamp(q, vec2i(0), vec2i(127)));
  let at = c.y * 128u + c.x;
  return f32((words[spot.roofs + at / 8u] >> (4u * (at & 7u))) & 15u) / 15.0;
}
@fragment
fn fs_tile(in: Flat) -> Paint {
  var out = cover_look(0u, in.p, 0u);
  let roofs = smoothstep(1.2, 2.5, spot.texel);
  if roofs > 0.0 {
    // From afar the roofs lie on the ground: single buildings are no longer drawn there.
    let q = (in.p - spot.origin) * (128.0 / spot.tile) - 0.5;
    let i = vec2i(floor(q));
    let f = fract(q);
    let share = mix(mix(roof_at(i), roof_at(i + vec2i(1, 0)), f.x),
      mix(roof_at(i + vec2i(0, 1)), roof_at(i + vec2i(1, 1)), f.x), f.y);
    let tone = mix(0.5, hash2(vec2i(floor(in.p / 13.0))), 1.0 - smoothstep(5.0, 16.0, spot.texel));
    var roof = mix(vec3f(0.13, 0.125, 0.12), vec3f(0.29, 0.275, 0.25), tone) * mix(vec3f(1.0), vec3f(1.1, 0.95, 0.82), suburb(in.p));
    if GARDENS { // clay tiles
      roof = mix(vec3f(0.115, 0.09, 0.08), vec3f(0.27, 0.125, 0.075), tone);
    }
    out.look = vec4f(sqrt(mix(out.look.rgb * out.look.rgb, roof, roofs * smoothstep(0.1, 0.75, share))), 0.0);
  }
  out.look.a = 0.0;
  out.more.a = 0.0;
  return out;
}

// ---- areas ----

struct Field {
  cell: vec2i,
  roll: f32, // 0..1, one a field
  along: vec2f, // metres, x across its rows
  edge: f32, // metres to its border
}
// Land cut into long strips. Whole blocks of them lie another way than the next.
fn field_at(p: vec2f, size: vec2f) -> Field {
  let block = vec2i(floor((p + 40.0 * vec2f(grains(p, 700.0), grains(p + 300.0, 700.0))) / 640.0));
  let turn = 0.35 + (hash2(block * 7 + 3) - 0.5) * 1.1 + select(0.0, 1.5708, hash2(block + 91) > 0.62);
  let s = sin(turn);
  let c = cos(turn);
  let q = vec2f(p.x * c + p.y * s, p.y * c - p.x * s);
  let long = floor(q.y / size.y);
  // Strips of their own width in every row of them.
  let wide = size.x * (0.6 + 0.9 * hash2(vec2i(i32(long), block.x * 31 + block.y)));
  let cell = vec2i(vec2f(floor(q.x / wide), long)) + block * 61;
  let f = vec2f(fract(q.x / wide) * wide, fract(q.y / size.y) * size.y);
  return Field(cell, hash2(cell), q, min(min(f.x, wide - f.x), min(f.y, size.y - f.y)));
}
// Corn, stubble, maize, beet, clover, earth that was turned over: each on a strip of its own.
fn ploughland(p: vec2f) -> vec3f {
  let own = field_at(p, vec2f(46.0, 270.0));
  let tint = 0.8 + 0.4 * hash2(own.cell + 17);
  var c = mix(vec3f(0.21, 0.165, 0.075), lawn(p), 0.12);
  var row = 3.0;
  if own.roll < 0.24 {
    c = vec3f(0.27, 0.215, 0.10); // stubble
  } else if own.roll < 0.44 {
    c = vec3f(0.052, 0.088, 0.02); // maize, beet
    row = 0.75;
  } else if own.roll < 0.6 {
    c = vec3f(0.135, 0.10, 0.068); // earth
    row = 1.5;
  } else if own.roll < 0.8 {
    c = vec3f(0.085, 0.13, 0.032); // clover, young corn
  }
  let worked = mix(0.5, lines(own.along.x, row, row * 0.5), 1.0 - smoothstep(row * 0.2, row * 0.7, spot.texel));
  let ruts = lines(own.along.x + 9.0, 18.0, 0.5) * (1.0 - smoothstep(0.5, 2.0, spot.texel));
  c *= tint * (0.86 + 0.2 * worked + 0.24 * (grains(p, 47.0) - 0.5) + 0.16 * (grains(p, 5.0) - 0.5)) * (1.0 - 0.3 * ruts);
  // A strip of grass, and the wheels' way between two fields.
  return mix(mix(lawn(p) * 1.1, earth(p) * 1.4, 0.3), c, smoothstep(0.3, 1.3, own.edge));
}

fn cover_look(kind: u32, p: vec2f, seed: u32) -> Paint {
  switch kind {
    case 1u: { // water: the colour of what floats in it
      let silt = grains(p, 420.0);
      return paint(mix(vec3f(0.011, 0.024, 0.024), vec3f(0.032, 0.041, 0.028), silt), 0.0, 0.0, 1.0);
    }
    case 2u: {
      return paint(lawn(p), 0.95, 1.0, 1.0);
    }
    case 3u: { // the floor of a wood
      var c = mix(lawn(p) * 0.55, vec3f(0.06, 0.042, 0.024), grains(p, 6.0));
      if GARDENS {
        // From afar its crowns, where no single tree is drawn any more: broad ones and patches of dark conifers.
        let crown = mix(vec3f(0.013, 0.024, 0.006), vec3f(0.034, 0.036, 0.009), grains(p, 14.0) * 0.6 + grains(p, 90.0) * 0.4);
        let firs = smoothstep(0.45, 0.65, grains(p + 90.0, 260.0));
        c = mix(c * 0.7, mix(crown, vec3f(0.008, 0.017, 0.009), 0.65 * firs), smoothstep(1.0, 4.0, spot.texel));
      }
      // The softness marks it as wood for `surface` in streets.wgsl.
      return paint(c, 0.97, select(1.0, 0.973, GARDENS), 1.0);
    }
    case 4u: {
      let c = vec3f(0.47, 0.39, 0.275) * (0.72 + 0.4 * grains(p, 19.0) + 0.14 * grains(p, 0.8));
      return paint(c, 0.95, 0.9, 1.0);
    }
    case 5u, 15u: { // mown in stripes
      let turned = dot(p, vec2f(0.87, 0.49));
      let stripe = mix(0.5, smoothstep(-0.2, 0.2, sin(turned * 0.63)), 1.0 - smoothstep(2.0, 5.0, spot.texel));
      return paint(lawn(p) * (0.95 + 0.4 * stripe) * vec3f(0.9, 1.1, 0.9), 0.93, 1.0, 1.0);
    }
    case 16u: {
      // Clay in Europe.
      let court = select(vec3f(0.04, 0.095, 0.075), vec3f(0.21, 0.075, 0.035), GARDENS);
      return paint(court * (0.8 + 0.4 * grains(p, 4.0)), 0.85, 0.3, 1.0);
    }
    case 17u: {
      return paint(vec3f(0.11, 0.07, 0.055) * (0.8 + 0.4 * grains(p, 4.0)), 0.85, 0.3, 1.0);
    }
    case 6u: {
      return paint(slabs(p, 1.8) * (0.85 + 0.35 * f32(seed & 7u) / 7.0), 0.85, 0.45, 1.0);
    }
    case 7u: {
      let own = f32(seed & 15u) / 15.0;
      // Planks on some, concrete on the others.
      let turned = vec2f(p.x * 0.88 + p.y * 0.48, p.y * 0.88 - p.x * 0.48);
      let plank = mix(0.5, hash2(vec2i(vec2f(floor(turned.x / 0.25), floor(turned.y / 4.0)))),
        1.0 - smoothstep(0.1, 0.3, spot.texel));
      let wood = vec3f(0.17, 0.135, 0.1) * (0.7 + 0.5 * plank + 0.3 * grains(p, 9.0));
      return paint(select(slabs(p, 3.0) * 0.85, wood, own > 0.6), 0.88, 0.45, 1.0);
    }
    case 8u: {
      let wet = smoothstep(0.42, 0.6, grains(p, 26.0));
      let c = mix(vec3f(0.028, 0.034, 0.022), vec3f(0.115, 0.115, 0.045), wet);
      return paint(c * (0.7 + 0.6 * grains(p, 3.0)), mix(0.3, 0.95, wet), 1.0, 1.0);
    }
    case 9u: { // rows of stones
      let q = vec2f(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34);
      let cell = floor(q / vec2f(1.7, 3.1));
      let there = step(0.25, hash2(vec2i(cell)));
      let stone = lines(q.x - 0.85, 1.7, 0.75) * lines(q.y - 1.55, 3.1, 0.3) * there;
      return paint(mix(lawn(p), vec3f(0.36, 0.35, 0.33), stone * 0.85), 0.93, 1.0, 1.0);
    }
    case 10u: {
      return paint(ballast(p), 0.95, 0.7, 1.0);
    }
    case 11u: {
      let c = vec3f(0.2, 0.185, 0.165) * (0.55 + 0.9 * grains(p, 6.0));
      return paint(c, 0.85, 0.6, 1.0);
    }
    case 12u: {
      let tiles = 1.0 - 0.12 * max(lines(p.x, 2.0, 0.1), lines(p.y, 2.0, 0.1));
      return paint(vec3f(0.08, 0.38, 0.46) * tiles * (0.9 + 0.2 * grains(p, 2.0)), 0.08, 0.0, 1.0);
    }
    case 13u: {
      let joint = max(lines(p.x + p.y * 0.3, 7.5, 0.12), lines(p.y - p.x * 0.3, 7.5, 0.12));
      let c = vec3f(0.2, 0.195, 0.185) * (0.75 + 0.4 * grains(p, 60.0) + 0.1 * grains(p, 3.0));
      return paint(c * (1.0 - 0.3 * joint), 0.88, 0.2, 1.0);
    }
    case 18u: { // fields; around a town of `natural` land see streets_natural.wgsl
      return paint(ploughland(p), 0.95, 1.0, 1.0);
    }
    case 27u: { // vines: rows of leaves over bare earth
      let own = field_at(p, vec2f(90.0, 150.0));
      let row = lines(own.along.x, 2.1, 0.95) * (0.75 + 0.5 * grains(p, 1.7));
      let leaves = vec3f(0.062, 0.098, 0.022) * (0.75 + 0.5 * own.roll);
      return paint(mix(mix(earth(p), lawn(p), 0.45), leaves, saturate(row)), 0.95, 1.0, 1.0);
    }
    case 28u: { // grass under fruit trees
      let own = field_at(p, vec2f(60.0, 180.0));
      return paint(mix(lawn(p), vec3f(0.115, 0.13, 0.04), 0.5 * own.roll) * 0.95, 0.95, 1.0, 1.0);
    }
    case 29u: { // plots of ten by twenty metres: beds, grass, hedges between them
      let own = field_at(p, vec2f(11.0, 23.0));
      let bed = lines(own.along.x + own.along.y * 0.02, 1.4, 0.8) * step(0.45, own.roll);
      let green = mix(lawn(p), vec3f(0.05, 0.085, 0.025), 0.5 * grains(p, 3.0));
      let hedge = 1.0 - smoothstep(0.5, 0.9, own.edge);
      let c = mix(mix(green, earth(p), bed * 0.8), vec3f(0.022, 0.042, 0.014), hedge * 0.8 * (1.0 - smoothstep(1.0, 4.0, spot.texel)));
      return paint(c * (0.75 + 0.5 * hash2(own.cell)), 0.95, 1.0, 1.0);
    }
    case 19u: {
      return paint(mix(lawn(p), vec3f(0.12, 0.1, 0.06), 0.6), 0.95, 1.0, 1.0);
    }
    case 30u: { // a glacier; its crevasses come in streets.wgsl
      return paint(vec3f(0.52, 0.6, 0.66) * (0.85 + 0.25 * grains(p, 30.0)), 0.6, 0.8, 1.0);
    }
    // Plots of made up towns.
    case 20u: {
      // Mown at the weekend, every garden another day.
      let own = f32(seed & 31u) / 31.0;
      let stripe = mix(0.5, smoothstep(-0.3, 0.3, sin((p.x * (0.6 + own) + p.y * (1.2 - own)) * 3.6)), 1.0 - smoothstep(0.25, 0.8, spot.texel));
      let c = mix(lawn(p), vec3f(0.050, 0.100, 0.022) * (0.7 + 0.6 * grains(p, 3.0)), 0.6);
      return paint(c * (0.85 + 0.3 * own + 0.14 * (stripe - 0.5)), 0.94, 1.0, 1.0);
    }
    case 21u: {
      let bloom = step(0.8, hash2(vec2i(floor(p * 5.0)))) * (1.0 - smoothstep(0.15, 0.5, spot.texel));
      let c = mix(mix(earth(p) * 0.6, lawn(p) * 0.8, 0.6), vec3f(0.36, 0.12, 0.13) + 0.2 * hash2(vec2i(floor(p * 2.0))), bloom * 0.7);
      return paint(c, 0.95, 1.0, 1.0);
    }
    case 22u: {
      let stones = mix(0.5, hash2(vec2i(floor(p * 14.0))), 1.0 - smoothstep(0.07, 0.2, spot.texel));
      return paint(vec3f(0.30, 0.27, 0.225) * (0.68 + 0.4 * stones + 0.3 * grains(p, 3.0)), 0.95, 0.7, 1.0);
    }
    case 23u: {
      let tracks = lines(p.x * 0.8 + p.y * 0.6, 3.1, 0.5) * smoothstep(0.4, 0.7, grains(p, 9.0));
      return paint(earth(p) * vec3f(1.15, 1.0, 0.85) * (1.0 - 0.35 * tracks), 0.96, 0.9, 1.0);
    }
    case 24u: {
      let size = 0.12 + 0.08 * f32(seed & 1u);
      let q = vec2f(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34);
      let cell = vec2i(floor(q / size));
      let own = mix(0.5, hash2(cell), 1.0 - smoothstep(0.3, 1.0, spot.texel / size));
      let joint = max(lines(q.x, size, 0.014), lines(q.y, size, 0.014));
      let tint = mix(vec3f(0.185, 0.178, 0.17), vec3f(0.195, 0.150, 0.125), step(0.7, f32((seed >> 1u) & 7u) / 7.0) * smoothstep(0.35, 0.6, grains(p, 7.0)));
      return paint(tint * (0.72 + 0.4 * own + 0.25 * grains(p, 4.0)) * (1.0 - 0.45 * joint), 0.88, 0.5, 1.0);
    }
    case 25u: {
      let board = vec2f(floor(p.x / 0.14), floor(p.y / 3.0 + hash2(vec2i(vec2f(floor(p.x / 0.14), 3.0)))));
      let own = mix(0.5, hash2(vec2i(board)), 1.0 - smoothstep(0.05, 0.2, spot.texel));
      return paint(vec3f(0.215, 0.15, 0.10) * (0.7 + 0.5 * own + 0.2 * grains(p, 2.0)) * (1.0 - 0.5 * lines(p.x, 0.14, 0.012)), 0.85, 0.3, 1.0);
    }
    case 26u: { // forecourts: larger slabs, in some places narrow courses of darker stone between them
      let q = p + 0.31 * f32(seed & 7u);
      let band = max(lines(q.x, 7.2, 0.3), lines(q.y, 7.2, 0.3)) * f32((seed >> 3u) & 1u);
      let c = slabs(q, select(1.2, 0.9, (seed & 16u) > 0u)) * (0.92 + 0.3 * f32(seed & 7u) / 7.0);
      let worn = smoothstep(0.35, 0.75, grains(p, 11.0));
      return paint(c * (1.0 - 0.4 * band) * (0.82 + 0.24 * worn), 0.82, 0.45, 1.0);
    }
    case 14u: {
      return paint(asphalt(p, 0.6 + 0.4 * f32(seed & 3u) / 3.0), 0.88, 0.15, 1.0);
    }
    default: {
      // Houses stand in gardens; where they are not known one by one, their mean.
      let far = select(select(suburb(p) * 0.6, 0.0, spot.whole == 1u), 0.8, GARDENS);
      let c = mix(lots(p), yard(p), far);
      return paint(c, 0.9, 0.4 + 0.3 * far, 1.0);
    }
  }
}
fn ballast(p: vec2f) -> vec3f {
  return vec3f(0.115, 0.098, 0.084) * (0.6 + 0.5 * grains(p, 0.3) + 0.4 * grains(p, 11.0));
}

struct Covered {
  @builtin(position) clip: vec4f,
  @location(0) p: vec2f,
  @location(1) @interpolate(flat) kind: u32,
}
fn pair(v: u32) -> vec2f {
  return vec2f(vec2i(i32(v << 16u) >> 16u, i32(v) >> 16u));
}
fn place(v: u32) -> vec2f {
  return spot.origin + pair(v) * 0.125;
}
@vertex
fn vs_area(@builtin(vertex_index) v: u32) -> Covered {
  let at = spot.areas + v / 3u * 4u;
  let p = place(words[at + v % 3u]);
  return Covered(on_page(p), p, words[at + 3u]);
}
@fragment
fn fs_area(in: Covered) -> Paint {
  var out = cover_look(in.kind & 0xffu, in.p, in.kind >> 8u);
  if (in.kind & 0xffu) == 1u {
    out.more.g = inland(in.p);
  }
  return out;
}

// ---- lines: a box around a piece from a to b, `reach` metres wider on all sides ----

struct Line {
  @builtin(position) clip: vec4f,
  @location(0) p: vec2f,
  @location(1) q: vec2f, // metres along from a, and across, right of the way positive
  @location(2) @interpolate(flat) piece: u32,
  @location(3) @interpolate(flat) length: f32,
}
// Nothing where `before` is negative.
fn line(v: u32, at: u32, before: f32, left: f32, right: f32) -> Line {
  if before < 0.0 {
    return Line(vec4f(2.0, 2.0, 0.0, 1.0), vec2f(0.0), vec2f(0.0), at, 1.0);
  }
  let a = place(words[at]);
  let d = place(words[at + 1u]) - a;
  let len = max(length(d), 1e-3);
  let dir = d / len;
  let corner = vec2f(f32((0x1au >> v) & 1u), f32((0x34u >> v) & 1u));
  let q = vec2f(mix(-before, len + before, corner.x), mix(-left, right, corner.y));
  let p = a + dir * q.x + vec2f(-dir.y, dir.x) * q.y;
  return Line(on_page(p), p, q, at, len);
}
// How far off the piece, metres.
fn off(in: Line) -> f32 {
  return length(vec2f(in.q.x - clamp(in.q.x, 0.0, in.length), in.q.y));
}
// Share of a texel that a band of half width `half` around the piece covers.
fn band(in: Line, half: f32) -> f32 {
  let t = spot.texel;
  return saturate((half - off(in)) / t + 0.5) * min(1.0, 2.0 * half / t);
}

struct Road {
  half: f32,
  kind: u32,
  from_start: f32, // metres along the stretch
  to_end: f32,
  start: f32, // setbacks
  end: f32,
  seed: u32,
  flags: u32,
}
fn road_at(at: u32, along: f32) -> Road {
  let way = words[at + 2u];
  let look = words[at + 3u];
  let own = words[at + 4u];
  let u = f32(way & 0xffffu) * 0.125 + along;
  return Road(f32(look & 0xffu) * 0.125, (look >> 8u) & 0xffu, u, f32(way >> 16u) * 0.125 - u,
    f32((look >> 16u) & 0xffu) * 0.25, f32(look >> 24u) * 0.25, own & 0xffffu, own >> 16u);
}
const ONE_WAY = 1u;
const PAVEMENT = 2u;
const MANHATTAN = 4u;
const ALL_WHITE = 32u;
const LEFT_HAND = 64u;
const EUROPE = 8u; // see streets_europe.wgsl
fn chance(road: Road, n: u32) -> f32 {
  return hash2(vec2i(i32(road.seed), i32(n)));
}
fn pavement_of(road: Road) -> f32 {
  if (road.flags & (PAVEMENT | EUROPE)) != PAVEMENT {
    return 0.0;
  }
  return select(select(3.0, 4.2, road.kind == 6u), 6.0, (road.flags & MANHATTAN) != 0u && road.kind < 5u);
}

@vertex
fn vs_walk(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Line {
  let at = spot.roads + i * 6u;
  let road = road_at(at, 0.0);
  var reach = select(-1e6, road.half + pavement_of(road) + spot.texel, pavement_of(road) > 0.0);
  if (road.flags & EUROPE) != 0u {
    let way = way_at(at);
    let wide = select(walk_of(way.kind), 14.0, way.ring);
    reach = select(-1e6, road.half + wide + spot.texel, wide > 0.0);
  }
  return line(v, at, reach, reach, reach);
}
@fragment
fn fs_walk(in: Line) -> Paint {
  let road = road_at(in.piece, in.q.x);
  if (road.flags & EUROPE) != 0u {
    return europe_walk(in, road);
  }
  let wide = pavement_of(road);
  let d = off(in) - road.half;
  if d > wide + spot.texel || d < -0.5 - spot.texel {
    return Paint(vec4f(0.0), vec4f(0.0));
  }
  var c = slabs(in.p, 1.52);
  var soft = 0.5;
  if (road.flags & MANHATTAN) == 0u && road.kind == 6u {
    // A strip of grass with the street's trees.
    let strip = within(d, 0.35, 1.5) * step(0.3, chance(road, 5u));
    c = mix(c, lawn(in.p), strip);
    soft = mix(soft, 1.0, strip);
  } else {
    // Pits of the trees.
    let u = road.from_start;
    let pit = lines(u, 9.0, 1.4) * within(d, 0.6, 1.9);
    c = mix(c, vec3f(0.05, 0.04, 0.03), pit * 0.9);
  }
  c = mix(c, vec3f(0.33, 0.32, 0.3), within(d, 0.0, 0.18)); // the kerb
  return paint(c, 0.86, soft, band(in, road.half + wide));
}

fn drives(kind: u32) -> bool {
  return kind < 8u || kind > 10u;
}
@vertex
fn vs_road(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Line {
  let at = spot.roads + i * 6u;
  let road = road_at(at, 0.0);
  var reach = road.half + spot.texel + 0.5;
  if (road.flags & EUROPE) != 0u && (road.start > 0.0 || road.end > 0.0) {
    reach += 4.0; // rounded corners
  }
  return line(v, at, reach, reach, reach);
}
@fragment
fn fs_road(in: Line) -> Paint {
  let road = road_at(in.piece, in.q.x);
  if (road.flags & EUROPE) != 0u {
    return europe_road(in, road);
  }
  let cover = band(in, road.half);
  if cover <= 0.0 {
    return Paint(vec4f(0.0), vec4f(0.0));
  }
  switch road.kind {
    case 8u: {
      return paint(slabs(in.p, 1.2) * 1.05, 0.85, 0.45, cover);
    }
    case 9u: {
      let c = mix(asphalt(in.p, 1.0) * 1.5, slabs(in.p, 1.5) * 0.9, step(0.5, chance(road, 1u)));
      return paint(c, 0.9, 0.45, cover);
    }
    case 10u: {
      let rail = lines(abs(in.q.y) - 0.72, 100.0, 0.09);
      let sleeper = lines(in.q.x, 0.61, 0.24) * within(abs(in.q.y), -2.0, 1.3);
      var c = mix(ballast(in.p), vec3f(0.075, 0.058, 0.045), sleeper);
      c = mix(c, vec3f(0.24, 0.2, 0.17), rail);
      return paint(c, mix(0.95, 0.4, rail), 0.6, cover * (0.8 + 0.2 * grains(in.p, 1.0)));
    }
    case 11u: {
      return paint(asphalt(in.p, 0.85) * 1.15, 0.85, 0.1, cover);
    }
    case 12u: {
      return paint(asphalt(in.p, 1.0) * 1.2, 0.87, 0.1, cover);
    }
    default: {
      // Each block was paved in another year.
      let block = noise(in.p / 97.0 + 40.0);
      let age = saturate(0.55 * block + 0.6 * noise(in.p / 31.0) - 0.05 + f32(road.kind < 3u) * 0.35);
      return paint(asphalt(in.p, age), 0.88, 0.0, cover);
    }
  }
}

// ---- what is painted on roads ----

fn over(base: ptr<function, vec4f>, color: vec3f, a: f32) {
  let t = saturate(a);
  let sum = t + (*base).a * (1.0 - t);
  *base = vec4f((color * t + (*base).rgb * (*base).a * (1.0 - t)) / max(sum, 1e-4), sum);
}
const WHITE = vec3f(0.62, 0.61, 0.58);
const YELLOW = vec3f(0.6, 0.37, 0.05);

@fragment
fn fs_marks(in: Line) -> Paint {
  let road = road_at(in.piece, in.q.x);
  if (road.flags & EUROPE) != 0u {
    return europe_marks(in, road);
  }
  let u = road.from_start;
  let left = road.to_end;
  let v = select(in.q.y, -in.q.y, (road.flags & LEFT_HAND) != 0u);
  let white = (road.flags & ALL_WHITE) != 0u;
  let half = road.half;
  // Pieces of a bent road overlap: each paints its own part only.
  let own = within(in.q.x, 0.0, in.length) * within(v, -half, half);
  if own <= 0.0 {
    return Paint(vec4f(0.0), vec4f(0.0));
  }
  let one = (road.flags & ONE_WAY) != 0u;
  let town = (road.flags & MANHATTAN) != 0u;
  let worn = 0.45 + 0.55 * smoothstep(0.25, 0.6, grains(in.p, 1.1) * 0.6 + 0.4 * grains(in.p, 14.0));
  var c = vec4f(0.0);

  if road.kind == 11u {
    let stripe = lines(u, 60.0, 36.0) * within(v, -0.45, 0.45);
    let edge = within(abs(v), half - 1.9, half - 1.0);
    let end = min(u, left);
    let bars = within(end, 6.0, 51.0) * within(abs(v), 1.8, half - 3.0) * lines(v, 3.6, 1.8);
    let aim = within(end, 300.0, 345.0) * within(abs(v), 5.0, 13.0);
    let zone = (within(end, 150.0, 172.0) + within(end, 450.0, 472.0)) * within(abs(v), 5.0, 11.0)
      * lines(v, 3.0, 1.9);
    // Rubber where the wheels come down.
    let rubber = smoothstep(120.0, 300.0, end) * (1.0 - smoothstep(500.0, 900.0, end))
      * exp(-v * v / 40.0) * (0.55 + 0.4 * grains(vec2f(u * 0.03, v * 3.0), 1.0));
    over(&c, vec3f(0.025), rubber * 0.8);
    over(&c, WHITE, (stripe * step(60.0, end) + edge + bars + aim + zone) * worn);
    return paint(c.rgb, 0.7, 0.1, c.a * own);
  }
  if road.kind == 12u {
    over(&c, YELLOW, within(abs(v), -1.0, 0.16) * worn);
    over(&c, YELLOW * 0.8, within(abs(v), half - 1.0, half - 0.7) * worn);
    return paint(c.rgb, 0.7, 0.1, c.a * own);
  }

  let wide = road.kind < 6u;
  let highway = road.kind < 3u;
  let parks = !highway && half > 4.0;
  let rim = select(0.6, 2.4, parks);
  // Oil in the middle of the lanes, polish where wheels run.
  let lanes = max(round((half - rim) * 2.0 / 3.3), 1.0);
  let lane = (half - rim) * 2.0 / lanes;
  let q = (v + half - rim) / lane;
  let across = (fract(q) - 0.5) * lane;
  let driven = within(v, rim - half, half - rim) * (1.0 - smoothstep(0.8, 2.0, spot.texel));
  let near_end = 1.0 - smoothstep(0.0, 40.0, left - road.end);
  over(&c, vec3f(0.022), driven * exp(-across * across * 5.0) * (0.12 + 0.35 * near_end) * grains(in.p, 3.0) * 1.6);
  // Trenches of the gas and water works, closed in another black.
  if spot.texel < 1.0 && !highway {
    let cell = floor(vec2f(u / 17.0, q));
    let pick = hash2(vec2i(cell) + vec2i(i32(road.seed), 11));
    if pick > 0.72 {
      let at = fract(vec2f(u / 17.0, q)) * vec2f(17.0, lane);
      let size = vec2f(2.0 + 60.0 * (pick - 0.72), 1.1 + 5.0 * (pick - 0.72));
      let inside = within(at.x, 1.0, 1.0 + size.x) * within(at.y, 0.5, 0.5 + size.y);
      over(&c, vec3f(0.034 + 0.07 * hash2(vec2i(cell) + 91)) * (0.85 + 0.3 * grains(in.p, 0.4)), inside * 0.8);
    }
    let lid = hash2(vec2i(vec2f(floor(u / 23.0), f32(road.seed))));
    let spot_at = vec2f((floor(u / 23.0) + 0.2 + 0.6 * lid) * 23.0, (fract(lid * 7.0) - 0.5) * (half - 1.5));
    let d = distance(vec2f(u, v), spot_at);
    over(&c, vec3f(0.03, 0.028, 0.026), within(d, -1.0, 0.38) * 0.9);
    over(&c, vec3f(0.11), ring(d, 0.42, 0.07) * 0.8);
  }
  if spot.texel > 2.1 || road.kind == 7u {
    return paint(c.rgb, 0.8, 0.0, c.a * own);
  }

  let stops = !highway;
  let line_width = 0.13;
  // Where marks begin: behind the crossing and the stop line of a junction.
  let open_start = select(0.0, road.start + 6.0, road.start > 0.0);
  let open_end = select(0.0, road.end + 6.5, road.end > 0.0);
  let open = within(u, open_start, 1e6) * within(left, open_end, 1e6);
  let bus = town && road.kind == 3u && chance(road, 21u) > 0.45;
  let bikes = town && road.kind >= 3u && road.kind <= 4u && chance(road, 22u) > 0.55;
  if bus {
    let on = within(v, half - rim - lane, half - rim);
    over(&c, vec3f(0.19, 0.06, 0.045), on * open * (0.55 + 0.35 * worn));
  }
  if bikes {
    let on = within(v, -half + 0.4, -half + 2.2);
    over(&c, vec3f(0.055, 0.125, 0.075), on * open * (0.45 + 0.3 * worn));
    over(&c, WHITE, within(abs(v + half - 2.4), -1.0, 0.08) * open * worn);
  }
  if wide {
    var dash = 0.0;
    let at = round(q);
    if at > 0.5 && at < lanes - 0.5 {
      dash = within((q - at) * lane, -0.5 * line_width, 0.5 * line_width)
        * mix(lines(u, 12.0, 3.0), 1.0, near_end * step(left, open_end + 30.0) * f32(stops));
    }
    let middle = !one && abs(at * 2.0 - lanes) < 1.1;
    if one || !middle {
      over(&c, WHITE, dash * open * worn);
    }
    if !one {
      if white {
        over(&c, WHITE, within(abs(v), -1.0, 0.07) * mix(lines(u, 6.0, 4.0), 1.0, near_end) * open * worn);
      } else {
        over(&c, YELLOW, ring(abs(v), 0.16, 0.12) * open * worn);
      }
    }
    if parks && road.kind < 5u {
      over(&c, WHITE, within(abs(abs(v) - half + rim), -1.0, 0.05) * open * worn * 0.8);
    }
    if highway {
      over(&c, select(YELLOW, WHITE, white), within(v, -half + 0.7, -half + 0.88) * worn);
      over(&c, WHITE, within(v, half - 0.88, half - 0.7) * worn);
    }
  } else if !one && road.kind == 6u && !town && chance(road, 3u) > 0.75 {
    over(&c, select(YELLOW, WHITE, white), ring(abs(v), 0.16, 0.12) * open * worn);
  }
  if stops && (road.flags & PAVEMENT) != 0u {
    let bold = town || road.kind < 6u || chance(road, 9u) > 0.6;
    for (var side = 0; side < 2; side++) {
      let back = select(road.end, road.start, side == 0);
      if back <= 0.0 {
        continue;
      }
      let x = select(left, u, side == 0) - back;
      let inside = within(abs(v), -1.0, half - 0.4);
      if bold {
        over(&c, WHITE, within(x, 0.9, 4.1) * lines(v, 1.25, 0.6) * inside * worn);
      } else {
        over(&c, WHITE, (within(x, 0.9, 1.15) + within(x, 3.7, 3.95)) * inside * worn);
      }
      // One stops at the end of one's own way, on one's own side.
      let mine = select(within(-v, 0.0, half - rim + 1.0), within(v, 0.0, half - rim + 1.0), side == 1);
      if side == 1 || !one {
        over(&c, WHITE, within(x, 5.3, 5.75) * select(mine, inside, one) * worn);
      }
    }
    // Do not block the box.
    if town && road.kind == 3u && chance(road, 4u) > 0.4 {
      let hatch = max(lines(u + v, 2.8, 0.17), lines(u - v, 2.8, 0.17));
      let box = max(within(u, -20.0, road.start - 0.6), within(left, -20.0, road.end - 0.6));
      over(&c, WHITE, hatch * box * worn * 0.8);
    }
  }
  return paint(c.rgb, 0.75, 0.0, c.a * own);
}

// ---- sports and car parks ----

struct Pitch {
  @builtin(position) clip: vec4f,
  @location(0) p: vec2f,
  @location(1) q: vec2f, // metres along and across from the middle
  @location(2) @interpolate(flat) half: vec2f,
  @location(3) @interpolate(flat) kind: u32,
}
@vertex
fn vs_field(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Pitch {
  let at = spot.fields + i * 5u;
  let half = vec2f(f32(words[at + 1u] & 0xffffu), f32(words[at + 1u] >> 16u)) * 0.125;
  let dir = normalize(pair(words[at + 2u]));
  let kind = words[at + 3u];
  let ball = (kind & 0xffffu) == 4u;
  let corner = vec2f(f32((0x1au >> v) & 1u), f32((0x34u >> v) & 1u)) * 2.0 - 1.0;
  let q = corner * select(half, half * 2.2, ball);
  let p = place(words[at]) + dir * q.x + vec2f(-dir.y, dir.x) * q.y;
  return Pitch(on_page(p), p, q, half, kind);
}
fn frame(q: vec2f, half: vec2f, w: f32) -> f32 {
  let a = abs(q);
  return max(within(a.x, half.x - w, half.x) * within(a.y, -1.0, half.y),
    within(a.y, half.y - w, half.y) * within(a.x, -1.0, half.x));
}
@fragment
fn fs_field(in: Pitch) -> Paint {
  let a = abs(in.q);
  let seed = in.kind >> 16u;
  let inside = within(a.x, -1.0, in.half.x) * within(a.y, -1.0, in.half.y);
  let own = f32(seed & 255u) / 255.0;
  switch in.kind & 0xffffu {
    case 1u: {
      let court = vec2f(11.89, 5.49);
      let on = within(a.x, -1.0, court.x) * within(a.y, -1.0, court.y);
      let ground = mix(vec3f(0.035, 0.1, 0.075), vec3f(0.16, 0.075, 0.055), step(0.5, own));
      var c = mix(ground, vec3f(0.035, 0.085, 0.17), on * step(own, 0.75)) * (0.85 + 0.3 * grains(in.p, 3.0));
      var w = frame(in.q, court, 0.08) + frame(in.q, vec2f(court.x, 4.12), 0.06)
        + within(abs(a.x - 6.4), -1.0, 0.04) * within(a.y, -1.0, 4.12)
        + within(a.y, -1.0, 0.04) * within(a.x, -1.0, 6.4);
      c = mix(c, WHITE, saturate(w));
      c = mix(c, vec3f(0.03), within(a.x, -1.0, 0.07) * within(a.y, -1.0, 6.4) * 0.9);
      return paint(c, 0.8, 0.3, inside);
    }
    case 2u: {
      let court = min(in.half - 0.5, vec2f(14.0, 7.5));
      let ground = mix(vec3f(0.09, 0.095, 0.1), vec3f(0.04, 0.09, 0.075), step(0.45, own));
      let key = within(court.x - a.x, 0.0, 5.8) * within(a.y, -1.0, 2.45);
      var c = mix(ground, vec3f(0.2, 0.06, 0.05), key) * (0.85 + 0.3 * grains(in.p, 2.0));
      let basket = distance(a, vec2f(court.x - 1.6, 0.0));
      let w = frame(in.q, court, 0.07) + within(a.x, -1.0, 0.035) * within(a.y, -1.0, court.y)
        + ring(length(in.q), 1.8, 0.06) + ring(basket, 6.7, 0.06) * within(a.y, -1.0, court.y);
      return paint(mix(c, WHITE, saturate(w)), 0.8, 0.3, inside);
    }
    case 3u: {
      let court = in.half - 3.0;
      let stripe = mix(0.5, step(0.5, fract(in.q.x / 11.0)), 1.0 - smoothstep(2.0, 6.0, spot.texel));
      var c = lawn(in.p) * (0.9 + 0.4 * stripe) * vec3f(0.85, 1.15, 0.85);
      let goal = vec2f(court.x - a.x, a.y);
      let w = frame(in.q, court, 0.12) + within(a.x, -1.0, 0.06) * within(a.y, -1.0, court.y)
        + ring(length(in.q), 9.15, 0.12)
        + frame(vec2f(goal.x, goal.y), vec2f(16.5, 20.0), 0.12) * step(0.0, goal.x);
      c = mix(c, earth(in.p), 0.5 * exp(-dot(goal, goal) / 30.0));
      return paint(mix(c, WHITE, saturate(w) * 0.8), 0.93, 0.9, inside);
    }
    case 4u: { // the middle is the home plate
      let r = length(in.q);
      let base_line = in.half.x;
      let turned = vec2f(in.q.x - in.q.y, in.q.x + in.q.y) * 0.7071;
      let fair = saturate(min(turned.x, turned.y) / spot.texel + 0.5);
      let mound = distance(in.q, vec2f(base_line * 0.67, 0.0));
      let arc = distance(in.q, vec2f(base_line * 0.67, 0.0));
      let t = 0.5 * spot.texel + 0.4;
      var sand = (1.0 - smoothstep(base_line - t, base_line + t, arc)) * step(-3.0, min(turned.x, turned.y));
      let grass = within(turned.x, 2.5, base_line - 2.5) * within(turned.y, 2.5, base_line - 2.5)
        * smoothstep(2.4, 3.0, mound) * step(0.4, own);
      sand = max(sand * (1.0 - grass), 1.0 - smoothstep(4.0 - t, 4.0 + t, r));
      let foul = (within(turned.x, -0.05, 0.05) * within(turned.y, 0.0, base_line * 2.6)
        + within(turned.y, -0.05, 0.05) * within(turned.x, 0.0, base_line * 2.6)) * fair;
      let c = mix(vec3f(0.3, 0.19, 0.115) * (0.75 + 0.45 * grains(in.p, 4.0)), WHITE, saturate(foul));
      return paint(c, 0.95, 0.8, max(sand, foul * 0.7));
    }
    default: { // rows of bays, two and a lane
      let row = 17.0;
      let k = floor(in.q.y / row + 0.5);
      let y = in.q.y - k * row;
      let bays = within(abs(y), 3.0, 8.4);
      let stripe = max(lines(in.q.x, 2.7, 0.11), within(abs(abs(y) - 8.45), -1.0, 0.05)) * bays;
      let oil = bays * lines(in.q.x - 1.35, 2.7, 1.1) * 0.3 * (1.0 - smoothstep(0.8, 2.0, spot.texel));
      let c = asphalt(in.p, 0.55 + 0.4 * own) * (1.0 - oil * grains(in.p, 2.0));
      return paint(mix(c, WHITE, stripe * 0.75), 0.88, 0.1, inside);
    }
  }
}

// ---- along buildings and shores ----

const GARDEN = 10.0;
@vertex
fn vs_yard(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Line {
  let at = spot.walls + i * 3u;
  let kind = words[at + 2u] >> 16u;
  let reach = select(-1e6, GARDEN, kind < 2u);
  return line(v, at, reach, reach, reach);
}
// Marks where gardens are; they overlap many times, so they are painted afterwards, once.
@fragment
fn fs_yard(in: Line) -> Paint {
  let wavy = 1.5 * sin(in.p.x * 0.9) * sin(in.p.y * 1.1);
  if off(in) > GARDEN - 2.0 + wavy {
    discard;
  }
  return Paint(vec4f(0.0), vec4f(0.0));
}
@fragment
fn fs_gardens(in: Flat) -> Paint {
  return paint(yard(in.p), 0.93, 0.85, 1.0);
}

fn shade_reach(at: u32) -> f32 {
  return clamp(f32(words[at + 2u] & 0xffffu) * 0.03, 1.5, 9.0);
}
@vertex
fn vs_foot(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Line {
  let at = spot.walls + i * 3u;
  let reach = shade_reach(at);
  return line(v, at, reach, reach, reach);
}
// Blended by the darker one.
@fragment
fn fs_foot(in: Line) -> Paint {
  let d = off(in) / shade_reach(in.piece);
  let dirt = 0.1 * within(off(in), -1.0, 0.25);
  let open = 1.0 - (0.62 * exp(-3.2 * d) * (1.0 - d) + dirt);
  return Paint(vec4f(0.0), vec4f(1.0, 1.0, saturate(open), 1.0));
}

@vertex
fn vs_shore(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Line {
  return line(v, spot.shores + i * 3u, 5.0, 6.0, 0.6);
}
// The land's edge: stone or timber at a bulkhead, dark wet sand at a beach.
@fragment
fn fs_shore(in: Line) -> Paint {
  let kind = words[in.piece + 2u];
  let d = off(in);
  let inland = step(in.q.y, 0.3);
  if kind == 4u {
    let wet = 1.0 - smoothstep(1.0, 4.5, d + 1.5 * grains(in.p, 7.0));
    return paint(vec3f(0.21, 0.165, 0.115), 0.5, 0.9, wet * 0.85 * inland);
  }
  let edge = 1.0 - smoothstep(0.0, spot.texel, d - 0.55);
  let c = mix(vec3f(0.25, 0.24, 0.22), vec3f(0.14, 0.11, 0.085), f32(kind == 7u)) * (0.7 + 0.6 * grains(in.p, 1.3));
  return paint(c, 0.85, 0.45, edge * inland);
}

// How near the shore the water is, 0..1 over TIDE metres, in place of its roughness. Blended by the greater one.
const TIDE = 12.0;
@vertex
fn vs_tide(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Line {
  return line(v, spot.shores + i * 3u, TIDE, 0.0, TIDE);
}
@fragment
fn fs_tide(in: Line) -> Paint {
  return Paint(vec4f(0.0), vec4f(saturate(1.0 - off(in) / TIDE), 0.0, 0.0, 0.0));
}

// ---- street lamps: only the light they lay on the ground ----

const LAMPS = 32.0; // metres between two of them, on alternating sides
const POOL = 15.0;
@vertex
fn vs_lamps(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Line {
  let at = spot.roads + i * 6u;
  let road = road_at(at, 0.0);
  let lit = road.kind < 7u || road.kind == 8u;
  let reach = select(-1e6, road.half + POOL, lit);
  return line(v, at, min(reach, POOL), reach, reach);
}
// Blended by the brighter one.
@fragment
fn fs_lamps(in: Line) -> Paint {
  let road = road_at(in.piece, in.q.x);
  var light = 0.0;
  let first = floor(road.from_start / LAMPS);
  for (var k = -1.0; k < 2.5; k += 1.0) {
    let n = first + k;
    let at = vec2f((n + 0.5) * LAMPS, select(-1.0, 1.0, (i32(n) & 1) == 0) * (road.half - 0.8));
    let d = distance(vec2f(road.from_start, in.q.y), at) / POOL;
    let one = pow(1.0 + 9.0 * d * d, -1.5) * saturate(1.0 - d * d);
    light = max(light, one * (0.8 + 0.4 * hash2(vec2i(i32(n), i32(road.seed)))));
  }
  let mean = 0.22 * (1.0 - smoothstep(road.half, road.half + POOL, abs(in.q.y)));
  light = mix(light, mean, smoothstep(6.0, 16.0, spot.texel));
  return Paint(vec4f(0.0), vec4f(0.0, 0.0, 0.0, saturate(light * 0.95)));
}
