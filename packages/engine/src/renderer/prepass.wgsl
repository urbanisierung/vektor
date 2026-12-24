@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  let in = pull(vertex, instance);
  var out = vary(in);
  let previous = transforms[in.transform + arrayLength(&transforms) / 2u];
  var before = in;
  // A skinned copy (geometry.ts) keeps where its vertices were: record word 11.
  let cluster = pieces[listed(instance) & 0xffffffu].x;
  let block = geometry[cluster + 11u];
  if block != 0u {
    let at = block + geometry[geometry[cluster + 8u] + select(0u, vertex, in.valid)] * 3u;
    before.position = bitcast<vec3f>(vec3u(geometry[at], geometry[at + 1u], geometry[at + 2u]));
  }
  out.previous_clip = g.prev_view_proj * widened(before, previous, piece_position(before, previous, last_time()));
  if any(precise_offset(previous) != vec3f(0.0)) {
    out.previous_clip = precise_clip(g.prev_view_proj, previous, in.position);
  }
  return out;
}

struct Prepass {
  @location(0) normal: vec4f,
  @location(1) velocity: vec2f,
}

@fragment
fn fs(in: Varying, @builtin(front_facing) front: bool) -> Prepass {
  if cut_discard && !cut_kept(
    albedo_map, material_sampler, in.uv, in.material, in.clip.xy, f32(g.frame % 64u),
  ) {
    discard;
  }
  material = materials[in.material & MATERIAL];
  let s = surface(two_sided(in, front, material.translucency));
  var velocity = vec2f(0.0);
  // Not in front of last frame's camera (or not drawn then, an all-zero matrix): no motion known.
  if in.previous_clip.w > 0.0 {
    let previous = in.previous_clip.xy / in.previous_clip.w * vec2f(0.5, -0.5) + 0.5;
    velocity = in.clip.xy / g.resolution - g.jitter - previous;
  }
  // Reflections are traced for this roughness: on coated paint it is the coat's.
  let roughness = mix(s.roughness, s.coat_roughness, material.clearcoat);
  return Prepass(vec4f(s.normal, roughness), velocity);
}
