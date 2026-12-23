// Buildings as the map has them: outlines pulled up to their height. One instance per wall, one vertex per
// roof corner. Defines what opaque.wgsl expects of vertex.wgsl: Varying, materials, material, pull, vary.
struct Block {
  origin: vec2f, // x and z of its corner
}
struct Building {
  heights: u32, // bottom | top << 16, i16 decimetres above the sea
  look: u32, // kind | shape of the roof << 8 | seed << 16
}
struct Wall {
  from_xz: u32, // x | z << 16, i16 eighths of a metre from the block's corner
  to_xz: u32,
  owner: u32, // building | quarter metres along the outline << 16
}
struct Corner {
  xz: u32,
  owner: u32,
}
@group(1) @binding(0) var<uniform> block: Block;
@group(1) @binding(1) var<storage, read> buildings: array<Building>;
@group(1) @binding(2) var<storage, read> walls: array<Wall>;
@group(1) @binding(3) var<storage, read> corners: array<Corner>;

fn pair(v: u32) -> vec2f {
  return vec2f(vec2i(i32(v << 16u) >> 16u, i32(v) >> 16u));
}
fn spot(xz: u32) -> vec2f {
  return block.origin + pair(xz) * 0.125;
}

struct CityVertex {
  position: vec3f,
  normal: vec3f,
  facade: vec2f, // metres along the outline, metres above the ground
  height: f32, // of the building
  look: u32,
}

fn wall_vertex(vertex: u32, instance: u32) -> CityVertex {
  let wall = walls[instance];
  let building = buildings[wall.owner & 0xffffu];
  let heights = pair(building.heights) * 0.1;
  let a = spot(wall.from_xz);
  let b = spot(wall.to_xz);
  // From outside the wall runs from b on the left to a on the right: b, a, a up; b, a up, b up.
  let right = ((0x16u >> vertex) & 1u) != 0u;
  let up = ((0x34u >> vertex) & 1u) != 0u;
  let xz = select(b, a, right);
  let d = b - a;
  let along = f32(wall.owner >> 16u) * 0.25 + select(length(d), 0.0, right);
  let y = select(heights.x, heights.y, up);
  return CityVertex(vec3f(xz.x, y, xz.y), normalize(vec3f(d.y, 0.0, -d.x)),
    vec2f(along, y - heights.x), heights.y - heights.x, building.look);
}

fn roof_vertex(vertex: u32) -> CityVertex {
  let corner = corners[vertex];
  let building = buildings[corner.owner & 0xffffu];
  let heights = pair(building.heights) * 0.1;
  let xz = spot(corner.xz);
  return CityVertex(vec3f(xz.x, heights.y, xz.y), vec3f(0.0, 1.0, 0.0), xz,
    heights.y - heights.x, building.look);
}
