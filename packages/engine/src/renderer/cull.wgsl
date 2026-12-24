// Tests every piece against every view and appends the survivors to one list, drawn indirectly.
// The main view culls occluded pieces in two phases: cs_early against last frame's depth pyramid,
// then cs_late tests what that rejected against the pyramid of what cs_early's list has drawn.
struct View {
  planes: array<vec4f, 6>, // inside where dot(xyz, p) + w >= 0
  camera: vec3f,
  cone: f32, // nonzero: reject clusters facing away from `camera`
  required: u32, // batch flags that must all be set
  forbidden: u32,
  rooms: u32, // a bit per room it can see into
  smallest: f32, // drops pieces of a smaller radius than this times their distance
}
// The draw arguments of the list filled from the start of `visible`, then of the cut list, which is
// filled from its end: cut-out and fading pieces, whose shaders discard.
struct Arguments {
  vertex_count: u32,
  instance_count: atomic<u32>,
  first_vertex: u32,
  first_instance: u32,
  survivors: atomic<u32>, // may exceed the list, instance_count may not
  rejected: atomic<u32>, // first view only: by frustum, cone or (cs_late) occlusion
  cut_vertex_count: u32,
  cut_count: atomic<u32>,
  cut_first_vertex: u32,
  cut_first_instance: u32,
}
struct Occlusion {
  view_proj: mat4x4f, // cs_early: last frame's, cs_late: this frame's
  resolution: vec2f, // of the depth buffer under the pyramid
  history: u32, // 0: cs_early has no pyramid to test against
  pad: u32,
}

@group(1) @binding(0) var<storage, read> geometry: array<u32>;
@group(1) @binding(1) var<storage, read> transforms: array<mat4x4f>;
@group(1) @binding(2) var<storage, read> pieces: array<vec4u>;
@group(1) @binding(3) var<storage, read> batch_flags: array<u32>;
@group(1) @binding(4) var<storage, read> views: array<View>;
@group(1) @binding(5) var<storage, read_write> visible: array<u32>;
@group(1) @binding(6) var<storage, read_write> arguments: Arguments;
@group(1) @binding(7) var<uniform> piece_count: u32;
@group(1) @binding(8) var<storage, read_write> retest: array<u32>; // per piece: occluded in cs_early
@group(1) @binding(9) var pyramid: texture_2d<f32>; // farthest depth, see hiz.wgsl
@group(1) @binding(10) var<uniform> occlusion: Occlusion;

// An instance of a scattered batch (geometry.ts).
struct Instance {
  batch: u32,
  matrix: u32,
  cluster: u32, // records of the mesh, one after another
  count: u32,
  material: u32, // the material word, without fade bits
}
struct Scatter {
  count: atomic<u32>, // pieces: the fixed ones, then those appended; may exceed the limit
  limit: u32,
  instances: u32,
  groups: u32, // out: workgroups a view's cull takes
  total: u32, // out: pieces there are
}
@group(1) @binding(11) var<storage, read> instances: array<Instance>;
@group(1) @binding(12) var<storage, read_write> scattered: array<vec4u>; // `pieces`, to append to
@group(1) @binding(13) var<storage, read_write> scatter: Scatter;

// The material word and the batch flags (geometry.ts).
const FADE = 0xff0000u;
const FADE_SHIFT = 16u;
const FADE_IN = 1u << 24u;
const SCATTERED = 1u << 27u;
const CUT = 1u << 28u;
const MOVES = 1u << 30u;
const VISIBLE = 1u;
const OPAQUE = 2u;
// Two levels cross over from their limit to this much beyond it.
const BAND = 0.08;

// Pixels added around a piece: more than the sub-pixel jitter between the matrices and the depth.
const MARGIN = 1.5;

fn number(at: u32) -> f32 {
  return bitcast<f32>(geometry[at]);
}

// The main camera, which every view measures levels of detail from.
fn eye() -> vec3f {
  return vec3f(number(0u), number(1u), number(2u));
}

fn vector(at: u32) -> vec4f {
  return bitcast<vec4f>(vec4u(geometry[at], geometry[at + 1u], geometry[at + 2u], geometry[at + 3u]));
}

