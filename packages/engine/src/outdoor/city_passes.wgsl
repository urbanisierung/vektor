// The buildings' passes.
@vertex
fn vs_wall(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  return before_now(vary(wall_vertex(vertex, instance)));
}
@vertex
fn vs_roof(@builtin(vertex_index) vertex: u32) -> Varying {
  return before_now(vary(roof_vertex(vertex)));
}
fn before_now(in: Varying) -> Varying {
  var out = in;
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}
