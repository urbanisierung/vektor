// Bloom pyramid: 13-tap downsample (Jimenez), 3x3 tent upsample mixed level by level.
@group(1) @binding(0) var source: texture_2d<f32>;
@group(1) @binding(1) var out: texture_storage_2d<rgba16float, write>;
// Upsampling only: the downsampled picture of the level being written.
@group(1) @binding(2) var level: texture_2d<f32>;

// Karis average on the way from the full picture, against flickering highlights.
override first: bool = false;

const SPREAD = 0.6;

fn tap(uv: vec2f, x: f32, y: f32) -> vec3f {
  let texel = 1.0 / vec2f(textureDimensions(source));
  let color = textureSampleLevel(source, linear_clamp, uv + vec2f(x, y) * texel, 0.0).rgb;
  return min(max(color, vec3f(0.0)), vec3f(64000.0));
}

fn weighted(box: vec3f, weight: f32) -> vec4f {
  var w = weight;
  if first {
    w /= 1.0 + dot(box, vec3f(0.2126, 0.7152, 0.0722));
  }
  return vec4f(box * w, w);
}

@compute @workgroup_size(8, 8)
fn down(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
  let a = tap(uv, -2.0, -2.0);
  let b = tap(uv, 0.0, -2.0);
  let c = tap(uv, 2.0, -2.0);
  let d = tap(uv, -2.0, 0.0);
  let e = tap(uv, 0.0, 0.0);
  let f = tap(uv, 2.0, 0.0);
  let gg = tap(uv, -2.0, 2.0);
  let h = tap(uv, 0.0, 2.0);
  let i = tap(uv, 2.0, 2.0);
  let inner = tap(uv, -1.0, -1.0) + tap(uv, 1.0, -1.0) + tap(uv, -1.0, 1.0) + tap(uv, 1.0, 1.0);
  let sum = weighted(inner * 0.25, 0.5)
    + weighted((a + b + d + e) * 0.25, 0.125)
    + weighted((b + c + e + f) * 0.25, 0.125)
    + weighted((d + e + gg + h) * 0.25, 0.125)
    + weighted((e + f + h + i) * 0.25, 0.125);
  textureStore(out, id.xy, vec4f(sum.rgb / sum.a, 1.0));
}

@compute @workgroup_size(8, 8)
fn up(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
  var tent = tap(uv, 0.0, 0.0) * 4.0;
  tent += (tap(uv, -1.0, 0.0) + tap(uv, 1.0, 0.0) + tap(uv, 0.0, -1.0) + tap(uv, 0.0, 1.0)) * 2.0;
  tent += tap(uv, -1.0, -1.0) + tap(uv, 1.0, -1.0) + tap(uv, -1.0, 1.0) + tap(uv, 1.0, 1.0);
  let own = textureLoad(level, id.xy, 0).rgb;
  textureStore(out, id.xy, vec4f(mix(own, tent / 16.0, SPREAD), 1.0));
}
