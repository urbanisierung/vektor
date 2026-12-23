// Only for meshes: scene.ts puts it and its call into opaque.wgsl. Ground, city and impostors have no such materials and no uv.
// `Material.atNight` and `windows`: the glow depends on `Environment.lamps`. Every window is a room of its own, which burns or not
// and has its blinds; where windows are smaller than a pixel all have their mean.
const LIT_ROOMS = 0.42;
fn after_dark(s: ptr<function, Surface>, in: Varying, dx: vec2f, dy: vec2f) {
  if material.opacity <= 2.0 {
    return;
  }
  if material.opacity < 4.0 {
    material.emissive *= g.lamps * select(vec3f(1.0), (*s).base, material.opacity > 3.0);
    return;
  }
  let code = u32(material.opacity) - 4u;
  let rooms = vec2f(f32(code % 64u), f32(code / 64u));
  let q = in.uv * rooms;
  let wide = max(length(dx * rooms), length(dy * rooms));
  let pane = textureSampleGrad(albedo_map, material_sampler, in.uv, i32(material.layer), dx, dy).a;
  let room = vec2i(floor(q));
  let own = hash2(room + vec2i(i32(in.material & MATERIAL) * 131, 17));
  let far = smoothstep(0.35, 1.1, wide);
  let burns = mix(step(1.0 - LIT_ROOMS, own) * (0.55 + 0.9 * hash2(room * 3 + 5)), LIT_ROOMS, far);
  // Whole floors work late under white tubes.
  let white = step(0.7, hash2(vec2i(room.y, 71)));
  let hue = mix(vec3f(1.0, 0.66, 0.36), vec3f(0.92, 0.97, 1.0), white * 0.8);
  material.emissive = material.emissive * hue * (burns * pane * g.lamps);
  (*s).base = mix((*s).base, (*s).base * mix(0.5 + 2.2 * own * own * own, 1.05, far), pane);
}
