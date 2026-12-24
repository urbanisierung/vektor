// Buildings as the map has them: outlines pulled up to their height, 64 walls or 128 roof triangles to an instance.
// Defines what opaque.wgsl expects of vertex.wgsl: Varying, materials, material, pull, vary. `CityBlockDesc` in
// api.ts says what the words of `city` are.
struct Piece {
  low: vec3f,
  first: u32, // word of the first wall or triangle
  high: vec3f,
  info: u32, // count | walls, roofs or parapets << 8 | 1 << 10 for walls with a parapet; 0: no piece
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
  facade: vec2f, // walls: metres along the outline, metres above the ground; roofs: x and z, from the middle of a thing
  wide: f32, // length of the wall; of roofs which way the longest side faces, in radians
  height: f32, // of the building, without its roof
  over: f32, // the wall's parapet
  look: u32, // kind | 0x80 when it stands on the ground | shape of the roof << 8 | CityWall << 12 | seed << 16
  colours: u32, // front | roof << 16
  floors: u32,
  key: u32, // tells walls apart: 11 bits | part << 12 | TOLD | building << 16, of a town's walls its material
  range: vec2f,
}
// Parts of a building.
const WALL = 0u;
const ROOF = 1u;
const GABLE = 2u; // upright, between a wall and its roof
const INNER = 3u; // the inner side of a parapet
const COPING = 4u;
// Its colour is known.
const TOLD = 0x8000u;
// From here on kinds are those of made up towns, see city_town.wgsl; between them and the map's 9 kinds lie the things.
const TOWN = 64u;
fn is_thing(look: u32) -> bool {
  let kind = look & 0x7fu;
  return kind > 8u && kind < TOWN;
}
const THICK = 0.32; // metres, a parapet
const TOWN_PARAPETS = array<f32, 16>(0.2, 0.3, 0.3, 0.7, 0.5, 0.5, 0.7, 1.2, 0.9, 1.4, 0.6, 0.35, 0.1, 0.2, 0.3, 0.3);
// How far the walls of the map's kinds go up over a flat roof.
const PARAPETS = array<f32, 9>(0.3, 0.75, 1.0, 1.2, 1.4, 1.2, 0.5, 1.1, 1.1);

struct Building {
  bottom: f32,
  foot: f32, // of the roof
  top: f32,
  look: u32,
  colours: u32,
  floors: u32,
  turn: f32,
  over: f32,
}
fn building_of(at: u32) -> Building {
  let heights = pair(city[at]) * 0.1;
  let look = city[at + 1u];
  let more = city[at + 3u];
  let flat = (look & 0xf00u) == 0u;
  return Building(heights.x, heights.y - f32(more & 0x3ffu) * 0.1, heights.y, look, city[at + 2u], more >> 24u,
    (f32((more >> 10u) & 0xffu) - 1.0) * 0.024736965, select(0.0,
      select(PARAPETS[min(look & 0x7fu, 8u)], TOWN_PARAPETS[look & 15u], (look & 0x40u) != 0u), flat));
}
// What a building's walls and roofs carry in their key: of a town what it is made of and how it fares, else whose they are.
fn owner_in_key(piece: Piece, owner: u32, look: u32) -> u32 {
  if (look & 0x40u) == 0u {
    return owner & 0xffffu;
  }
  return (city[piece.buildings + (owner & 0xffffu) * 4u + 3u] >> 18u) & 63u;
}
// A height in the roof, from its 5 bits.
fn in_roof(b: Building, part: u32) -> f32 {
  return b.foot + (b.top - b.foot) * (f32(part & 31u) / 31.0);
}

