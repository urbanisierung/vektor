@group(1) @binding(0) var accum: texture_2d<f32>;
@group(1) @binding(1) var reveal: texture_2d<f32>;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> Fullscreen {
  return fullscreen(i);
}

@fragment
fn fs(in: Fullscreen) -> @location(0) vec4f {
  let at = vec2u(in.position.xy);
  let revealed = textureLoad(reveal, at, 0).r;
  if revealed > 0.998 {
    discard;
  }
  let sum = textureLoad(accum, at, 0);
  // Even the thickest of it lets a little through.
  let covered = (1.0 - revealed) * (1.0 - 0.25 * (1.0 - revealed));
  return vec4f(sum.rgb / max(sum.a, 1e-5) * covered, covered);
}
