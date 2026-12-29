// Shade over a city for a flight (suncity.ts). In place of sunland.wgsl's this rgba16float array is in `sun_sheets`:
// layer 0: the whole land, columns run towards the sun, see `sheet_shadow` in daylight.wgsl. Per texel the height
//   below which nothing of the sun is seen, and the height above which all of it is; then both for the bare ground.
// layer 1, upper left quarter: the whole land, x and z: mean height of what stands around, height of the ground, how
//   much of the sky the ground sees. Upper right quarter: what the clouds let through (clouds.ts).
// layer 2: as layer 0, finer, for a square around the camera.
// layer 3: as the first quarter of layer 1, for a square around the camera; its texels wrap around.
struct Params {
  centre: vec2f, // of the square that is written
  axis: vec2f, // level, towards the sun
  size: f32, // metres a side of the square that is written
  rise_dark: f32, // tangents of the elevation of the sun's upper and lower limb
  rise_lit: f32,
  reach: f32, // metres a side of the square `tops` and `both` hold, around the same centre
  origin: vec2f, // the terrain's first sample
  extent: f32, // metres a side of the terrain
  low: f32, // of the picture from above, metres
  range: f32,
  first: f32, // metres from a place to where its look at the sky begins
  band: f32, // first row to write
  texels: f32, // a side of the square that is written
  wraps: f32, // whether its texels stand still in the world, those that fall out on one side coming in on the other
}
@group(1) @binding(0) var<uniform> params: Params;
@group(1) @binding(1) var ground: texture_2d<f32>;
@group(1) @binding(2) var tops: texture_depth_2d; // what stands there seen from above, 1 highest
@group(1) @binding(3) var both: texture_2d<f32>; // height of the ground with what stands on it, height of the ground
@group(1) @binding(4) var smooth_clamp: sampler;
@group(1) @binding(5) var out: texture_storage_2d<rgba16float, write>;

const NOTHING = -1000.0;

fn land_height(xz: vec2f) -> f32 {
  let last = textureDimensions(ground) - 1u;
  let at = saturate((xz - params.origin) / params.extent) * vec2f(last);
  let base = min(vec2u(at), last - 1u);
  let f = at - vec2f(base);
  return mix(
    mix(textureLoad(ground, base, 0).r, textureLoad(ground, base + vec2u(1u, 0u), 0).r, f.x),
    mix(textureLoad(ground, base + vec2u(0u, 1u), 0).r, textureLoad(ground, base + 1u, 0).r, f.x),
    f.y,
  );
}

@compute @workgroup_size(8, 8)
fn stack(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
  let land = land_height(params.centre + (uv - 0.5) * params.reach);
  let depth = textureLoad(tops, id.xy, 0);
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
  let row = across * ((f32(id.x) + 0.5) * texel - 0.5 * params.size);
  let rise = vec4f(params.rise_dark, params.rise_lit, params.rise_dark, params.rise_lit);
  var line = vec4f(NOTHING);
  // From beyond the square, as far as the heights reach.
  let more = u32(0.5 * (params.reach - params.size) / texel);
  for (var i = side + more; i > 0u; i--) {
    let column = i - 1u;
    let uv = (row + params.axis * ((f32(column) + 0.5) * texel - 0.5 * params.size)) / params.reach + 0.5;
    line -= texel * rise;
    // Before the texel's own height: nothing shades itself.
    if column < side {
      // Half floats know heights over 1000 m to one metre, over 2000 to two, over 4000 to four: a wide edge hides the steps.
      let coarse = smoothstep(vec4f(600.0), vec4f(1000.0), line) + smoothstep(vec4f(1800.0), vec4f(2050.0), line)
        + 2.0 * smoothstep(vec4f(3700.0), vec4f(4100.0), line);
      textureStore(out, vec2u(column, id.x), line - coarse * vec4f(6.0, 1.5, 6.0, 1.5));
    }
    if all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0)) {
      line = max(line, textureSampleLevel(both, smooth_clamp, uv, 0.0).rrgg);
    }
  }
}

const WAYS = 12u;
const LOOKS = 7;

@compute @workgroup_size(8, 8)
fn canyons(@builtin(global_invocation_id) id: vec3u) {
  let at = vec2u(id.x, id.y + u32(params.band));
  if any(at >= vec2u(u32(params.texels))) {
    return;
  }
  var off = ((vec2f(at) + 0.5) / params.texels - 0.5) * params.size; // from the centre
  if params.wraps > 0.0 {
    let world = off + 0.5 * params.size;
    off = world + params.size * round((params.centre - world) / params.size) - params.centre;
  }
  let uv = 0.5 + off / params.reach;
  let floor_height = textureSampleLevel(both, smooth_clamp, uv, 0.0).g;
  var open = 0.0;
  var tall = 0.0;
  var count = 0.0;
  for (var way = 0u; way < WAYS; way++) {
    let a = (f32(way) + 0.5) / f32(WAYS) * 6.2831853;
    let dir = vec2f(cos(a), sin(a)) / params.reach;
    var steepest = 0.0; // tangent of what is seen highest
    var d = params.first;
    for (var i = 0; i < LOOKS; i++) {
      let above = textureSampleLevel(both, smooth_clamp, uv + dir * d, 0.0).r - floor_height;
      steepest = max(steepest, above / d);
      if i < 4 && above > 2.5 {
        tall += above;
        count += 1.0;
      }
      d *= 1.6;
    }
    open += 1.0 / (1.0 + steepest * steepest) / f32(WAYS);
  }
  let around = tall / max(count, 1.0);
  textureStore(out, at, vec4f(floor_height + around, floor_height, 0.0, open));
}
