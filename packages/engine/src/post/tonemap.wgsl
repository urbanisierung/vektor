@group(1) @binding(0) var hdr: texture_2d<f32>;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> Fullscreen {
  return fullscreen(i);
}

// ACES fit by Krzysztof Narkowicz.
fn aces(x: vec3f) -> vec3f {
  return saturate(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14));
}

@fragment
fn fs(in: Fullscreen) -> @location(0) vec4f {
  let color = aces(textureSampleLevel(hdr, linear_clamp, in.uv, 0.0).rgb * g.exposure);
  let srgb = select(1.055 * pow(color, vec3f(1.0 / 2.4)) - 0.055, color * 12.92, color <= vec3f(0.0031308));
  return vec4f(srgb, 1.0);
}