// How far the wind can carry any of the piece from where its matrix puts it (bend in vertex.wgsl).
fn reach(piece: vec4u, m: mat4x4f) -> f32 {
  if (piece.z & MOVES) == 0u {
    return 0.0;
  }
  let row = geometry[7u] + piece.w * 4u;
  let sphere = vector(piece.x);
  let scale = scale_of(m);
  let top = (m * vec4f(sphere.xyz, 1.0)).y + sphere.w * max(scale.x, max(scale.y, scale.z));
  let height = max(top - m[3].y, 0.0) / 10.0;
  let strength = saturate(length(vec2f(number(5u), number(6u))) / 6.0);
  // A leaf trembles along all three axes at once: less than twice its amplitude.
  return (number(row + 2u) * height * height + 2.0 * number(row + 3u)) * strength;
}

// Its record's word offset is piece.x: sphere, then normal cone (see meshlets.ts).
fn seen(view: u32, piece: vec4u, m: mat4x4f, scale: vec3f) -> bool {
  let cluster = piece.x;
  let sphere = vector(cluster);
  let centre = (m * vec4f(sphere.xyz, 1.0)).xyz;
  let largest = max(scale.x, max(scale.y, scale.z));
  let radius = sphere.w * largest + reach(piece, m);
  for (var i = 0u; i < 6u; i++) {
    let plane = views[view].planes[i];
    if dot(plane.xyz, centre) + plane.w < -radius {
      return false;
    }
  }
  if radius < views[view].smallest * distance(centre, views[view].camera) {
    return false;
  }
  // The cone holds only under rotation and uniform scale.
  let uniform_scale = largest - min(scale.x, min(scale.y, scale.z)) <= 1e-3 * largest;
  // Cut pieces have two sides.
  // What is cut or fades is drawn from both sides.
  if (piece.z & (CUT | FADE)) != 0u || views[view].cone == 0.0 || !uniform_scale
    || dot(m[0].xyz, cross(m[1].xyz, m[2].xyz)) <= 0.0 {
    return true;
  }
  let cone = vector(cluster + 4u);
  let axis = (m * vec4f(cone.xyz, 0.0)).xyz / largest;
  let away = centre - views[view].camera;
  return dot(away, axis) < cone.w * length(away) + radius;
}

fn scale_of(m: mat4x4f) -> vec3f {
  return vec3f(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz));
}

// Whether the view wants the piece at all: its batch's flags, and a matrix that draws something.
fn wanted(view: u32, piece: vec4u) -> bool {
  let flags = batch_flags[piece.w];
  let room = flags >> 8u; // plus one
  return (room == 0u || ((views[view].rooms >> (room - 1u)) & 1u) != 0u)
    && (flags & views[view].required) == views[view].required
    && (flags & views[view].forbidden) == 0u
    && any(scale_of(transforms[piece.y]) != vec3f(0.0));
}

// True only if every pixel the piece's sphere can cover already holds something closer. hiz.ts
// mirrors the geometry.
fn occluded(piece: vec4u, m: mat4x4f) -> bool {
  let cluster = piece.x;
  let scale = scale_of(m);
  let sphere = vector(cluster);
  let centre = (m * vec4f(sphere.xyz, 1.0)).xyz;
  let radius = sphere.w * max(scale.x, max(scale.y, scale.z)) + reach(piece, m);
  var lo = vec2f(1e9);
  var hi = vec2f(-1e9);
  var closest = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let side = vec3f(vec3u(i, i >> 1u, i >> 2u) & vec3u(1u)) * 2.0 - 1.0;
    let clip = occlusion.view_proj * vec4f(centre + radius * side, 1.0);
    if clip.w <= clip.z {
      return false; // reaches the near plane
    }
    let ndc = clip.xyz / clip.w;
    let pixel = (ndc.xy * vec2f(0.5, -0.5) + 0.5) * occlusion.resolution;
    lo = min(lo, pixel);
    hi = max(hi, pixel);
    closest = max(closest, ndc.z);
  }
  if any(hi < vec2f(0.0)) || any(lo >= occlusion.resolution) {
    return false; // off screen: nothing is known there
  }
  let edge = occlusion.resolution - 1.0;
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

// Whether a scattered piece would cover less than about a pixel of the main view.
fn tiny(cluster: u32, m: mat4x4f) -> bool {
  let scale = scale_of(m);
  let sphere = vector(cluster);
  let centre = (m * vec4f(sphere.xyz, 1.0)).xyz;
  let radius = sphere.w * max(scale.x, max(scale.y, scale.z));
  return radius * number(8u) < 0.5 * distance(centre, eye());
}

