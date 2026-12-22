// Shared by the three reflection passes. They work at half resolution; each texel stands for one of
// its four full-res pixels, recorded in the surface texture.

// Rougher surfaces are left to the probes.
const FADE_ROUGH = 0.5;
const MAX_ROUGH = 0.65;
const MAX_DISTANCE = 80.0;
const MAX_RADIANCE = 40.0;

struct Surface {
  pixel: vec2u,
  normal: vec3f,
  roughness: f32,
  distance: f32, // along -Z, 0 for sky
}

fn oct_wrap(v: vec2f) -> vec2f {
  return (1.0 - abs(v.yx)) * select(vec2f(-1.0), vec2f(1.0), v >= vec2f(0.0));
}

fn pack_surface(s: Surface, offset: u32) -> vec4u {
  let n = s.normal / (abs(s.normal.x) + abs(s.normal.y) + abs(s.normal.z));
  let oct = select(oct_wrap(n.xy), n.xy, n.z >= 0.0);
  return vec4u(pack2x16snorm(oct), bitcast<u32>(s.distance), bitcast<u32>(s.roughness), offset);
}

fn unpack_surface(texel: vec4u, q: vec2u, size: vec2u) -> Surface {
  let oct = unpack2x16snorm(texel.x);
  var n = vec3f(oct, 1.0 - abs(oct.x) - abs(oct.y));
  if n.z < 0.0 {
    n = vec3f(oct_wrap(n.xy), n.z);
  }
  let pixel = min(q * 2u + vec2u(texel.w & 1u, texel.w >> 1u), size - 1u);
  return Surface(pixel, normalize(n), bitcast<f32>(texel.z), bitcast<f32>(texel.y));
}

fn traced(s: Surface) -> bool {
  return s.distance > 0.0 && s.roughness < MAX_ROUGH;
}

fn world_position_of(s: Surface) -> vec3f {
  return world_from_depth((vec2f(s.pixel) + 0.5) / g.resolution, g.near / s.distance);
}

fn alpha_of(roughness: f32) -> f32 {
  return max(roughness * roughness, 0.002);
}

fn ggx_d(nh: f32, a: f32) -> f32 {
  let q = nh * nh * (a * a - 1.0) + 1.0;
  return a * a / (PI * q * q);
}

fn smith_g1(nv: f32, a: f32) -> f32 {
  return 2.0 * nv / (nv + sqrt(a * a + (1.0 - a * a) * nv * nv));
}

fn luminance(c: vec3f) -> f32 {
  return dot(c, vec3f(0.2126, 0.7152, 0.0722));
}

fn finite(c: vec3f) -> vec3f {
  return min(max(c, vec3f(0.0)), vec3f(65000.0));
}
