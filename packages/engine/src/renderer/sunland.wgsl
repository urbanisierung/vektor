// Shade over a whole land, for what lies beyond the shadow maps. In a wide world this rgba16float array
// takes the place of the glass in `sun_sheets`:
// layer 0: columns run towards the sun, see `land_shadow` in daylight.wgsl. Per texel the height below which
//   nothing of the sun is seen, and the height above which all of it is; then both for the bare ground.
// layer 1: x and z over the terrain, its first sample at 0 and its last at 1: `land_sample` in daylight.wgsl.
struct Params {
  centre: vec2f,
  axis: vec2f, // level, towards the sun
  size: f32, // metres a side of layer 0
  rise_dark: f32, // tangents of the elevation of the sun's upper and lower limb
  rise_lit: f32,
  spacing: f32, // of the terrain
  origin: vec2f, // the terrain's first sample
  low: f32, // of the picture from above, metres
  range: f32,
  side: f32, // texels a side of `both`
}
@group(1) @binding(0) var<uniform> params: Params;
@group(1) @binding(1) var ground: texture_2d<f32>;
@group(1) @binding(2) var tops: texture_depth_2d; // the casters seen from above, 1 highest
@group(1) @binding(3) var both: texture_2d<f32>; // height of the ground with what stands on it, height of the ground
@group(1) @binding(4) var smooth_clamp: sampler;
@group(1) @binding(5) var out: texture_storage_2d<rgba16float, write>;
@group(1) @binding(6) var calm: texture_2d<f32>; // from `settle`
@group(1) @binding(7) var clouds: texture_2d<f32>; // from sky.wgsl, 0 before it has been written

const NOTHING = -1000.0;

// A draw over `both`, which two channels hold: a compute pass could only write four.
@vertex
fn vs_stack(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let uv = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
}

@fragment
fn stack(@builtin(position) position: vec4f) -> @location(0) vec2f {
  // Square, as big as the heights seen from above are sampled for.
  let uv = position.xy / f32(params.side);
  let last = textureDimensions(ground) - 1u;
  let at = uv * vec2f(last);
  let base = min(vec2u(at), last - 1u);
  let f = at - vec2f(base);
  let land = mix(
    mix(textureLoad(ground, base, 0).r, textureLoad(ground, base + vec2u(1u, 0u), 0).r, f.x),
    mix(textureLoad(ground, base + vec2u(0u, 1u), 0).r, textureLoad(ground, base + 1u, 0).r, f.x),
    f.y,
  );
  let top_size = textureDimensions(tops);
  let depth = textureLoad(tops, min(vec2u(uv * vec2f(top_size)), top_size - 1u), 0);
  let top = select(NOTHING, params.low + depth * params.range, depth > 0.0);
  return vec2f(max(land, top), land);
}

// One row per invocation, from the sun's side: what rises highest over the line of sight so far.
@compute @workgroup_size(64)
fn sweep(@builtin(global_invocation_id) id: vec3u) {
  let side = textureDimensions(out).x;
  if id.x >= side {
    return;
  }
  let texel = params.size / f32(side);
  let across = vec2f(-params.axis.y, params.axis.x);
  let extent = f32(textureDimensions(ground).x - 1u) * params.spacing;
  let row = params.centre + across * ((f32(id.x) + 0.5) * texel - 0.5 * params.size);
  let rise = vec4f(params.rise_dark, params.rise_lit, params.rise_dark, params.rise_lit);
  var line = vec4f(NOTHING);
  for (var i = side; i > 0u; i--) {
    let column = i - 1u;
    let xz = row + params.axis * ((f32(column) + 0.5) * texel - 0.5 * params.size);
    line -= texel * rise;
    // Before the texel's own height: nothing shades itself.
    textureStore(out, vec2u(column, id.x), line);
    let uv = (xz - params.origin) / extent;
    if all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0)) {
      line = max(line, textureSampleLevel(both, smooth_clamp, uv, 0.0).rrgg);
    }
  }
}

// Metres that a coarse look around the ground takes in.
const AROUND = 9.0;
const WAYS = 12u;

// Mean height of what stands around, height of the ground, part of the sky seen from there.
@compute @workgroup_size(8, 8)
fn settle(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let extent = f32(textureDimensions(ground).x - 1u) * params.spacing;
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
  let floor_height = textureSampleLevel(both, smooth_clamp, uv, 0.0).g;
  var cover = 0.0;
  for (var i = 0u; i < 16u; i++) {
    let r = sqrt((f32(i) + 0.5) / 16.0) * AROUND / extent;
    let a = 2.39996323 * f32(i);
    let here = textureSampleLevel(both, smooth_clamp, uv + r * vec2f(cos(a), sin(a)), 0.0);
    cover += max(here.r - here.g, 0.0) / 16.0;
  }
  var open = 0.0;
  for (var way = 0u; way < WAYS; way++) {
    let a = (f32(way) + 0.5) / f32(WAYS) * 6.2831853;
    let dir = vec2f(cos(a), sin(a));
    var land = 0.0; // tangents of what is seen highest
    var trees = 0.0;
    var d = 5.0;
    for (var i = 0; i < 9; i++) {
      let there = textureSampleLevel(both, smooth_clamp, uv + dir * d / extent, 0.0);
      land = max(land, (there.g - floor_height - 1.0) / d);
      trees = max(trees, (there.r - floor_height - 1.0) / d);
      d *= 1.65;
    }
    let shut_land = land * land / (1.0 + land * land);
    let shut = trees * trees / (1.0 + trees * trees);
    // Between the leaves some sky is left.
    open += (1.0 - mix(shut_land, shut, 0.75)) / f32(WAYS);
  }
  open *= 1.0 - 0.6 * saturate(cover / 9.0);
  textureStore(out, id.xy, vec4f(floor_height + cover, floor_height, open, 0.0));
}

@compute @workgroup_size(8, 8)
fn finish(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
  let still = textureSampleLevel(calm, smooth_clamp, uv, 0.0);
  let cloud = textureSampleLevel(clouds, smooth_clamp, uv, 0.0).r;
  textureStore(out, id.xy, vec4f(still.rg, select(cloud, 1.0, cloud == 0.0), still.b));
}
