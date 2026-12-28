// Pictures on surfaces (pictures.ts): the opaque pass's shading once more, with the base colour or the
// glow of a picture. Between surface.wgsl, whose `surface` is
// `plain_surface` here, and opaque.wgsl, whose `fs` is `shade`.
@group(3) @binding(3) var picture_pages: texture_2d_array<f32>; // premultiplied
@group(3) @binding(4) var picture_sampler: sampler;
// By material: the picture in texels, x counting on over the pages. No width: nothing to show.
@group(3) @binding(5) var<uniform> picture_rects: array<vec4f, 4096>;

// Finer pictures for parts of them, see `setPictureDetails`.
struct Detail { rect: vec4f, window: vec4f, owner: vec4f }
struct Details { count: vec4f, list: array<Detail, 16> }
@group(3) @binding(6) var<uniform> picture_details: Details;

const PICTURE_MIPS = 5.0;
var<private> picture_alpha: f32;

fn surface(in: Varying) -> Surface {
  let world_dx = dpdx(in.world);
  let world_dy = dpdy(in.world);
  let uv_dx = dpdx(in.uv);
  let uv_dy = dpdy(in.uv);
  let owner = in.material & MATERIAL;
  let whole = picture_rects[owner];
  var rect = whole;
  var uv = in.uv;
  var fine = vec2f(1.0);
  for (var i = 0u; i < u32(picture_details.count.x); i++) {
    let d = picture_details.list[i];
    if u32(d.owner.x) == owner && all(in.uv >= d.window.xy) && all(in.uv <= d.window.zw) {
      fine = 1.0 / (d.window.zw - d.window.xy);
      uv = (in.uv - d.window.xy) * fine;
      rect = d.rect;
      break;
    }
  }
  let side = f32(textureDimensions(picture_pages).x);
  let page = floor(rect.x / side);
  // With the camera's sub-pixel jitter a finer level than the pixels ask for only gets sharper.
  let sharpen = select(1.0, 0.7, any(g.jitter != vec2f(0.0)));
  let dx = uv_dx * fine * rect.zw * sharpen;
  let dy = uv_dy * fine * rect.zw * sharpen;
  // Half a texel of the level in use, so that no neighbour shines in.
  let level = clamp(0.5 * log2(max(min(dot(dx, dx), dot(dy, dy)), 1e-8)), 0.0, PICTURE_MIPS - 1.0);
  let inset = min(vec2f(0.5 * exp2(ceil(level))), 0.5 * rect.zw);
  let at = clamp(uv * rect.zw, inset, rect.zw - inset) + vec2f(rect.x - page * side, rect.y);
  let sampled = textureSampleGrad(picture_pages, picture_sampler, at / side, i32(page), dx / side, dy / side);
  let texel = select(vec4f(0.0), sampled, rect.z > 0.0);
  if any(material.emissive > vec3f(0.0)) {
    picture_alpha = 1.0;
    material.emissive *= texel.rgb;
  } else {
    picture_alpha = texel.a;
    material.base = texel.rgb / max(texel.a, 1e-3);
  }
  var s = plain_surface(in);
  let gilding = floor(material.sway / 16.0);
  let relief = material.sway - 16.0 * gilding;
  if texel.a < 0.5 || (relief <= 0.0 && gilding <= 0.0) {
    return s;
  }
  // The directions of growing u and v, as for `texel` in surface.wgsl.
  let geo = normalize(in.normal);
  let across = cross(world_dy, geo);
  let along = cross(geo, world_dx);
  let side_of = sign(dot(world_dx, across));
  let t = normalize((across * uv_dx.x + along * uv_dy.x) * side_of + 1e-12);
  let b = normalize((across * uv_dx.y + along * uv_dy.y) * side_of + 1e-12);
  var tilt = vec2f(0.0);
  if relief > 0.0 {
    let step = exp2(level) / side;
    let here = paint_height(texel.rgb);
    let right = textureSampleGrad(picture_pages, picture_sampler, at / side + vec2f(step, 0.0), i32(page), dx / side, dy / side);
    let below = textureSampleGrad(picture_pages, picture_sampler, at / side + vec2f(0.0, step), i32(page), dx / side, dy / side);
    // Far away the strokes melt into one another.
    tilt = (here - vec2f(paint_height(right.rgb), paint_height(below.rgb))) * relief * 1.6 * exp2(-0.5 * level);
    // Tiny highlights that the pixels cannot hold widen the lobe instead.
    s.roughness = min(s.roughness + 0.12 * level * relief * length(tilt), 1.0);
  }
  if gilding > 0.0 {
    let c = texel.rgb;
    let bright = max(c.r, 1e-3);
    let gold = smoothstep(0.42, 0.62, 1.0 - c.b / bright) * smoothstep(0.44, 0.56, c.g / bright)
      * (1.0 - smoothstep(0.92, 1.05, c.g / bright)) * smoothstep(0.1, 0.24, c.r);
    // Every leaf lies a little differently, is wrinkled, and is double where it meets the next.
    let q = in.uv * gilding * vec2f(whole.z / whole.w, 1.0);
    let leaf = vec2i(floor(q));
    let crinkle = vec2f(noise(q * 23.0), noise(q * 23.0 + 57.0)) - 0.5;
    let lie = vec2f(hash2(leaf), hash2(leaf + 91)) - 0.5;
    tilt += gold * (lie * 0.07 + crinkle * 0.1);
    s.metallic = gold * 0.92;
    let metal = min(c * vec3f(1.75, 1.6, 1.3), vec3f(1.0, 0.86, 0.6));
    s.base = mix(s.base, metal, gold);
    s.roughness = mix(s.roughness, 0.3 + 0.12 * hash2(leaf + 13) + 0.1 * noise(q * 9.0), gold);
    s.f0 = mix(vec3f(0.04), s.base, s.metallic);
  }
  s.normal = normalize(s.normal + t * tilt.x + b * tilt.y);
  return s;
}

fn paint_height(c: vec3f) -> f32 {
  return sqrt(dot(c, vec3f(0.25, 0.6, 0.15)));
}
