// The ground's prepass.
@vertex
fn vs_prepass(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  var out = vary(pull(vertex, instance));
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}

struct Prepass {
  @location(0) normal: vec4f,
  @location(1) velocity: vec2f,
}
@fragment
fn fs_prepass(in: Varying) -> Prepass {
  let s = surface(in);
  var velocity = vec2f(0.0);
  if in.previous_clip.w > 0.0 {
    let previous = in.previous_clip.xy / in.previous_clip.w * vec2f(0.5, -0.5) + 0.5;
    velocity = in.clip.xy / g.resolution - g.jitter - previous;
  }
  return Prepass(vec4f(s.normal, s.roughness), velocity);
}
