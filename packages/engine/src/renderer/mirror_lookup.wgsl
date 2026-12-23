// The mirror image (mirror.ts) for a point on the floor: radiance, and the ray's length above the
// floor in alpha. After probes.wgsl, whose trilinear sampler it uses.
@group(2) @binding(5) var mirror_map: texture_2d<f32>;

const MIRROR_TAPS = 4;
// Radius of a lobe a metre from the surface, per alpha: about half its light.
const MIRROR_SPREAD = 1.2;

fn mirror_uv(q: vec3f) -> vec3f {
  let clip = g.view_proj * vec4f(q, 1.0);
  let w = max(clip.w, g.near);
  return vec3f(clip.xy / w * vec2f(0.5, -0.5) + 0.5, w);
}

// `pixel` is the fragment's position, `n` may be tilted by the floor's detail.
fn mirror_radiance(pixel: vec2f, p: vec3f, n: vec3f, v: vec3f, rough: f32) -> vec3f {
  let size = vec2f(textureDimensions(mirror_map));
  let reach = textureSampleLevel(mirror_map, probe_sampler, pixel / g.resolution, 1.0).a;
  var r = reflect(-v, n);
  r.y = max(r.y, 0.01);
  // Where the reflected thing seems to be: under the floor.
  let image = p + r * reach * vec3f(1.0, -1.0, 1.0);
  let at = mirror_uv(image);
  // The lobe on screen, in texels: long towards the viewer, narrower across by the slant.
  let long = 0.5 * size.y * g.proj[1].y * reach * rough * rough * MIRROR_SPREAD / at.z;
  if long < 0.5 {
    return textureSampleLevel(mirror_map, probe_sampler, saturate(at.xy), 0.0).rgb;
  }
  let across = long * max(v.y, 0.05);
  let level = log2(max(max(across, long / f32(MIRROR_TAPS)), 1.0));
  let rise = (mirror_uv(image + vec3f(0.0, 0.05, 0.0)).xy - at.xy) * size;
  let axis = rise / max(length(rise), 1e-4) * long / size;
  var turn = 0.5;
  if any(g.jitter != vec2f(0.0)) {
    // Moves the taps every frame; temporal antialiasing joins them.
    let q = pixel + 5.588238 * f32(g.frame % 64u);
    turn = fract(52.9829189 * fract(dot(q, vec2f(0.06711056, 0.00583715))));
  }
  var sum = vec3f(0.0);
  for (var i = 0; i < MIRROR_TAPS; i++) {
    let t = (f32(i) + turn) / f32(MIRROR_TAPS) * 2.0 - 1.0;
    sum += textureSampleLevel(mirror_map, probe_sampler, saturate(at.xy + axis * t), level).rgb;
  }
  return sum / f32(MIRROR_TAPS);
}
