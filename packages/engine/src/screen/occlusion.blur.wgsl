// Averages the occlusion over one period of its noise, within a surface. Half resolution.
@group(1) @binding(0) var normal_map: texture_2d<f32>;
@group(1) @binding(1) var half_map: texture_2d<u32>;
@group(1) @binding(2) var out: texture_storage_2d<r32uint, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(out)) {
    return;
  }
  let own = unpack2x16float(textureLoad(half_map, id.xy, 0).r);
  if own.g <= 0.0 {
    textureStore(out, id.xy, pack_occlusion(1.0, 0.0));
    return;
  }
  let full = vec2i(textureDimensions(normal_map)) - 1;
  let last = vec2i(textureDimensions(half_map)) - 1;
  let pixel = min(vec2i(id.xy) * 2, full);
  let center = view_position((vec2f(pixel) + 0.5) / g.resolution, g.near / own.g);
  let world_n = textureLoad(normal_map, pixel, 0).xyz;
  let n = (g.view * vec4f(world_n, 0.0)).xyz;
  var sum = own.r;
  var total = 1.0;
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let q = vec2i(id.xy) + vec2i(x, y);
      if (x == 0 && y == 0) || any(q < vec2i(0)) || any(q > last) {
        continue;
      }
      let value = unpack2x16float(textureLoad(half_map, q, 0).r);
      if value.g <= 0.0 {
        continue;
      }
      let at = min(q * 2, full);
      let other = view_position((vec2f(at) + 0.5) / g.resolution, g.near / value.g);
      let plane = abs(dot(other - center, n)) / (-center.z * 0.006 + 0.01);
      let facing = pow(max(dot(textureLoad(normal_map, at, 0).xyz, world_n), 0.0), 8.0);
      // Half weight at the ends makes five taps a box of exactly four.
      let box = select(1.0, 0.5, abs(x) == 2) * select(1.0, 0.5, abs(y) == 2);
      let w = box * exp(-plane * plane) * facing;
      sum += w * value.r;
      total += w;
    }
  }
  textureStore(out, id.xy, pack_occlusion(sum / total, own.g));
}
