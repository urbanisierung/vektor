// Lays the fog over the opaque picture; the blend state does color * (1 - a) + rgb.
@group(1) @binding(0) var depth_map: texture_depth_2d;
@group(1) @binding(1) var volume: texture_3d<f32>;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return fullscreen(i).position;
}

@fragment
fn fs(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let depth = textureLoad(depth_map, vec2u(position.xy), 0);
  var distance = fog_far();
  if depth > 0.0 {
    distance = min(view_distance(depth), distance);
  }
  // Interleaved gradient noise moves the lookup within a froxel, which hides the grid under TAA.
  var shift = vec2f(0.0);
  if TAA {
    let p = position.xy + 5.588238 * f32(g.frame % 64u);
    let noise = fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
    shift = (vec2f(noise, fract(noise * 7.13)) - 0.5) * 0.35 / vec2f(textureDimensions(volume).xy);
  }
  return fog_at(volume, position.xy / g.resolution + shift, distance);
}
