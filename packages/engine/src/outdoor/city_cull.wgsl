// Picks the pieces of the city for one view: distance, frustum, and for the main view the depth pyramid in two
// phases, as terrain_cull.wgsl does it. After city.wgsl's `Piece`.
struct CityView {
  planes: array<vec4f, 6>,
  eye: vec3f,
  history: u32,
  matrix: mat4x4f, // of the last frame
  now: mat4x4f,
  resolution: vec2f,
  reach: f32,
  count: u32, // of pieces, empty ones too
}
struct Draw {
  vertex_count: u32,
  instance_count: atomic<u32>,
  first_vertex: u32,
  first_instance: u32,
}
struct Arguments {
  draws: array<Draw, 4>, // early, early blending, late, late blending
  hidden: array<atomic<u32>, 2>, // pieces behind others; only the first is used
  triangles: array<atomic<u32>, 4>,
}
@group(0) @binding(0) var<uniform> city_view: CityView;
@group(0) @binding(1) var<storage, read> pieces: array<Piece>;
@group(0) @binding(2) var<storage, read_write> lists: array<u32>;
@group(0) @binding(3) var<storage, read_write> arguments: Arguments;
@group(0) @binding(4) var<storage, read_write> retest: array<u32>;
@group(0) @binding(5) var pyramid: texture_2d<f32>;

const MARGIN = 1.5;
// Walls with holes: only the blending passes leave pixels out, and the sun, which has no such pass, shines through.
const CUT = 0x800u;
override BLEND: f32;

fn in_view(low: vec3f, high: vec3f) -> bool {
  for (var i = 0u; i < 6u; i++) {
    let plane = city_view.planes[i];
    if dot(plane.xyz, select(low, high, plane.xyz >= vec3f(0.0))) + plane.w < 0.0 {
      return false;
    }
  }
  return true;
}
// Whether something nearer covers every pixel of the box.
fn hidden(low: vec3f, high: vec3f, m: mat4x4f) -> bool {
  var lo = vec2f(1e9);
  var hi = vec2f(-1e9);
  var closest = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let corner = select(low, high, (vec3u(i, i >> 1u, i >> 2u) & vec3u(1u)) == vec3u(1u));
    let clip = m * vec4f(corner, 1.0);
    if clip.w <= clip.z {
      return false;
    }
    let ndc = clip.xyz / clip.w;
    let pixel = (ndc.xy * vec2f(0.5, -0.5) + 0.5) * city_view.resolution;
    lo = min(lo, pixel);
    hi = max(hi, pixel);
    closest = max(closest, ndc.z);
  }
  if any(hi < vec2f(0.0)) || any(lo >= city_view.resolution) {
    return false;
  }
  let edge = city_view.resolution - 1.0;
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

// 0: out of its distances, 1: seen, 2: blending with another shape or the ground.
fn state_of(piece: Piece) -> u32 {
  let eye = city_view.eye;
  let near = length(max(max(piece.low - eye, eye - piece.high), vec3f(0.0)));
  let far = length(max(abs(piece.low - eye), abs(piece.high - eye)));
  let begin = piece.from_distance * city_view.reach;
  let end = piece.to_distance * city_view.reach;
  if near > end || far < begin * (1.0 - BLEND) {
    return 0u;
  }
  if (piece.info & CUT) != 0u {
    return 2u;
  }
  return select(1u, 2u, far > end * (1.0 - BLEND) || near < begin);
}
fn append(index: u32, piece: Piece, list: u32) {
  let at = atomicAdd(&arguments.draws[list].instance_count, 1u);
  lists[list * (arrayLength(&lists) / 4u) + at] = index;
  let items = (piece.info & 0xffu);
  let sort = (piece.info >> 8u) & 3u;
  atomicAdd(&arguments.triangles[list], items * select(select(2u, 1u, sort == 1u), 4u, sort == 2u));
}

// Everything in the frustum into the first list.
@compute @workgroup_size(64)
fn cs(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= city_view.count {
    return;
  }
  let piece = pieces[id.x];
  if piece.to_distance == 0.0 || (piece.info & CUT) != 0u || state_of(piece) == 0u || !in_view(piece.low, piece.high) {
    return;
  }
  append(id.x, piece, 0u);
}

@compute @workgroup_size(64)
fn cs_early(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= city_view.count {
    return;
  }
  retest[id.x] = 0u;
  let piece = pieces[id.x];
  if piece.to_distance == 0.0 {
    return;
  }
  let state = state_of(piece);
  if state == 0u || !in_view(piece.low, piece.high) {
    return;
  }
  if city_view.history != 0u && hidden(piece.low, piece.high, city_view.matrix) {
    retest[id.x] = state;
    return;
  }
  append(id.x, piece, state - 1u);
}

@compute @workgroup_size(64)
fn cs_late(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= city_view.count || retest[id.x] == 0u {
    return;
  }
  let piece = pieces[id.x];
  if hidden(piece.low, piece.high, city_view.now) {
    atomicAdd(&arguments.hidden[0], 1u);
    return;
  }
  append(id.x, piece, 1u + retest[id.x]);
}
