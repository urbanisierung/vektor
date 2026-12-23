// Fills one level of a picture in the scratch texture: level 0 from the canvas with its edge drawn on
// into the gutter, the others from the level above. Colours stay premultiplied by alpha.
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var<uniform> size: vec4f; // of the picture, gutter

@vertex
fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0);
}

@fragment
fn first(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = clamp(vec2i(at.xy) - i32(size.z), vec2i(0), vec2i(size.xy) - 1);
  let texel = textureLoad(source, p, 0);
  return vec4f(texel.rgb * texel.a, texel.a);
}

@fragment
fn halve(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = vec2i(at.xy) * 2;
  return 0.25 * (textureLoad(source, p, 0) + textureLoad(source, p + vec2i(1, 0), 0)
    + textureLoad(source, p + vec2i(0, 1), 0) + textureLoad(source, p + vec2i(1, 1), 0));
}
