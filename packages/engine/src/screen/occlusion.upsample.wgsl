// Depth- and normal-aware blur of the half-res occlusion up to full resolution.
@group(1) @binding(0) var depth_map: texture_depth_2d;
@group(1) @binding(1) var normal_map: texture_2d<f32>;
@group(1) @binding(2) var half_map: texture_2d<f32>;
@group(1) @binding(3) var out: texture_storage_2d<rgba8unorm, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(out)) {
    return;
  }
  let depth = textureLoad(depth_map, id.xy, 0);
  if depth <= 0.0 {
    textureStore(out, id.xy, vec4f(0.0));
    return;
  }
  let center = view_position((vec2f(id.xy) + 0.5) / g.resolution, depth);
  let world_n = textureLoad(normal_map, id.xy, 0).xyz;
  let n = (g.view * vec4f(world_n, 0.0)).xyz;
  let last = vec2i(textureDimensions(half_map)) - 1;
  let base = vec2i(id.xy / 2u);
  var sum = 0.0;
  var total = 0.0;
  for (var y = -1; y <= 2; y++) {
    for (var x = -1; x <= 2; x++) {
      let q = clamp(base + vec2i(x, y), vec2i(0), last);
      let value = textureLoad(half_map, q, 0).rg;
      if value.g <= 0.0 {
        continue;
      }
      let pixel = min(q * 2, vec2i(textureDimensions(depth_map)) - 1);
      let other = view_position((vec2f(pixel) + 0.5) / g.resolution, g.near / value.g);
      let off = vec2f(pixel) - vec2f(id.xy);
      let plane = abs(dot(other - center, n)) / (-center.z * 0.006 + 0.01);
      let facing = pow(max(dot(textureLoad(normal_map, pixel, 0).xyz, world_n), 0.0), 8.0);
      let w = exp(-dot(off, off) / 18.0 - plane * plane) * facing + 1e-6 * exp(-abs(other.z - center.z));
      sum += w * value.r;
      total += w;
    }
  }
  let visibility = select(1.0, sum / total, total > 0.0);
  textureStore(out, id.xy, vec4f(1.0 - visibility, 0.0, 0.0, 1.0));
}
