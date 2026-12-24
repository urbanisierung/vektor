// The buildings' passes.
@vertex
fn vs_city(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  var out = vary(city_vertex(vertex, instance));
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}
