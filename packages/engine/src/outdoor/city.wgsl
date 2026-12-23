// Buildings as the map has them: outlines pulled up to their height, 64 walls or 128 roof triangles to an instance.
// Defines what opaque.wgsl expects of vertex.wgsl: Varying, materials, material, pull, vary. `CityBlockDesc` in
// api.ts says what the words of `city` are.
struct Piece {
  low: vec3f,
  first: u32, // word of the first wall or triangle
  high: vec3f,
  info: u32, // count | 1 << 8 for roofs; 0: no piece
  origin: vec2f, // x and z of its block's corner
  from_distance: f32,
  to_distance: f32,
  buildings: u32, // word of the block's first building
}
@group(1) @binding(0) var<storage, read> city: array<u32>;
@group(1) @binding(1) var<storage, read> pieces: array<Piece>;
@group(1) @binding(2) var<storage, read> visible: array<u32>;

fn pair(v: u32) -> vec2f {
  return vec2f(vec2i(i32(v << 16u) >> 16u, i32(v) >> 16u));
}

struct CityVertex {
  position: vec3f,
  normal: vec3f,
  facade: vec2f, // metres along the outline, metres above the ground
  height: f32, // of the building
  look: u32, // kind | shape of the roof << 8 | CityWall << 12 | seed << 16
  range: vec2f,
}

fn city_vertex(vertex: u32, instance: u32) -> CityVertex {
  let piece = pieces[visible[instance]];
  let range = vec2f(piece.from_distance, piece.to_distance);
  let roof = (piece.info & 0x100u) != 0u;
  let item = vertex / select(6u, 3u, roof);
  if item >= (piece.info & 0xffu) {
    // All of them in one place: nothing to draw.
    return CityVertex(piece.low, vec3f(0.0, 1.0, 0.0), vec2f(0.0), 0.0, 0u, range);
  }
  if roof {
    let at = piece.first + item * 4u;
    let building = piece.buildings + city[at + 3u] * 4u;
    let heights = pair(city[building]) * 0.1;
    let xz = piece.origin + pair(city[at + vertex % 3u]) * 0.125;
    return CityVertex(vec3f(xz.x, heights.y, xz.y), vec3f(0.0, 1.0, 0.0), xz,
      heights.y - heights.x, city[building + 1u], range);
  }
  let at = piece.first + item * 3u;
  let owner = city[at + 2u];
  let building = piece.buildings + (owner & 0xffffu) * 4u;
  let heights = pair(city[building]) * 0.1;
  let a = piece.origin + pair(city[at]) * 0.125;
  let b = piece.origin + pair(city[at + 1u]) * 0.125;
  // From outside the wall runs from b on the left to a on the right: b, a, a up; b, a up, b up.
  let corner = vertex % 6u;
  let right = ((0x16u >> corner) & 1u) != 0u;
  let up = ((0x34u >> corner) & 1u) != 0u;
  let xz = select(b, a, right);
  let d = b - a;
  let along = f32((owner >> 16u) & 0x7ffu) * 0.5 + select(length(d), 0.0, right);
  let y = select(heights.x, heights.y, up);
  return CityVertex(vec3f(xz.x, y, xz.y), normalize(vec3f(d.y, 0.0, -d.x)),
    vec2f(along, y - heights.x), heights.y - heights.x,
    city[building + 1u] | ((owner >> 27u) << 12u), range);
}
