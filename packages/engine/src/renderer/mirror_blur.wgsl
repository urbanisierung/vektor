// One level of the mirror image from the one above: five soft taps, so that wide lobes show no boxes.
@group(0) @binding(0) var above: texture_2d<f32>;
@group(0) @binding(1) var out: texture_storage_2d<rgba16float, write>;
@group(0) @binding(2) var linear: sampler;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
  let step = 1.0 / vec2f(textureDimensions(above));
  var sum = 4.0 * textureSampleLevel(above, linear, uv, 0.0);
  for (var i = 0u; i < 4u; i++) {
    let side = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
    sum += textureSampleLevel(above, linear, uv + side * step, 0.0);
  }
  textureStore(out, id.xy, sum / 8.0);
}
