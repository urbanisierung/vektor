@group(1) @binding(3) var<storage, read> previous_transforms: array<mat4x4f>;

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) normal: vec3f,
  @location(1) previous_clip: vec4f,
}

@vertex
fn vs(in: VertexInput) -> Varying {
  let index = instances[in.instance];
  let m = transforms[index];
  let before = world_position(previous_transforms[index], in.position);
  return Varying(
    clip_position(world_position(m, in.position)),
    cofactor(m) * in.normal,
    g.prev_view_proj * before,
  );
}

struct Surface {
  @location(0) normal: vec4f,
  @location(1) velocity: vec2f,
}

@fragment
fn fs(in: Varying) -> Surface {
  let n = normalize(in.normal);
  var velocity = vec2f(0.0);
  // Not in front of last frame's camera (or not drawn then, an all-zero matrix): no motion known.
  if in.previous_clip.w > 0.0 {
    let previous = in.previous_clip.xy / in.previous_clip.w * vec2f(0.5, -0.5) + 0.5;
    velocity = in.clip.xy / g.resolution - g.jitter - previous;
  }
  return Surface(vec4f(n, surface_roughness(wetness(n))), velocity);
}