fn append(entry: u32, piece: vec4u) {
  if (piece.z & (CUT | FADE)) != 0u && (batch_flags[piece.w] & OPAQUE) != 0u {
    let end = atomicAdd(&arguments.cut_count, 1u);
    if end < arrayLength(&visible) {
      visible[arrayLength(&visible) - 1u - end] = entry;
    }
    return;
  }
  let slot = atomicAdd(&arguments.survivors, 1u);
  if slot < arrayLength(&visible) {
    visible[slot] = entry;
    atomicMax(&arguments.instance_count, slot + 1u);
  }
}

@compute @workgroup_size(64)
fn cs(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= piece_count {
    return;
  }
  let piece = pieces[id.x];
  let view = id.y;
  if !wanted(view, piece) {
    return;
  }
  let m = transforms[piece.y];
  if !seen(view, piece, m, scale_of(m)) {
    if view == 0u {
      atomicAdd(&arguments.rejected, 1u);
    }
    return;
  }
  append(id.x | (view << 24u), piece);
}

@compute @workgroup_size(64)
fn cs_early(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= piece_count {
    return;
  }
  retest[id.x] = 0u;
  let piece = pieces[id.x];
  if !wanted(0u, piece) {
    return;
  }
  let m = transforms[piece.y];
  if !seen(0u, piece, m, scale_of(m)) {
    atomicAdd(&arguments.rejected, 1u);
    return;
  }
  if (piece.z & SCATTERED) != 0u && tiny(piece.x, m) {
    return;
  }
  if occlusion.history != 0u {
    // Where the piece stood when the pyramid's depth was drawn.
    let before = transforms[piece.y + arrayLength(&transforms) / 2u];
    if any(scale_of(before) != vec3f(0.0)) && occluded(piece, before) {
      retest[id.x] = 1u;
      return;
    }
  }
  append(id.x, piece);
}

@compute @workgroup_size(64)
fn cs_late(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= piece_count || retest[id.x] == 0u {
    return;
  }
  let piece = pieces[id.x];
  if occluded(piece, transforms[piece.y]) {
    atomicAdd(&arguments.rejected, 1u);
    return;
  }
  append(id.x, piece);
}

// How far into the band above `limit`, in 256ths. geometry.ts mirrors this and what follows.
fn into(far_off: f32, limit: f32) -> u32 {
  return u32(saturate((far_off - limit) / (BAND * limit)) * 256.0);
}

// Appends the clusters of every instance that is within its batch's limits, before the views cull.
@compute @workgroup_size(64)
fn cs_scatter(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= scatter.instances {
    return;
  }
  let it = instances[id.x];
  let m = transforms[it.matrix];
  if (batch_flags[it.batch] & VISIBLE) == 0u || m[3].w == 0.0 {
    return;
  }
  let table = geometry[7] + it.batch * 4u;
  let near = number(table);
  let far = number(table + 1u);
  let d = distance(m[3].xyz, eye());
  var fade = 0u;
  if near > 0.0 {
    let q = into(d, near);
    if q == 0u {
      return;
    }
    if q < 256u {
      fade = FADE_IN | (q << FADE_SHIFT);
    }
  }
  if far > 0.0 {
    let q = into(d, far);
    if q >= 256u {
      return;
    }
    if q > 0u && fade == 0u {
      fade = q << FADE_SHIFT;
    }
  }
  // Glass is not dithered: it changes level at once.
  if (batch_flags[it.batch] & OPAQUE) == 0u {
    if fade != 0u && ((fade & FADE_IN) != 0u) != ((fade & FADE) >= (128u << FADE_SHIFT)) {
      return;
    }
    fade = 0u;
  }
  for (var c = 0u; c < it.count; c++) {
    let slot = atomicAdd(&scatter.count, 1u);
    if slot >= scatter.limit {
      return;
    }
    scattered[slot] = vec4u(it.cluster + c * CLUSTER_WORDS, it.matrix, it.material | fade, it.batch);
  }
}

@compute @workgroup_size(1)
fn cs_scatter_end() {
  let total = min(atomicLoad(&scatter.count), scatter.limit);
  scatter.total = total;
  scatter.groups = (total + 63u) / 64u;
}
