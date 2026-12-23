// Farthest depth (the smallest, reversed) of the source texels each texel covers: 2x2, and whatever
// is left of the source for the last row and column.
@group(1) @binding(1) var out: texture_storage_2d<r32float, write>;

@compute @workgroup_size(8, 8)
fn cs(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let source_size = textureDimensions(source);
  let first = id.xy * 2u;
  let last = select(min(first + 1u, source_size - 1u), source_size - 1u, id.xy == size - 1u);
  var farthest = 1.0;
  for (var y = first.y; y <= last.y; y++) {
    for (var x = first.x; x <= last.x; x++) {
      farthest = min(farthest, load(vec2u(x, y)));
    }
  }
  textureStore(out, id.xy, vec4f(farthest, 0.0, 0.0, 0.0));
}
