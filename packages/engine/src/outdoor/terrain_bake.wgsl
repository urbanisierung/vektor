// Fills `ground_map` (land.wgsl) from the heights, the cover and the water, then its mips. After
// terrain_shade.wgsl up to its first fragment inputs: it paints with the same colours.
@group(2) @binding(0) var cover: texture_2d<u32>;
@group(2) @binding(1) var water: texture_2d<f32>; // metres over the ground, DRY for none
@group(2) @binding(2) var finer: texture_2d_array<f32>;

struct Baked {
  @location(0) shape: vec4f,
  @location(1) colour: vec4f,
}
@vertex
fn vs_bake(@builtin(vertex_index) i: u32) -> Fullscreen {
  return fullscreen(i);
}
@fragment
fn fs_bake(@builtin(position) position: vec4f) -> Baked {
  let e = i32(land.map_step);
  let at = vec2i(position.xy) * e;
  let last = i32(land.side) - 1;
  let h = array<f32, 4>(
    textureLoad(ground_heights, vec2i(max(at.x - e, 0), at.y), 0).r,
    textureLoad(ground_heights, vec2i(min(at.x + e, last), at.y), 0).r,
    textureLoad(ground_heights, vec2i(at.x, max(at.y - e, 0)), 0).r,
    textureLoad(ground_heights, vec2i(at.x, min(at.y + e, last)), 0).r,
  );
  let n = normalize(vec3f(h[0] - h[1], 2.0 * land.spacing * f32(e), h[2] - h[3]));
  let p = ground_sample(vec2u(at));
  // Softened over the neighbours, as the borders are up close.
  var colour = vec4f(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let near = clamp(at + vec2i(x, y) * e, vec2i(0), vec2i(last));
      choose(textureLoad(cover, near, 0).r);
      var mean = vec4f(material.base, material.roughness);
      if material.layer >= 0.0 {
        let end = textureNumLevels(albedo_map) - 1u;
        mean *= vec4f(textureLoad(albedo_map, vec2u(0u), i32(material.layer), end).rgb,
          textureLoad(surface_map, vec2u(0u), i32(material.layer), end).b);
      }
      colour += mean / 9.0;
    }
  }
  return Baked(
    vec4f(n.x, n.z, textureLoad(water, min(at, vec2i(textureDimensions(water)) - 1), 0).r, f32(textureLoad(cover, at, 0).r)),
    vec4f(colour.rgb * weathered(p, n.y), colour.a),
  );
}

@fragment
fn fs_mip(@builtin(position) position: vec4f) -> Baked {
  let uv = position.xy * 2.0;
  let size = vec2f(textureDimensions(finer));
  return Baked(
    textureSampleLevel(finer, linear_clamp, uv / size, 0, 0.0),
    textureSampleLevel(finer, linear_clamp, uv / size, 1, 0.0),
  );
}
