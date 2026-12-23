// The nearest (reversed: largest) depth of every block of the dynamic atlas, then of each block and
// its neighbours, so that one load tells a shadow lookup whether anything can be in its way.
// Neighbours across a tile's edge only make it more careful.
@group(0) @binding(0) var atlas: texture_depth_2d;
@group(0) @binding(1) var point: sampler;
@group(0) @binding(2) var blocks: texture_2d<f32>;
@group(0) @binding(3) var target_map: texture_storage_2d<r32float, write>;

@compute @workgroup_size(8, 8)
fn reduce(@builtin(global_invocation_id) id: vec3u) {
  let texel = 1.0 / vec2f(textureDimensions(atlas));
  var nearest = 0.0;
  // A gather reads four texels, so 8 x 8 of them read a block of 16.
  for (var y = 0u; y < 8u; y++) {
    for (var x = 0u; x < 8u; x++) {
      let at = vec2f(id.xy * 16u + 2u * vec2u(x, y) + 1u) * texel;
      let four = textureGather(atlas, point, at);
      nearest = max(nearest, max(max(four.x, four.y), max(four.z, four.w)));
    }
  }
  textureStore(target_map, id.xy, vec4f(nearest));
}

@compute @workgroup_size(8, 8)
fn dilate(@builtin(global_invocation_id) id: vec3u) {
  let last = vec2i(textureDimensions(blocks)) - 1;
  var nearest = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let at = clamp(vec2i(id.xy) + vec2i(x, y), vec2i(0), last);
      nearest = max(nearest, textureLoad(blocks, at, 0).r);
    }
  }
  textureStore(target_map, id.xy, vec4f(nearest));
}
