// Pictures in the polished floor: mirror.wgsl once more, with what they show for the base colour or the glow.
// After mirror.wgsl, where scene.ts calls `show_picture`.
@group(3) @binding(3) var picture_pages: texture_2d_array<f32>; // premultiplied
@group(3) @binding(4) var picture_sampler: sampler;
@group(3) @binding(5) var<uniform> picture_rects: array<vec4f, 4096>;

fn show_picture(in: Varying) {
  let rect = picture_rects[in.material & MATERIAL];
  let side = f32(textureDimensions(picture_pages).x);
  let page = floor(rect.x / side);
  let dx = dpdx(in.uv) * rect.zw;
  let dy = dpdy(in.uv) * rect.zw;
  let level = clamp(0.5 * log2(max(min(dot(dx, dx), dot(dy, dy)), 1e-8)), 0.0, 4.0);
  let inset = min(vec2f(0.5 * exp2(ceil(level))), 0.5 * rect.zw);
  let at = clamp(in.uv * rect.zw, inset, rect.zw - inset) + vec2f(rect.x - page * side, rect.y);
  let texel = textureSampleGrad(picture_pages, picture_sampler, at / side, i32(page), dx / side, dy / side);
  // What is below shows its plain colour there.
  if rect.z <= 0.0 || texel.a < 0.5 {
    discard;
  }
  if any(material.emissive > vec3f(0.0)) {
    material.emissive *= texel.rgb;
  } else {
    material.base = texel.rgb / texel.a;
  }
}
