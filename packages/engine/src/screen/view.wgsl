// Shared by the screen-space passes.

// Interleaved gradient noise (Jimenez 2014).
fn gradient_noise(p: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}

// Half-res occlusion texels: visibility and view distance, 0 for sky.
fn pack_occlusion(visibility: f32, distance: f32) -> vec4u {
  return vec4u(pack2x16float(vec2f(visibility, min(distance, 60000.0))), 0u, 0u, 0u);
}

// View-space position of the surface at `uv` (jittered, as rasterised) with this depth.
fn view_position(uv: vec2f, depth: f32) -> vec3f {
  let z = view_distance(depth);
  let ndc = vec2f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  return vec3f((ndc + g.proj[2].xy) / vec2f(g.proj[0].x, g.proj[1].y) * z, -z);
}
