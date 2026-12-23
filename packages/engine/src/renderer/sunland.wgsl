// Shade over a whole land, for what lies beyond the shadow maps. In a wide world this rgba16float array
// takes the place of the glass in `sun_sheets`:
// layer 0: columns run towards the sun, see `land_shadow` in daylight.wgsl. Per texel the height below which
//   nothing of the sun is seen, and the height above which all of it is.
// layer 1: x and z over the terrain, its first sample at 0 and its last at 1: height of the ground with
//   what stands on it, height of the ground.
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
}
@group(1) @binding(0) var<uniform> params: Params;
@group(1) @binding(1) var ground: texture_2d<f32>;
@group(1) @binding(2) var tops: texture_depth_2d; // the casters seen from above, 1 highest
@group(1) @binding(3) var both: texture_2d<f32>; // layer 1
@group(1) @binding(4) var smooth_clamp: sampler;
@group(1) @binding(5) var out: texture_storage_2d<rgba16float, write>;

const NOTHING = -1000.0;

@compute @workgroup_size(8, 8)
fn stack(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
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
  textureStore(out, id.xy, vec4f(max(land, top), land, 0.0, 0.0));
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
  var dark = NOTHING;
  var lit = NOTHING;
  for (var i = side; i > 0u; i--) {
    let column = i - 1u;
    let xz = row + params.axis * ((f32(column) + 0.5) * texel - 0.5 * params.size);
    dark -= texel * params.rise_dark;
    lit -= texel * params.rise_lit;
    // Before the texel's own height: nothing shades itself.
    textureStore(out, vec2u(column, id.x), vec4f(dark, max(lit, dark), 0.0, 0.0));
    let uv = (xz - params.origin) / extent;
    if all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0)) {
      let height = textureSampleLevel(both, smooth_clamp, uv, 0.0).r;
      dark = max(dark, height);
      lit = max(lit, height);
    }
  }
}
