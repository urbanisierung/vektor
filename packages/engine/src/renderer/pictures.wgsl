// Pictures on surfaces (pictures.ts): the opaque pass's shading once more, with the base colour or the
// glow of a picture. Between surface.wgsl, whose `surface` is
// `plain_surface` here, and opaque.wgsl, whose `fs` is `shade`.
@group(3) @binding(3) var picture_pages: texture_2d_array<f32>; // premultiplied
@group(3) @binding(4) var picture_sampler: sampler;
// By material: the picture in texels, x counting on over the pages. No width: nothing to show.
@group(3) @binding(5) var<uniform> picture_rects: array<vec4f, 4096>;

const PICTURE_MIPS = 5.0;
var<private> picture_alpha: f32;

fn surface(in: Varying) -> Surface {
  let rect = picture_rects[in.material & MATERIAL];
  let side = f32(textureDimensions(picture_pages).x);
  let page = floor(rect.x / side);
  // With the camera's sub-pixel jitter a finer level than the pixels ask for only gets sharper.
  let sharpen = select(1.0, 0.7, any(g.jitter != vec2f(0.0)));
  let dx = dpdx(in.uv) * rect.zw * sharpen;
  let dy = dpdy(in.uv) * rect.zw * sharpen;
  // Half a texel of the level in use, so that no neighbour shines in.
  let level = clamp(0.5 * log2(max(min(dot(dx, dx), dot(dy, dy)), 1e-8)), 0.0, PICTURE_MIPS - 1.0);
  let inset = min(vec2f(0.5 * exp2(ceil(level))), 0.5 * rect.zw);
  let at = clamp(in.uv * rect.zw, inset, rect.zw - inset) + vec2f(rect.x - page * side, rect.y);
  let sampled = textureSampleGrad(picture_pages, picture_sampler, at / side, i32(page), dx / side, dy / side);
  let texel = select(vec4f(0.0), sampled, rect.z > 0.0);
  if any(material.emissive > vec3f(0.0)) {
    picture_alpha = 1.0;
    material.emissive *= texel.rgb;
  } else {
    picture_alpha = texel.a;
    material.base = texel.rgb / max(texel.a, 1e-3);
  }
  return plain_surface(in);
}
