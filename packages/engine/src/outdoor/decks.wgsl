// Bridges, ramps and elevated railways: every straight piece of `StreetTileDesc.decks` is nine boxes pulled from a
// storage buffer: deck, two parapets or girders, and twice a crossbeam on two posts. Unused ones are a point.
// After land.wgsl.
struct DeckTile {
  origin: vec2f, // x and z of the tile's corner
}
@group(1) @binding(0) var<uniform> tile: DeckTile;
@group(1) @binding(1) var<storage, read> pieces: array<u32>;
@group(1) @binding(2) var<uniform> land: Land;
@group(1) @binding(3) var ground_heights: texture_2d<f32>;

const RAIL = 10u;
/** Parts, for the paint. */
const DECK = 0u;
const PARAPET = 1u;
const GIRDER = 2u;
const BEAM = 3u;
const POST = 4u;

fn ground_height(xz: vec2f) -> f32 {
  let last = f32(land.side - 1u);
  let q = clamp(ground_at(xz), vec2f(0.0), vec2f(last));
  let i = min(vec2u(q), vec2u(land.side - 2u));
  let f = q - vec2f(i);
  let a = mix(textureLoad(ground_heights, i, 0).r, textureLoad(ground_heights, i + vec2u(1u, 0u), 0).r, f.x);
  let b = mix(textureLoad(ground_heights, i + vec2u(0u, 1u), 0).r, textureLoad(ground_heights, i + vec2u(1u), 0).r, f.x);
  return mix(a, b, f.y);
}
fn pair(v: u32) -> vec2f {
  return vec2f(vec2i(i32(v << 16u) >> 16u, i32(v) >> 16u));
}

// What to go right from a joint of two pieces, a metre from the middle of either: the mitre between them. The
// pieces of a road lie in the buffer one after another.
fn mitre(side: vec2f, other: u32) -> vec2f {
  let d = pair(pieces[other + 1u]) - pair(pieces[other]);
  if dot(d, d) == 0.0 {
    return side;
  }
  let next = normalize(vec2f(-d.y, d.x));
  let c = dot(side, next);
  if c < 0.3 {
    return side;
  }
  return (side + next) / (1.0 + c);
}

struct DeckVertex {
  position: vec3f,
  normal: vec3f,
  object: vec3f, // metres along the stretch, right of the middle, over the deck's top
  look: u32, // kind | width in quarter metres << 8 | part << 16 | europe << 19 | seed << 20
}

const RAISED = 0x100000u; // `StreetFlag.raised`, as it lies in a piece
const HANGS = 0x800000u; // `StreetFlag.hangs`
const PAVED = 5u;
fn walk_wide(own: u32) -> f32 { // `walk_of` of streets_europe.wgsl
  switch own {
    case 3u: { return 0.9; }
    case 1u, 4u: { return 3.2; }
    case 5u: { return 3.4; }
    case 6u: { return 2.6; }
    default: { return 3.0; }
  }
}
// The pavements of a street on the ground: two boxes whose tops follow it.
fn raised_vertex(vertex: u32, instance: u32) -> DeckVertex {
  let none = DeckVertex(vec3f(0.0), vec3f(0.0, 1.0, 0.0), vec3f(0.0), 0u);
  let at = instance * 6u;
  let a = tile.origin + pair(pieces[at]) * 0.125;
  let b = tile.origin + pair(pieces[at + 1u]) * 0.125;
  let length = distance(a, b);
  if length < 0.05 {
    return none;
  }
  let dir = (b - a) / length;
  let side = vec2f(-dir.y, dir.x);
  let own = (pieces[at + 5u] & 0xffu) - 1u;
  let kerb = f32(pieces[at + 3u] & 0xffu) * 0.125;
  let wide = walk_wide(own);
  let flip = select(1.0, -1.0, vertex >= 36u);
  let face = (vertex % 36u) / 6u;
  let axis = face / 2u;
  let positive = (face & 1u) == 1u;
  if axis == 1u && !positive {
    return none;
  }
  let corner = vertex % 6u;
  var c = vec2f(f32((0x16u >> corner) & 1u), f32((0x34u >> corner) & 1u));
  if !positive {
    c = c.yx;
  }
  var t = vec3f(0.0);
  t[axis] = select(0.0, 1.0, positive);
  t[(axis + 1u) % 3u] = c.x;
  t[(axis + 2u) % 3u] = c.y;
  let far_end = t.x > 0.5;
  let before = instance > 0u && pieces[at - 5u] == pieces[at];
  let after = at + 12u <= arrayLength(&pieces) && pieces[at + 6u] == pieces[at + 1u];
  var right = side;
  if select(before, after, far_end) {
    right = mitre(side, select(at - 6u, at + 6u, far_end));
  }
  // Lower to the outside, so that rain runs into the street.
  let v = mix(select(-kerb - wide, kerb, flip > 0.0), select(-kerb, kerb + wide, flip > 0.0), t.z);
  let outer = abs(v) > kerb + 0.5 * wide;
  let sinks = (pieces[at + 5u] & select(256u, 512u, far_end)) != 0u;
  let high = select(select(0.13, 0.05, outer), 0.012, sinks);
  let xz = select(a, b, far_end) + right * v;
  let ground = ground_height(xz);
  let y = ground + select(-0.25, high, t.y > 0.5);
  var normal = vec3f(side.x, 0.0, side.y);
  if axis == 0u {
    normal = vec3f(dir.x, 0.0, dir.y);
  } else if axis == 1u {
    let slope = (ground_height(b) - ground_height(a)) / length;
    normal = normalize(vec3f(-slope * dir.x, 1.0, -slope * dir.y) + vec3f(side.x, 0.0, side.y) * flip * 0.03);
  }
  if !positive {
    normal = -normal;
  }
  let u = f32(pieces[at + 2u] & 0xffffu) * 0.125 + select(0.0, length, far_end);
  let look = pieces[at + 3u] & 0xffu;
  return DeckVertex(vec3f(xz.x, y, xz.y), normal, vec3f(u, abs(v) - kerb + f32(look) * 0.125, 0.0),
    ((pieces[at + 3u] >> 8u) & 0xffu) | (look << 8u) | (PAVED << 16u) | 0x80000u);
}

