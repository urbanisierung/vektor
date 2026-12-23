// Picks the patches of the ground for one view: level of detail (terrainplan.ts), frustum, and for the main
// view the depth pyramid in two phases, as cull.wgsl does it.
struct LandView {
  planes: array<vec4f, 6>,
  eye: vec3f,
  history: u32,
  matrix: mat4x4f,
  now: mat4x4f,
  resolution: vec2f,
}
struct Arguments {
  index_count: u32,
  instance_count: atomic<u32>,
  first_index: u32,
  base_vertex: u32,
  first_instance: u32,
}
@group(0) @binding(0) var<uniform> land: Land;
@group(0) @binding(1) var<uniform> land_view: LandView;
@group(0) @binding(2) var<storage, read> bounds: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> patches: array<u32>;
@group(0) @binding(4) var<storage, read_write> arguments: Arguments;
@group(0) @binding(5) var<storage, read_write> retest: array<u32>;
@group(0) @binding(6) var pyramid: texture_2d<f32>;

const PATCH = 16u;
const MARGIN = 1.5;

struct Box {
  low: vec3f,
  high: vec3f,
}
fn first_of(level: u32) -> u32 {
  var sum = 0u;
  for (var l = 0u; l < level; l++) {
    let n = ((land.side - 1u) / PATCH) >> l;
    sum += n * n;
  }
  return sum;
}
fn box_of(level: u32, at: vec2u) -> Box {
  let n = ((land.side - 1u) / PATCH) >> level;
  let height = bounds[first_of(level) + at.y * n + at.x];
  let size = f32(PATCH << level) * land.spacing;
  let low = land.origin + vec2f(at) * size;
  return Box(vec3f(low.x, height.x, low.y), vec3f(low.x + size, height.y, low.y + size));
}
fn splits(level: u32, at: vec2u) -> bool {
  if level == 0u {
    return false;
  }
  let box = box_of(level, at);
  let away = max(max(box.low - land_view.eye, land_view.eye - box.high), vec3f(0.0));
  return length(away) < land.finest * f32(1u << (level - 1u));
}
fn in_view(box: Box) -> bool {
  for (var i = 0u; i < 6u; i++) {
    let plane = land_view.planes[i];
    let far = select(box.low, box.high, plane.xyz >= vec3f(0.0));
    if dot(plane.xyz, far) + plane.w < 0.0 {
      return false;
    }
  }
  return true;
}
// Whether something nearer covers every pixel of the box.
fn hidden(box: Box, m: mat4x4f) -> bool {
  var lo = vec2f(1e9);
  var hi = vec2f(-1e9);
  var closest = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let corner = select(box.low, box.high, (vec3u(i, i >> 1u, i >> 2u) & vec3u(1u)) == vec3u(1u));
    let clip = m * vec4f(corner, 1.0);
    if clip.w <= clip.z {
      return false;
    }
    let ndc = clip.xyz / clip.w;
    let pixel = (ndc.xy * vec2f(0.5, -0.5) + 0.5) * land_view.resolution;
    lo = min(lo, pixel);
    hi = max(hi, pixel);
    closest = max(closest, ndc.z);
  }
  if any(hi < vec2f(0.0)) || any(lo >= land_view.resolution) {
    return false;
  }
  let edge = land_view.resolution - 1.0;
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

struct Node {
  level: u32,
  at: vec2u,
}
fn node_of(index: u32) -> Node {
  var left = index;
  for (var level = 0u; level < land.levels; level++) {
    let n = ((land.side - 1u) / PATCH) >> level;
    if left < n * n {
      return Node(level, vec2u(left % n, left / n));
    }
    left -= n * n;
  }
  return Node(land.levels, vec2u(0u));
}
fn chosen(node: Node) -> bool {
  let reached = node.level + 1u == land.levels || splits(node.level + 1u, node.at >> vec2u(1u));
  return reached && !splits(node.level, node.at);
}
fn append(node: Node) {
  patches[atomicAdd(&arguments.instance_count, 1u)] = (node.level << 24u) | (node.at.y << 12u) | node.at.x;
}

@compute @workgroup_size(64)
fn cs(@builtin(global_invocation_id) id: vec3u) {
  let node = node_of(id.x);
  if node.level < land.levels && chosen(node) && in_view(box_of(node.level, node.at)) {
    append(node);
  }
}

@compute @workgroup_size(64)
fn cs_early(@builtin(global_invocation_id) id: vec3u) {
  let node = node_of(id.x);
  if node.level >= land.levels {
    return;
  }
  retest[id.x] = 0u;
  let box = box_of(node.level, node.at);
  if !chosen(node) || !in_view(box) {
    return;
  }
  if land_view.history != 0u && hidden(box, land_view.matrix) {
    retest[id.x] = 1u;
    return;
  }
  append(node);
}

@compute @workgroup_size(64)
fn cs_late(@builtin(global_invocation_id) id: vec3u) {
  let node = node_of(id.x);
  if node.level >= land.levels || retest[id.x] == 0u || hidden(box_of(node.level, node.at), land_view.now) {
    return;
  }
  append(node);
}
