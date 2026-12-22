// The TAA result at internal resolution, for `history`: four bilinear taps over each target pixel.
@group(1) @binding(0) var source: texture_2d<f32>;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> Fullscreen {
  return fullscreen(i);
}

@fragment
fn fs(in: Fullscreen) -> @location(0) vec4f {
  let d = 0.25 / g.resolution;
  return 0.25 * (textureSampleLevel(source, linear_clamp, in.uv - d, 0.0)
    + textureSampleLevel(source, linear_clamp, in.uv + d, 0.0)
    + textureSampleLevel(source, linear_clamp, in.uv + vec2f(d.x, -d.y), 0.0)
    + textureSampleLevel(source, linear_clamp, in.uv + vec2f(-d.x, d.y), 0.0));
}
