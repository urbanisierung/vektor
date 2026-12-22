// Needs `enable clip_distances`: the hardware keeps each view inside its tile, no fragment stage.
struct Clipped {
  @builtin(position) position: vec4f,
  @builtin(clip_distances) inside: array<f32, 4>,
}

@vertex
fn vs_clipped(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Clipped {
  let c = caster(vertex, instance);
  let p = c.local;
  return Clipped(
    select(vec4f(0.0), tile_position(shadow_views[c.view].tile, p), c.valid),
    array(p.w + p.x, p.w - p.x, p.w - p.y, p.w + p.y),
  );
}
