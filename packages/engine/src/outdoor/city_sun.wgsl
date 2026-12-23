// The buildings in the sun's maps, see sun.wgsl.
struct SunView {
  x: vec4f,
  y: vec4f,
  depth: vec4f,
}
@group(2) @binding(0) var<uniform> sun_view: SunView;
fn place(at: vec3f) -> vec4f {
  let p = vec4f(at, 1.0);
  return vec4f(dot(sun_view.x, p), dot(sun_view.y, p), min(dot(sun_view.depth, p), 1.0), 1.0);
}
@vertex
fn vs_wall(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32)
  -> @builtin(position) vec4f {
  return place(wall_vertex(vertex, instance).position);
}
@vertex
fn vs_roof(@builtin(vertex_index) vertex: u32) -> @builtin(position) vec4f {
  return place(roof_vertex(vertex).position);
}
