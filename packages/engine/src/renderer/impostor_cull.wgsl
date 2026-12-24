// One view's impostors: which instances are far enough, in sight and not hidden (impostor.ts).
struct Cull {
  planes: array<vec4f, 6>,
  view_proj: mat4x4f, // of the pyramid's depth
  eye: vec3f, // the main camera
  near: f32,
  centre: vec3f, // of the sphere around the parts, object space
  sphere: f32,
  resolution: vec2f, // of the depth under the pyramid
  pixels: f32, // per radian; 0: nothing is too small
  count: u32,
  occlude: u32,
}
@group(0) @binding(0) var<uniform> cull: Cull;
@group(0) @binding(1) var<storage, read> instances: array<u32>; // matrices
@group(0) @binding(2) var<storage, read> transforms: array<mat4x4f>;
@group(0) @binding(3) var<storage, read_write> visible: array<vec2u>;
@group(0) @binding(4) var<storage, read_write> arguments: array<atomic<u32>, 4>;
@group(0) @binding(5) var pyramid: texture_2d<f32>; // farthest depth, see hiz.wgsl

const MARGIN = 1.5;
const BAND = 0.08; // as in cull.wgsl

// As in cull.wgsl.
fn occluded(centre: vec3f, radius: f32) -> bool {
  var lo = vec2f(1e9);
  var hi = vec2f(-1e9);
  var closest = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let side = vec3f(vec3u(i, i >> 1u, i >> 2u) & vec3u(1u)) * 2.0 - 1.0;
    let clip = cull.view_proj * vec4f(centre + radius * side, 1.0);
    if clip.w <= clip.z {
      return false;
    }
    let ndc = clip.xyz / clip.w;
    let pixel = (ndc.xy * vec2f(0.5, -0.5) + 0.5) * cull.resolution;
    lo = min(lo, pixel);
    hi = max(hi, pixel);
    closest = max(closest, ndc.z);
  }
  if any(hi < vec2f(0.0)) || any(lo >= cull.resolution) {
    return false;
  }
  let edge = cull.resolution - 1.0;
  let first = vec2u(clamp(lo - MARGIN, vec2f(0.0), edge));
  let last = vec2u(clamp(hi + MARGIN, vec2f(0.0), edge));
  var level = 0u;
  while level + 1u < textureNumLevels(pyramid)
    && any((last >> vec2u(level + 1u)) - (first >> vec2u(level + 1u)) > vec2u(1u)) {
    level++;
  }
  let size = textureDimensions(pyramid, level);
  let a = min(first >> vec2u(level + 1u), size - 1u);
  let b = min(last >> vec2u(level + 1u), size - 1u);
  let farthest = min(
    min(textureLoad(pyramid, a, level).r, textureLoad(pyramid, vec2u(b.x, a.y), level).r),
    min(textureLoad(pyramid, vec2u(a.x, b.y), level).r, textureLoad(pyramid, b, level).r),
  );
  return closest < farthest;
}

@compute @workgroup_size(64)
fn cs(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= cull.count {
    return;
  }
  let matrix = instances[id.x];
  let m = transforms[matrix];
  let scale = max(length(m[0].xyz), max(length(m[1].xyz), length(m[2].xyz)));
  if m[3].w == 0.0 || scale == 0.0 {
    return;
  }
  // The fade of cs_scatter in cull.wgsl, coming in.
  let q = u32(saturate((distance(m[3].xyz, cull.eye) - cull.near) / (BAND * cull.near)) * 256.0);
  if q == 0u {
    return;
  }
  let centre = (m * vec4f(cull.centre, 1.0)).xyz;
  let radius = cull.sphere * scale;
  for (var i = 0u; i < 6u; i++) {
    if dot(cull.planes[i].xyz, centre) + cull.planes[i].w < -radius {
      return;
    }
  }
  if radius * cull.pixels < 0.5 * distance(centre, cull.eye) && cull.pixels > 0.0 {
    return;
  }
  if cull.occlude != 0u && occluded(centre, radius) {
    return;
  }
  var fade = 0u;
  if q < 256u {
    fade = (1u << 24u) | (q << 16u);
  }
  visible[atomicAdd(&arguments[1], 1u)] = vec2u(matrix, fade);
}