fn deck_vertex(vertex: u32, instance: u32) -> DeckVertex {
  if (pieces[instance * 6u + 4u] & RAISED) != 0u {
    return raised_vertex(vertex, instance);
  }
  let none = DeckVertex(vec3f(0.0), vec3f(0.0, 1.0, 0.0), vec3f(0.0), 0u);
  let box = vertex / 36u;
  let face = (vertex % 36u) / 6u;
  let at = instance * 6u;
  let a = tile.origin + pair(pieces[at]) * 0.125;
  let b = tile.origin + pair(pieces[at + 1u]) * 0.125;
  let shape = pieces[at + 3u];
  let seed = pieces[at + 4u] & 0xfffu;
  let europe = (pieces[at + 4u] >> 16u) & 8u; // `StreetFlag.europe`
  // Over New York the steps of an eighth of a metre are taken for metres.
  let along = f32(pieces[at + 2u] & 0xffffu) * select(1.0, 0.125, europe != 0u);
  let high = pieces[at + 5u];
  let length = distance(a, b);
  if length < 0.05 {
    return none;
  }
  let dir = (b - a) / length;
  let side = vec2f(-dir.y, dir.x);
  let kind = (shape >> 8u) & 0xffu;
  let rail = kind == RAIL;
  // A European town's bridge has pavements where its street has them, and what carries it is the game's to draw.
  let own = europe != 0u && !rail;
  let paved = own && kind >= 3u && kind <= 6u;
  let kerb = f32(shape & 0xffu) * 0.125;
  let half = select(kerb + select(0.6, 2.4, paved), 2.5, rail);
  // Over the sea; 0: on the ground.
  let sea = pair(high) * 0.1;
  let ground = vec2f(ground_height(a), ground_height(b));
  let over = select(max(sea - ground, vec2f(0.0)), vec2f(0.0), sea == vec2f(0.0));
  let hidden = max(over.x, over.y) < 0.6 && !own;
  // Heights depend on the end alone, so that pieces meet. A few millimetres by road keep twins from flickering.
  let lift = 0.1 + f32(seed & 7u) * 0.006;
  // It begins level with the street.
  let y = ground + over + select(vec2f(lift), vec2f(0.03), vec2<bool>(own) & (sea == vec2f(0.0)));
  let thick = select(select(1.1, 0.5, own), 0.3, rail);
  let two = f32(box & 1u) * 2.0 - 1.0; // the box on the left or the right

  var part = DECK;
  // Where no piece goes on, a little more, so that sharp turns close.
  let before = instance > 0u && pieces[at - 5u] == pieces[at];
  let after = at + 12u <= arrayLength(&pieces) && pieces[at + 6u] == pieces[at + 1u];
  var along_to = vec2f(select(-0.4, 0.0, before), length + select(0.4, 0.0, after));
  var across = vec2f(-half, half);
  var rise = vec2f(-thick, 0.0);
  var post = false;
  let hangs = (pieces[at + 4u] & HANGS) != 0u;
  if box > 0u && box < 3u {
    // Too low to pass under: whoever it hangs over drives across it, and a parapet would stand in the way.
    if hidden || (hangs && max(over.x, over.y) < 3.5) {
      return none;
    }
    part = select(PARAPET, GIRDER, rail);
    var edge = select(vec2f(half - 0.3, half), vec2f(2.35, 2.65), rail);
    if own {
      edge = vec2f(kerb + select(0.1, 0.0, paved), half);
    }
    let flip = select(1.0, -1.0, box == 1u);
    across = vec2f(min(flip * edge.x, flip * edge.y), max(flip * edge.x, flip * edge.y));
    rise = select(vec2f(-0.05, select(0.9, 0.16, own)), vec2f(-1.2, 0.08), rail);
  } else if box >= 3u {
    if own || hangs {
      return none;
    }
    // One support every 24 m of the stretch.
    let which = (box - 3u) / 3u;
    let us = ceil((along - 12.0) / 24.0) * 24.0 + 12.0 - along + 24.0 * f32(which);
    if (over.x + over.y) * 0.5 <= 3.5 || us >= length {
      return none;
    }
    let under = select(-thick, -1.2, rail);
    if (box - 3u) % 3u == 0u {
      part = BEAM;
      let wide = select(half - 0.2, 4.75, rail);
      along_to = us + vec2f(-0.6, 0.6) * select(1.0, 0.5, rail);
      across = vec2f(-wide, wide);
      rise = vec2f(under - select(0.9, 0.6, rail), under + 0.05);
    } else {
      part = POST;
      post = true;
      let thin = select(0.45, 0.225, rail);
      let out = select(max(half * 0.65, 0.5), 4.5, rail) * select(1.0, -1.0, (box - 3u) % 3u == 1u);
      along_to = vec2f(us - thin, us + thin);
      across = vec2f(out - thin, out + thin);
      let foot = a + dir * us + side * out;
      let top = mix(y.x, y.y, us / length) + under - 0.45;
      rise = vec2f(ground_height(foot) - 1.0, top);
      if rise.y <= rise.x {
        return none;
      }
    }
  }
  // Faces by axis (along, up, right) and end; corners counter clockwise from outside.
  let axis = face / 2u;
  let positive = (face & 1u) == 1u;
  if hidden && (axis != 1u || !positive) {
    return none;
  }
  let corner = vertex % 6u;
  var c = vec2f(f32((0x16u >> corner) & 1u), f32((0x34u >> corner) & 1u));
  if !positive {
    c = c.yx;
  }
  var t = vec3f(0.0);
  t[axis] = select(0.0, 1.0, positive);
  t[(axis + 1u) % 3u] = c.x;
  t[(axis + 2u) % 3u] = c.y;

  let u = mix(along_to.x, along_to.y, t.x);
  let v = mix(across.x, across.y, t.z);
  let line = mix(y.x, y.y, clamp(u / length, 0.0, 1.0));
  var height = line + mix(rise.x, rise.y, t.y);
  if post {
    height = mix(rise.x, rise.y, t.y);
  }
  var xz = a + dir * u + side * v;
  if box < 3u {
    // Deck and edges are cut where they meet their neighbours.
    let far_end = t.x > 0.5;
    var right = side;
    if select(before, after, far_end) {
      right = mitre(side, select(at - 6u, at + 6u, far_end));
    }
    xz = select(a, b, far_end) + dir * (u - select(0.0, length, far_end)) + right * v;
  }
  let slope = select((y.y - y.x) / length, 0.0, post);
  var normal = vec3f(0.0);
  if axis == 0u {
    normal = normalize(vec3f(dir.x, slope, dir.y));
  } else if axis == 1u {
    normal = normalize(vec3f(-slope * dir.x, 1.0, -slope * dir.y));
  } else {
    normal = vec3f(side.x, 0.0, side.y);
  }
  if !positive {
    normal = -normal;
  }
  return DeckVertex(vec3f(xz.x, height, xz.y), normal, vec3f(along + u, v, height - line),
    kind | ((shape & 0xffu) << 8u) | (part << 16u) | (europe << 16u) | (seed << 20u));
}

// In the sun's maps, see sun.wgsl.
struct SunView {
  x: vec4f,
  y: vec4f,
  depth: vec4f,
}
@group(2) @binding(0) var<uniform> sun_view: SunView;
@vertex
fn vs_sun(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32)
  -> @builtin(position) vec4f {
  let p = vec4f(deck_vertex(vertex, instance).position, 1.0);
  return vec4f(dot(sun_view.x, p), dot(sun_view.y, p), min(dot(sun_view.depth, p), 1.0), 1.0);
}
