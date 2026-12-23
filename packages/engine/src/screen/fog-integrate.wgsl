// Front to back along each column: what `fog_at` reads, the fog up to the far edge of every slice.
@group(1) @binding(0) var froxels: texture_3d<f32>;
@group(1) @binding(1) var out_volume: texture_storage_3d<rgba16float, write>;

@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out_volume);
  if any(id.xy >= size.xy) {
    return;
  }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size.xy) + g.jitter;
  // Metres along the pixel's ray per metre along the view axis.
  let stretch = distance(world_from_depth(uv, g.near), g.camera);
  var light = vec3f(0.0);
  var transmittance = 1.0;
  var near_edge = 0.0;
  for (var z = 0u; z < size.z; z++) {
    let far_edge = FOG_NEAR * pow(fog_far() / FOG_NEAR, f32(z + 1u) / f32(size.z));
    let froxel = textureLoad(froxels, vec3u(id.xy, z), 0);
    let sigma = max(froxel.a, 1e-6);
    let through = exp(-sigma * (far_edge - near_edge) * stretch);
    light += transmittance * froxel.rgb * (1.0 - through) / sigma;
    transmittance *= through;
    near_edge = far_edge;
    textureStore(out_volume, vec3u(id.xy, z), vec4f(light, 1.0 - transmittance));
  }
}