fn city_vertex(vertex: u32, instance: u32) -> CityVertex {
  let piece = pieces[visible[instance]];
  let range = vec2f(piece.from_distance, piece.to_distance);
  let sort = (piece.info >> 8u) & 3u;
  let item = vertex / select(select(6u, 3u, sort == 1u), 12u, sort == 2u);
  if item >= (piece.info & 0xffu) {
    // All of them in one place: nothing to draw.
    return CityVertex(piece.low, vec3f(0.0, 1.0, 0.0), vec2f(0.0), 1.0, 1.0, 0.0, 0u, 0u, 0u, 0u, range);
  }
  if sort == 1u {
    let at = piece.first + item * 4u;
    let owner = city[at + 3u];
    let b = building_of(piece.buildings + (owner & 0xffffu) * 4u);
    let xz = piece.origin + pair(city[at + vertex % 3u]) * 0.125;
    var y = b.top;
    var normal = vec3f(0.0, 1.0, 0.0);
    var part = ROOF;
    if (b.look & 0xf00u) != 0u {
      y = in_roof(b, owner >> (16u + 5u * (vertex % 3u)));
      let first = pair(city[at]) * 0.125;
      let one = pair(city[at + 1u]) * 0.125 - first;
      let two = pair(city[at + 2u]) * 0.125 - first;
      let low = in_roof(b, owner >> 16u);
      let side = cross(vec3f(one.x, in_roof(b, owner >> 21u) - low, one.y),
        vec3f(two.x, in_roof(b, owner >> 26u) - low, two.y));
      normal = side / max(length(side), 1e-6);
      part = select(ROOF, GABLE, normal.y < 0.05);
    }
    let thing = is_thing(b.look);
    let told = select(0u, TOLD, !thing && (b.colours >> 16u) != 0u);
    return CityVertex(vec3f(xz.x, y, xz.y), normal,
      xz - select(vec2f(0.0), piece.origin + pair(b.colours) * 0.125, thing), b.turn, b.top - b.bottom, 0.0, b.look,
      select(b.colours, 0u, thing), 0u, (part << 12u) | told | (owner_in_key(piece, owner, b.look) << 16u), range);
  }
  let at = piece.first + item * 3u;
  let owner = city[at + 2u];
  let b = building_of(piece.buildings + (owner & 0xffffu) * 4u);
  let from_xz = piece.origin + pair(city[at]) * 0.125;
  let to_xz = piece.origin + pair(city[at + 1u]) * 0.125;
  let d = to_xz - from_xz;
  let wide = length(d);
  let out = vec3f(d.y, 0.0, -d.x) / wide;
  let corner = vertex % 6u;
  let right = ((0x16u >> corner) & 1u) != 0u;
  let up = ((0x34u >> corner) & 1u) != 0u;
  let look = b.look | (((owner >> 27u) & 15u) << 12u);
  let thing = is_thing(b.look);
  let colours = select(b.colours, 0u, thing);
  let key = ((owner >> 16u) & 0x7ffu) | (owner_in_key(piece, owner, b.look) << 16u);
  let height = b.foot - b.bottom;
  if sort == 2u {
    // Seen from the roof the wall runs from left to right: first the inner side, then the top.
    let along = select(from_xz, to_xz, right);
    let coping = vertex % 12u >= 6u;
    let edge = along - out.xz * select(THICK, 0.0, coping && up);
    let y = b.top + select(0.0, b.over, coping || up);
    return CityVertex(vec3f(edge.x, y, edge.y), select(-out, vec3f(0.0, 1.0, 0.0), coping),
      vec2f(select(0.0, wide, right), y - b.top), wide, height, 0.0, look, colours, 0u,
      key | (select(INNER, COPING, coping) << 12u), range);
  }
  // From outside the wall runs from its end on the left to its start on the right.
  let xz = select(to_xz, from_xz, right);
  let over = select(0.0, b.over, (piece.info & 0x400u) != 0u);
  let half = ((owner >> 27u) & 4u) != 0u;
  let y = select(b.bottom, select(b.foot, in_roof(b, 16u), half) + over, up);
  return CityVertex(vec3f(xz.x, y, xz.y), out, vec2f(select(wide, 0.0, right), y - b.bottom), wide, height, over,
    look, colours, b.floors, key, range);
}
