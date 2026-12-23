// The ground in the sun's maps, see sun.wgsl.
@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32)
  -> @builtin(position) vec4f {
  let p = vec4f(ground_vertex(vertex, instance).position, 1.0);
  let rows = land_view.matrix;
  return vec4f(dot(rows[0], p), dot(rows[1], p), min(dot(rows[2], p), 1.0), 1.0);
}
