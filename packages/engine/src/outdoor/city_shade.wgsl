// What buildings look like at a pixel. After city.wgsl and the helpers of surface.wgsl. No textures: a front is laid
// out from its building's kind, height and seed, so that floors and bays always fit the wall. Every pattern goes
// over into its mean where it gets finer than a pixel.
const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.0, 0.0),
);
// How much of the sun ledges, reveals and fire escapes of the front itself let through.
var<private> own_sun: f32 = 1.0;
// How far a pixel goes in the world.
var<private> footprint: vec3f;

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f, // walls: metres from the wall's end, above the ground; height of the building
  @location(3) @interpolate(flat) material: u32, // always 0
  @location(4) @interpolate(flat) look: u32,
  @location(5) previous_clip: vec4f, // prepass only
  @location(6) @interpolate(flat) range: vec2f,
  @location(7) @interpolate(flat) grid: vec4f, // bay, storey, height of the ground floor, of the crown
  @location(8) @interpolate(flat) wall: vec4f, // colour, length
  @location(9) @interpolate(flat) pane: vec4f, // window: share of the bay, of the storey, sill, depth of the reveal
  @location(10) @interpolate(flat) key: u32, // tells walls apart
}
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}

// The kinds of packages/newyork/tool/build.py.
const HOUSE = 0u;
const ROW = 1u;
const MASONRY = 2u;
const TOWER = 3u;
const GLASS = 4u;
const STONE = 5u;
const SHED = 6u;
const CIVIC = 7u;
const GARAGE = 8u;
// CityWall in api.ts, shifted into `look`.
const PARTY = 0x1000u;
const SHOPS = 0x2000u;
const GROUNDED = 0x80u;

// Bay, storey, ground floor, crown (cornice and parapet), metres.
const GRIDS = array<vec4f, 9>(
  vec4f(3.1, 2.9, 3.0, 0.4), vec4f(2.0, 3.4, 3.7, 1.0), vec4f(2.5, 3.15, 4.1, 1.1),
  vec4f(3.0, 3.2, 5.0, 1.6), vec4f(1.55, 3.9, 6.4, 3.0), vec4f(2.3, 3.65, 6.2, 1.7),
  vec4f(6.0, 5.0, 5.0, 0.7), vec4f(3.8, 4.8, 5.4, 1.8), vec4f(8.2, 3.1, 3.5, 1.1),
);
const PANES = array<vec4f, 9>(
  vec4f(0.32, 0.46, 0.85, 0.05), vec4f(0.5, 0.56, 0.65, 0.16), vec4f(0.44, 0.52, 0.75, 0.13),
  vec4f(0.66, 0.56, 0.75, 0.10), vec4f(0.955, 0.72, 0.95, 0.03), vec4f(0.52, 0.60, 0.80, 0.26),
  vec4f(0.0, 0.0, 0.0, 0.0), vec4f(0.42, 0.70, 0.85, 0.34), vec4f(0.93, 0.44, 1.15, 0.9),
);
// How bright a lit room is, next to a sun of 3.
const LAMP_LIGHT = 0.95;
// What the whole lit city throws back at walls and roofs, next to a lamp.
const GLOW = 0.0;
// Linear. Bricks, then stone and concrete, then what houses are clad with, then tints of glass.
const COLOURS = array<vec3f, 24>(
  vec3f(0.235, 0.083, 0.055), vec3f(0.165, 0.082, 0.056), vec3f(0.310, 0.130, 0.078), vec3f(0.385, 0.262, 0.160),
  vec3f(0.470, 0.400, 0.300), vec3f(0.205, 0.130, 0.095), vec3f(0.330, 0.185, 0.115), vec3f(0.520, 0.480, 0.420),
  vec3f(0.500, 0.440, 0.340), vec3f(0.440, 0.400, 0.330), vec3f(0.560, 0.520, 0.440), vec3f(0.360, 0.350, 0.330),
  vec3f(0.620, 0.600, 0.550), vec3f(0.480, 0.520, 0.500), vec3f(0.560, 0.480, 0.340), vec3f(0.330, 0.390, 0.430),
  vec3f(0.420, 0.300, 0.220), vec3f(0.700, 0.680, 0.640), vec3f(0.120, 0.200, 0.260), vec3f(0.100, 0.190, 0.180),
  vec3f(0.150, 0.170, 0.190), vec3f(0.170, 0.120, 0.080), vec3f(0.060, 0.075, 0.090), vec3f(0.200, 0.260, 0.300),
);

fn city_hash(a: u32, b: u32, c: u32) -> f32 {
  var h = a * 374761393u + b * 668265263u + c * 2147483647u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return f32((h ^ (h >> 16u)) >> 8u) / 16777216.0;
}
// RGB565 as linear light.
fn from_565(c: u32) -> vec3f {
  let v = vec3f(f32(c >> 11u) / 31.0, f32((c >> 5u) & 63u) / 63.0, f32(c & 31u) / 31.0);
  let linear = v * v * (0.7 + 0.3 * v) * 0.8 + 0.015;
  // The map says "red" where a wall is brick: nothing on a street is that pure.
  let grey = dot(linear, vec3f(0.3, 0.6, 0.1));
  return min(mix(vec3f(grey), linear, 0.62), vec3f(0.6));
}

fn colour_of(kind: u32, seed: u32, told: u32) -> vec3f {
  if told != 0u {
    return from_565(told);
  }
  let pick = city_hash(seed, 1u, 7u);
  var first = 0.0;
  var count = 7.0;
  switch kind {
    case 0u: { first = 12.0; count = 6.0; }
    case 3u: { first = 3.0; count = 9.0; }
    case 4u: { first = 18.0; count = 6.0; }
    case 5u, 7u: { first = 8.0; count = 3.0; }
    case 6u, 8u: { first = 9.0; count = 4.0; }
    default: {}
  }
  let tone = 0.82 + 0.36 * city_hash(seed, 2u, 7u);
  let warm = city_hash(seed, 3u, 7u) - 0.5;
  return COLOURS[u32(first + pick * count * 0.999)] * tone * vec3f(1.0 + 0.1 * warm, 1.0, 1.0 - 0.12 * warm);
}

// The layout of a wall, the same for all of its corners.
fn vary(in: CityVertex) -> Varying {
  var out: Varying;
  out.clip = g.view_proj * vec4f(in.position, 1.0);
  out.world = in.position;
  out.normal = in.normal;
  out.look = in.look;
  out.range = in.range;
  out.key = in.key;
  let kind = min(in.look & 0x7fu, 8u);
  let seed = in.look >> 16u;
  let part = (in.key >> 12u) & 7u;
  out.wall = vec4f(colour_of(kind, seed, select(in.colours & 0xffffu, in.colours >> 16u, part == ROOF)), in.wide);
  // Walls start under the ground, which slopes.
  let sunk = select(0.0, 4.0, (in.look & GROUNDED) != 0u);
  let height = in.height - sunk;
  out.object = vec3f(in.facade.x, in.facade.y - select(0.0, sunk, part == WALL), height + in.over);
  if (in.look & 0x7fu) >= TOWN {
    return town_vary(in, out, part, height);
  }
  if part != WALL || (in.look & 0x7fu) > GARAGE {
    return out;
  }
  var grid = GRIDS[kind];
  var pane = PANES[kind];
  let vary_x = city_hash(seed, 4u, 7u);
  let vary_y = city_hash(seed, 5u, 7u);
  grid.x *= 0.88 + 0.3 * vary_x;
  pane.x *= 0.9 + 0.2 * vary_y;
  if sunk == 0.0 {
    grid.z = 0.0; // an upper part of a building
  }
  if height < grid.z + grid.y * 0.7 + grid.w {
    grid.w = min(grid.w, height * 0.2);
    grid.z = height - grid.w;
  }
  let rest = height - grid.z - grid.w;
  let known = f32(in.floors) - select(0.0, 1.0, grid.z > 0.0);
  let floors = max(1.0, round(select(rest / grid.y, known, known > 0.0 && rest / known > 2.4 && rest / known < 6.0)));
  grid.y = max(rest / floors, 0.01);
  grid.x = in.wide / max(1.0, round(in.wide / grid.x));
  // A bit of wall between two corners has no room for a window.
  if in.wide < 1.3 {
    pane.x = select(0.0, pane.x, kind == GLASS);
  }
  // Low houses have no windows towards a neighbour; a tower looks over it.
  if (in.look & PARTY) != 0u && height < 48.0 && kind != GLASS {
    pane.x = 0.0;
  }
  grid.w += in.over;
  out.grid = grid;
  out.pane = pane;
  return out;
}

// How much of a pixel of width `w` around x lies in the middle `share` of each unit.
fn covered(x: f32, w: f32, share: f32) -> f32 {
  let half = 0.5 * share;
  let d = abs(fract(x) - 0.5);
  let sharp = saturate((half - d) / max(w, 1e-4) + 0.5);
  return mix(sharp, share, smoothstep(0.35, 0.9, w));
}
// 1 between two heights, softened over a pixel.
fn band(y: f32, low: f32, high: f32, w: f32) -> f32 {
  return saturate((y - low) / w + 0.5) * saturate((high - y) / w + 0.5);
}
struct RoomLamp {
  colour: vec3f,
  on: f32,
}
// How many of an office's lamps burn late: few in most, many in some.
fn busy(seed: u32) -> f32 {
  let h = city_hash(seed, 11u, 7u);
  return 0.05 + 0.5 * h * h;
}
// Who still has light: offices by whole parts of a floor and white, homes one by one and warm.
fn lamp_in(kind: u32, seed: u32, key: u32, cell: vec2i) -> RoomLamp {
  let x = u32(cell.x + 4096);
  let y = u32(cell.y + 64);
  let own = city_hash(x + key * 131u, y, seed);
  if kind == TOWER || kind == GLASS || kind == STONE || kind == CIVIC {
    let late = 1.0 - 1.25 * busy(seed);
    let part = city_hash((x >> 3u) + key * 131u, y, seed + 17u);
    let on = step(late, part) * step(0.14, own) + step(0.965, own);
    let cool = mix(vec3f(1.0, 0.76, 0.48), vec3f(0.92, 0.96, 0.94), city_hash(seed, y, 5u));
    return RoomLamp(cool * (0.65 + 0.35 * own), min(on, 1.0));
  }
  let warm = mix(vec3f(1.0, 0.52, 0.22), vec3f(1.0, 0.76, 0.48), city_hash(x, y, seed + 3u));
  return RoomLamp(warm * (0.35 + 0.65 * city_hash(x, y, seed + 9u)), step(1.0 - 0.42, own));
}
// What a street's lamps throw on the fronts along it, `even` of it everywhere. From afar the feet of the houses are all
// that one sees of most streets: in a vista they are bright there and dark above, so that streets read as lines.
fn street_glow(y: f32, fall: f32, even: f32) -> vec3f {
  let before = vec3f(1.0, 0.56, 0.25) * (0.10 * exp(-max(y, 0.0) / fall) + even);
  let lines = vec3f(1.0, 0.74, 0.46) * (0.75 * exp(-max(y, 0.0) / 5.0) + 0.3 * even);
  return mix(before, lines, day.vista);
}

// Windows of a far front as one reads them: an office lights floors, in long runs of one colour; a home lights single
// rooms, most of them warm. Between two sizes of group it fades, so that nothing jumps when one comes closer.
fn lamps_grouped(office: bool, seed: u32, key: u32, q: vec2f, wide: vec2f) -> vec3f {
  let size = log2(max(wide, vec2f(1.0)));
  let low = floor(size);
  let part = size - low;
  var sum = vec3f(0.0);
  for (var i = 0u; i < 2u; i++) {
    let level = low + f32(i);
    let share = mix(1.0 - max(part.x, part.y), max(part.x, part.y), f32(i));
    let run = exp2(level + select(vec2f(0.0), vec2f(3.0, 0.0), office));
    let block = vec2u(vec2i(floor(q / run)) + 4096);
    let own = city_hash(block.x + key * 131u, block.y, seed + 41u);
    let tone = city_hash(block.x + key * 131u, block.y, seed + 43u);
    // How much of the group is lit: all or nothing for one window, ever closer to the mean for many.
    let even = saturate((level.x + level.y) / 7.0);
    let mean = select(0.2, 0.6 * busy(seed), office);
    let on = mix(smoothstep(1.0 - mean - 0.04, 1.0 - mean + 0.04, own), mean * (0.5 + own), even);
    let warm = mix(vec3f(1.0, 0.62, 0.32), vec3f(1.0, 0.78, 0.52), tone);
    let cool = mix(vec3f(1.0, 0.86, 0.68), vec3f(0.82, 0.93, 1.0), step(0.6, city_hash(seed, block.y, 5u)));
    sum += share * on * select(warm * 1.7, cool * 1.35, office);
  }
  return sum;
}

// The same where windows are finer than a pixel: blocks of 2, 4, 8 ... windows with a brightness of their own, ever
// closer to the mean, so that a front far away still looks inhabited. `q`: window and floor, `wide`: windows to a pixel.
fn lamps_far(kind: u32, seed: u32, key: u32, q: vec2f, wide: vec2f) -> vec3f {
  let office = kind == TOWER || kind == GLASS || kind == STONE || kind == CIVIC;
  let share = select(0.42, busy(seed), office);
  let colour = select(vec3f(1.0, 0.50, 0.21) * 0.75, mix(vec3f(1.0, 0.70, 0.40), vec3f(0.95, 0.92, 0.85), city_hash(seed, 16u, 7u)) * 0.9, office);
  let step_out = max(ceil(log2(max(wide, vec2f(1.0)))), vec2f(0.0));
  if day.vista > 0.0 {
    return lamps_grouped(office, seed, key, q, wide);
  }
  let block = vec2u(vec2i(floor(q / exp2(step_out))) + 4096);
  let own = city_hash(block.x + key * 131u, block.y, seed + 41u);
  // Few bright points with dark between them, evening out with the distance; the mean stays.
  let k = max(5.0 - 0.7 * (step_out.x + step_out.y), 1.5);
  return colour * min(share * (k + 1.0) * pow(own, k), 1.6) * 0.5;
}

// A room behind a window, by the ray through the pane. `at`: metres from the room's middle and above its floor.
fn room(kind: u32, seed: u32, key: u32, cell: vec2i, at: vec2f, ray: vec3f, size: vec2f, lamp: RoomLamp, daylight: vec3f) -> vec3f {
  let own = vec2u(u32(cell.x + 4096) + key * 131u, u32(cell.y + 64));
  let pick = city_hash(own.x, own.y, seed + 21u);
  let office = kind == TOWER || kind == GLASS || kind == STONE;
  let deep = select(4.2, 7.5, office);
  let away = max(ray.z, 0.02);
  let side = (sign(ray.x) * size.x * 0.5 - at.x) / select(ray.x, 1e-4, abs(ray.x) < 1e-4);
  let level = select(at.y / max(-ray.y, 1e-4), (size.y - 0.35 - at.y) / max(ray.y, 1e-4), ray.y > 0.0);
  let back = deep / away;
  let t = max(min(min(side, level), back), 0.0);
  let hit = vec3f(at + ray.xy * t, ray.z * t);
  var paint = mix(vec3f(0.62, 0.56, 0.47), vec3f(0.55, 0.60, 0.62), pick);
  paint = mix(paint, vec3f(0.45, 0.24, 0.18), step(0.86, pick) * select(1.0, 0.0, office));
  var glow = 0.0;
  if level < min(side, back) {
    if ray.y > 0.0 {
      paint = vec3f(0.72);
      // Strips of light in an office's ceiling, a round lamp in a home's.
      let strips = step(abs(fract(hit.z / 2.4) - 0.5), 0.07) * step(abs(hit.x), size.x * 0.36);
      glow = select(smoothstep(0.35, 0.2, length(vec2f(hit.x, hit.z - deep * 0.5))), strips, office) * 5.0;
    } else {
      paint = mix(vec3f(0.24, 0.15, 0.09), vec3f(0.17, 0.18, 0.2), select(pick, 0.9, office));
    }
  } else if back < side {
    // Things along the far wall: a door, a picture, shelves.
    let spot = floor(vec2f(hit.x * 1.1, hit.y * 1.3));
    let thing = city_hash(u32(spot.x + 64.0) + own.x * 7u, u32(spot.y + 8.0), own.y + seed);
    paint *= select(1.0, 0.35 + 0.8 * thing, thing > 0.55 && hit.y < 2.2);
  }
  // Desks, tables and people's backs, cut out at a plane in the middle of the room.
  let middle = deep * (0.25 + 0.3 * pick);
  let seen = at + ray.xy * (middle / away);
  if middle < hit.z && abs(seen.x) < size.x * 0.5 {
    let lump = city_hash(u32(floor(seen.x * 1.7) + 64.0) + own.x * 13u, own.y, seed + 33u);
    if seen.y > 0.0 && seen.y < 0.45 + 0.9 * lump * lump {
      paint = vec3f(0.10, 0.085, 0.075) * (0.6 + lump);
      glow = 0.0;
    }
  }
  let far = hit.z / deep;
  let lit = lamp.colour * lamp.on * LAMP_LIGHT * (0.75 + 0.45 * hit.y / size.y);
  return paint * (daylight * mix(0.85, 0.16, sqrt(far)) + lit) + lamp.colour * lamp.on * glow * LAMP_LIGHT;
}

struct Front {
  base: vec3f,
  rough: f32,
  normal: vec3f,
  f0: vec3f,
}

// Bricks with their joints, seen only from close by.
fn bricks(p: vec2f, w: vec2f, seed: u32) -> f32 {
  let size = vec2f(0.215, 0.075);
  let fine = 1.0 - smoothstep(0.25, 0.7, max(w.x / size.x, w.y / size.y));
  if fine <= 0.0 {
    return 1.0;
  }
  let row = floor(p.y / size.y);
  let q = vec2f(p.x / size.x + 0.5 * (row - 2.0 * floor(row * 0.5)), p.y / size.y);
  let joint = min(covered(q.x, w.x / size.x, 0.95), covered(q.y, w.y / size.y, 0.87));
  let own = city_hash(u32(vec2i(floor(q)).x + 65536), u32(i32(row) + 4096), seed);
  return mix(1.0, mix(1.18, 0.9 + 0.2 * own, joint), fine);
}

// Iron stairs and landings one metre in front of the wall, at a place on that plane: how much of it is iron.
fn escape(p: vec2f, storey: f32, half_wide: f32, w: vec2f) -> f32 {
  if abs(p.x) > half_wide || storey <= 0.0 {
    return 0.0;
  }
  let y = fract(p.y / storey) * storey;
  let bars = covered(p.x / 0.13, w.x / 0.13, 0.16);
  let floor_slab = band(y, -0.02, 0.09, w.y);
  let rail = band(y, 0.98, 1.05, w.y);
  let stair_x = (p.x / half_wide * 0.5 + 0.5);
  let odd = floor(p.y / storey) - 2.0 * floor(floor(p.y / storey) * 0.5);
  let rise = select(stair_x, 1.0 - stair_x, odd > 0.5) * storey;
  let stair = band(y, rise - 0.14, rise + 0.1, w.y);
  return max(max(floor_slab, rail), max(bars * step(y, 1.0), stair));
}

// `w`: how much of the wall a pixel covers.
fn front_of(in: Varying, kind: u32, seed: u32, w: vec2f) -> Front {
  let up = vec3f(0.0, 1.0, 0.0);
  let n = normalize(in.normal);
  let t = vec3f(-n.z, 0.0, n.x);
  let u = in.object.x;
  let y = in.object.y;
  let height = in.object.z;
  let length = in.wall.w;
  let bay = in.grid.x;
  let storey = in.grid.y;
  let base_top = in.grid.z;
  let crown_from = height - in.grid.w;
  let pane = in.pane;
  let night = g.lamps;
  let key = in.key & 0x7ffu;

  // The ray and the sun in the wall's space: along it, up, into it (the sun: out of it).
  let d = normalize(in.world - g.camera);
  let ray = vec3f(dot(d, t), d.y, max(-dot(d, n), 0.02));
  let sun = vec3f(dot(day.sun_direction, t), day.sun_direction.y, dot(day.sun_direction, n));
  let slant = sun.xy / max(sun.z, 0.04); // metres of shade per metre that something stands out

  let on_ground = y < base_top;
  let shops = (in.look & SHOPS) != 0u && base_top > 0.0;
  let bald = pane.x == 0.0;

  // Which window this is, and where in its cell.
  var cell_size = vec2f(bay, storey);
  var q = vec2f(u / bay, (y - base_top) / storey);
  var open = vec2f(pane.x * bay, pane.y * storey); // the window's size
  var sill = pane.z;
  var reveal = pane.w;
  var lobby = false;
  if on_ground {
    cell_size = vec2f(bay, base_top);
    q.y = y / base_top;
    sill = select(1.0, 0.45, shops);
    open.y = min(base_top - sill - 0.9, select(open.y, 2.9, shops));
    if shops || kind == TOWER || kind == GLASS {
      // Wide panes between piers.
      let wide = length / max(1.0, round(length / 4.6));
      cell_size.x = wide;
      q.x = u / wide;
      open.x = select(0.0, wide - 0.55, !bald);
      open.y = base_top - sill - 1.25;
      lobby = !shops;
    }
  }
  let cell = vec2i(floor(q)) + vec2i(0, select(1, 0, on_ground));
  let from_middle = (fract(q.x) - 0.5) * cell_size.x;
  let above_floor = fract(q.y) * cell_size.y;
  let crown = y > crown_from;
  let windowed = select(1.0, 0.0, crown || bald || y < 0.0);
  let own = city_hash(u32(cell.x + 4096) + key * 131u, u32(cell.y + 64), seed + 1u);

  // The share of the pixel that is window, right at any distance.
  let across = covered(q.x, w.x / cell_size.x, open.x / cell_size.x);
  let centre = (sill + 0.5 * open.y) / cell_size.y;
  let rise = covered(q.y - centre + 0.5, w.y / cell_size.y, open.y / cell_size.y);
  var glazed = across * rise * windowed;
  let near = 1.0 - smoothstep(0.12, 0.35, max(w.x / cell_size.x, w.y / cell_size.y));

  // --- the wall ---
  let is_brick = kind == ROW || kind == MASONRY || (kind == TOWER && city_hash(seed, 6u, 7u) > 0.5);
  var wall = in.wall.rgb;
  let trim = select(mix(wall, vec3f(0.5, 0.45, 0.37), 0.7), vec3f(0.62, 0.61, 0.58), kind == HOUSE);
  var rough = 0.86;
  if kind == GLASS {
    wall = mix(vec3f(0.06), vec3f(0.34, 0.35, 0.36), city_hash(seed, 8u, 7u)); // the frame
    rough = 0.42;
  }
  // Between windows one over the other: metal or darker stone in some, all of it in a curtain wall.
  let spandrel_kind = city_hash(seed, 9u, 7u);
  if !on_ground && !crown && windowed > 0.0 {
    if kind == GLASS {
      let tint = in.wall.rgb;
      wall = mix(wall, tint * (0.5 + 0.9 * spandrel_kind), across * (1.0 - rise));
      rough = mix(rough, 0.16, across);
    } else if (kind == STONE || kind == TOWER) && spandrel_kind > 0.45 {
      wall = mix(wall, wall * mix(vec3f(0.35, 0.37, 0.38), vec3f(0.7), spandrel_kind), across * (1.0 - rise));
    }
  }
  if kind == HOUSE {
    // Boards.
    let boards = 1.0 - covered(y / 0.19, w.y / 0.19, 0.86);
    wall *= 1.0 - 0.35 * boards * step(0.35, city_hash(seed, 6u, 7u));
  } else if is_brick {
    wall *= bricks(vec2f(u, y), w, seed);
  } else if kind == STONE || kind == CIVIC {
    let joint = min(covered(y / 0.62, w.y / 0.62, 0.975), covered(u / 1.25 + 0.5 * floor(y / 0.62), w.x / 1.25, 0.985));
    wall *= mix(0.72, 1.0, joint);
  } else if kind == SHED {
    wall *= 0.86 + 0.14 * covered(u / 0.3, w.x / 0.3, 0.5) / 0.5;
  }
  // Rain and soot: streaks from ledges and sills, darker towards the ground.
  let stain = noise(vec2f(u * 0.9 + f32(key & 255u), y * 0.11)) * 0.6 + noise(vec2f(u, y) * 0.23 + f32(seed & 63u)) * 0.4;
  let dirt = city_hash(seed, 12u, 7u);
  if kind != GLASS {
    wall *= 1.0 - (0.10 + 0.32 * dirt) * smoothstep(0.25, 0.95, stain);
    wall *= mix(0.82, 1.0, smoothstep(0.0, 7.0, y));
  }
  if bald && kind != SHED && kind != GLASS {
    // Party walls were never meant to be seen: patched brick, old paint.
    let patched = noise(vec2f(u * 0.31 + f32(seed & 127u), y * 0.43));
    wall = mix(wall, mix(vec3f(0.24, 0.13, 0.09), vec3f(0.40, 0.37, 0.33), step(0.5, dirt)), 0.65)
      * (0.95 + 0.1 * smoothstep(0.35, 0.65, patched));
  }

  // --- ledges: each a lighter band that throws a shade on what is under it ---
  var shade = 1.0;
  let ledge_out = select(select(0.12, 0.55, kind == ROW || kind == CIVIC), 0.9, (kind == MASONRY || kind == STONE) && dirt > 0.5);
  if !bald && kind != GLASS && kind != SHED && kind != GARAGE {
    let lip = band(y, crown_from, crown_from + 0.62 * in.grid.w, w.y);
    wall = mix(wall, trim * (0.8 + 0.3 * smoothstep(crown_from, height, y)), lip);
    if kind == ROW || kind == MASONRY {
      // Brackets under the cornice.
      let brackets = covered(u / 0.62, w.x / 0.62, 0.3);
      wall *= 1.0 - 0.45 * band(y, crown_from, crown_from + 0.3, w.y) * (1.0 - brackets);
    }
    let reach = ledge_out * max(slant.y, 0.0);
    shade *= 1.0 - band(y, crown_from - reach, crown_from, max(w.y, 0.08));
    if base_top > 0.0 && height > 9.0 && kind != HOUSE {
      let course = band(y, base_top - 0.32, base_top, w.y);
      wall = mix(wall, trim, course);
      shade *= 1.0 - band(y, base_top - 0.32 - 0.22 * max(slant.y, 0.0), base_top - 0.32, max(w.y, 0.05));
    }
    // Lintels and sills.
    if windowed > 0.0 && !on_ground {
      let beside = covered(q.x, w.x / cell_size.x, min(open.x / cell_size.x + 0.12, 0.98));
      let tops = band(above_floor, sill + open.y, sill + open.y + 0.24, w.y);
      let ledge = band(above_floor, sill - 0.13, sill, w.y);
      wall = mix(wall, trim, beside * max(tops * step(0.3, spandrel_kind), ledge));
    }
  }

  var out = Front(wall, rough, n, vec3f(0.04));
  let tint = in.wall.rgb;
  // Coated panes of new towers mirror far more than an old window.
  var mirror = vec3f(0.045);
  if kind == GLASS {
    mirror = 0.07 + tint * 0.75;
  } else if kind == TOWER {
    mirror = vec3f(0.07);
  }
  material.emissive = vec3f(0.0);

  if kind == GARAGE && !crown && !on_ground && !bald {
    // Open decks: dark, with lamps.
    out.base = mix(wall, vec3f(0.035), glazed);
    own_sun = mix(shade, 0.15 * shade, glazed);
    material.emissive = vec3f(0.8, 0.85, 0.75) * 0.12 * night * glazed;
    return out;
  }
  if kind == SHED && on_ground && !bald {
    // Roller gates in some bays.
    let gate = step(0.55, own) * covered(q.x, w.x / cell_size.x, 0.62) * band(y, -4.0, 3.6, w.y);
    let slats = 0.8 + 0.2 * covered(y / 0.22, w.y / 0.22, 0.6) / 0.6;
    out.base = mix(wall, mix(vec3f(0.32, 0.34, 0.35), vec3f(0.16, 0.2, 0.26), own) * slats, gate);
  }

  // --- the windows ---
  // Machine floors of tall towers: louvres instead of glass.
  let levels = (crown_from - base_top) / storey;
  let row = f32(cell.y) - 1.0;
  let machines = (kind == GLASS || kind == TOWER) && levels > 24.0 && !on_ground
    && abs(row - floor(levels * 0.5)) < 1.0;
  if machines {
    out.base = mix(vec3f(0.05), vec3f(0.17), covered(y / 0.35, w.y / 0.35, 0.5));
    out.rough = 0.6;
    glazed = 0.0;
  }
  let lamp = lamp_in(kind, seed, key, cell);
  let always = select(0.0, 1.0, lobby || (shops && on_ground));
  let per_pixel = w / cell_size;
  var glow = mix(lamps_far(kind, seed, key, q, per_pixel), lamp.colour * lamp.on, 1.0 - smoothstep(0.5, 1.1, max(per_pixel.x, per_pixel.y)));
  if always > 0.0 {
    glow = mix(vec3f(1.0, 0.78, 0.5), vec3f(1.0, 0.93, 0.82), own) * 1.35;
  }
  // What stands behind the panes, as a mean: dark, a blind in some.
  let blind = 0.5 * city_hash(u32(cell.x + 4096), u32(cell.y + 64) + key * 57u, seed + 5u);
  var inside = vec3f(0.030, 0.032, 0.034) + vec3f(0.10, 0.095, 0.085) * blind * select(1.0, 0.35, kind == GLASS);
  // After sunset `day.sky` grows, for the picture's sake: rooms do not get lighter by it.
  let daylight = min(day.sky, 3.2) * (1.0 - 0.8 * g.lamps) * 0.055 * vec3f(0.95, 1.0, 1.06) + day.sun_color * (0.018 * day.sun_on * max(sun.z, 0.15));
  var light = glow * night * 0.85 * LAMP_LIGHT;
  var pane_normal = n;
  var pane_rough = select(0.09, 0.05, kind == GLASS);

  if near > 0.0 && glazed > 0.0 {
    let half = open * 0.5;
    let on_wall = vec2f(from_middle, above_floor - sill - half.y); // from the window's middle
    let behind = on_wall + ray.xy / ray.z * reveal;
    let past = abs(behind) - half;
    let soft = max(w.x, w.y);
    if max(past.x, past.y) > 0.0 {
      // The side of the hole in the wall.
      let sideways = past.x > past.y;
      let hit = select(mix(t * -sign(behind.x), n, 0.2), mix(up * -sign(behind.y), n, 0.2), !sideways);
      let cheek = wall * 0.75;
      out.base = mix(out.base, cheek, near * glazed);
      out.normal = normalize(mix(n, hit, near * glazed));
      own_sun = mix(shade, 0.35 * shade, near * glazed);
      glazed *= 1.0 - near;
    } else {
      // Frames: a bar in the middle of sash windows, thin posts in wide ones.
      let edge = min(-past.x, -past.y);
      let post = open.x / max(1.0, round(open.x / 1.3));
      let beside = abs(fract(behind.x / post + select(0.5, 0.0, fract(round(open.x / 1.3) * 0.5) > 0.25)) - 0.5) * post;
      var bar = max(saturate((0.055 - edge) / soft + 0.5), saturate((0.03 - (0.5 * post - beside)) / soft + 0.5) * select(0.0, 1.0, open.x > 1.7));
      if kind == HOUSE || kind == ROW || kind == MASONRY {
        bar = max(bar, saturate((0.035 - abs(behind.y)) / soft + 0.5) * select(1.0, 0.0, on_ground && shops));
      }
      if kind == GLASS {
        bar = 0.0;
      }
      let frame = mix(vec3f(0.06, 0.06, 0.065), vec3f(0.55, 0.54, 0.5), step(0.45, city_hash(seed, 13u, 7u)));
      // The sun reaches the pane where it comes past the wall.
      let sunny = abs(behind + slant * reveal) - half;
      let free = saturate(0.5 - max(sunny.x, sunny.y) / max(soft, 0.02));
      own_sun = mix(shade, shade * free, near * glazed);
      if PAINT {
        // Blinds hang from the top, curtains at the sides of a home.
        let drop = select(0.0, blind * 1.7, blind > 0.12) * open.y;
        let from_top = half.y - behind.y;
        let hangs = from_top < drop && always == 0.0;
        let curtain = half.x - abs(behind.x) < 0.16 * open.x && (kind <= MASONRY) && own > 0.35 && always == 0.0;
        if hangs || curtain {
          let cloth = mix(vec3f(0.55, 0.52, 0.45), vec3f(0.42, 0.45, 0.47), own) * (0.85 + 0.15 * sin(select(behind.x * 45.0, behind.y * 90.0, hangs) ) * near);
          inside = cloth * (daylight * 1.6 + lamp.colour * lamp.on * night * 0.4 * LAMP_LIGHT);
        } else {
          let size = vec2f(max(cell_size.x, 2.6), cell_size.y);
          let lamp_here = RoomLamp(select(lamp.colour * 0.8, glow, always > 0.0), select(lamp.on * night, max(night, 0.25), always > 0.0));
          inside = room(kind, seed, key, cell, vec2f(behind.x, behind.y + half.y + sill), ray, size, lamp_here, daylight * 1.7);
        }
        light = mix(light, inside, near);
        inside = mix(vec3f(0.03), vec3f(0.0), near);
      }
      out.base = mix(out.base, frame, bar * near * glazed);
      glazed *= 1.0 - bar * near;
    }
  } else {
    own_sun = shade * mix(1.0, 0.8, glazed * step(0.05, reveal));
  }
  // No pane hangs quite straight, so the sky breaks up in a front of glass.
  let lean = vec2f(own, city_hash(u32(cell.x + 4096), u32(cell.y + 64), key + 77u)) - 0.5;
  let wave = select(0.018, 0.010, kind == GLASS);
  let settled = 1.0 - smoothstep(0.3, 0.9, max(w.x / cell_size.x, w.y / cell_size.y));
  pane_normal = normalize(n + (t * lean.x + up * lean.y) * wave * settled);
  pane_rough = mix(0.14, pane_rough, settled);

  let through = 1.0 - 1.4 * dot(mirror, vec3f(0.33));
  out.base = mix(out.base, inside, glazed);
  material.emissive = light * through * glazed;
  out.normal = normalize(mix(out.normal, pane_normal, glazed));
  out.rough = mix(out.rough, pane_rough, glazed);
  out.f0 = mix(out.f0, mirror, glazed);

  // Street lamps light the lowest floors, and some towers their crown.
  if night > 0.0 {
    var bounced = street_glow(y, 11.0, GLOW) * select(1.0, 0.3, bald);
    if height > 110.0 && crown && city_hash(seed, 18u, 7u) > 0.5 {
      bounced += mix(vec3f(1.0, 0.72, 0.42), vec3f(0.75, 0.88, 1.0), step(0.75, city_hash(seed, 19u, 7u))) * 0.9 * exp((y - height) * 0.35);
    }
    material.emissive += out.base * bounced * (night * LAMP_LIGHT);
  }

  // --- in front of the wall ---
  if shops && on_ground && !bald {
    // The sign over the panes, lit at night, and an awning over some.
    let sign_band = band(y, base_top - 1.15, base_top - 0.4, w.y) * covered(q.x, w.x / cell_size.x, 0.94);
    let paint = COLOURS[u32(own * 17.9)] * vec3f(0.9, 0.95, 1.1) * select(0.35, 1.0, own > 0.4);
    out.base = mix(out.base, paint, sign_band);
    out.rough = mix(out.rough, 0.5, sign_band);
    material.emissive = mix(material.emissive, paint * 1.5 * night * LAMP_LIGHT, sign_band);
    if own > 0.62 {
      let cloth = band(y, base_top - 1.95, base_top - 1.1, w.y) * covered(q.x, w.x / cell_size.x, 0.86);
      let stripes = mix(1.0, 0.45 + 0.55 * covered(u / 0.7, w.x / 0.7, 0.5) / 0.5, step(0.8, own));
      out.base = mix(out.base, paint.zyx * stripes + 0.03, cloth);
      out.normal = normalize(mix(out.normal, normalize(n + up * 0.9), cloth));
      out.f0 = mix(out.f0, vec3f(0.03), cloth);
      out.rough = mix(out.rough, 0.9, cloth);
      material.emissive *= 1.0 - cloth;
      own_sun = mix(own_sun, 1.0, cloth);
      own_sun *= 1.0 - 0.9 * band(y, base_top - 1.95 - 1.1 * max(slant.y, 0.0), base_top - 1.95, max(w.y, 0.05));
    }
  }
  // Fire escapes on old walk-ups: a layer of iron out in front, and its shade.
  if (kind == ROW || kind == MASONRY) && !bald && levels > 1.5 && levels < 7.6 && length > 5.0
    && city_hash(seed, 14u, key) > select(0.72, 0.45, kind == MASONRY) {
    let place = floor(length / bay * (0.25 + 0.5 * city_hash(seed, 15u, 7u))) * bay;
    let half_wide = min(bay * 1.0, 2.4);
    let spot_at = vec2f(u - place, y - base_top);
    let hung = spot_at - ray.xy / ray.z * 0.9;
    let fades = 1.0 - smoothstep(0.05, 0.16, max(w.x, w.y));
    if hung.y > 0.0 && hung.y < crown_from - base_top - 0.6 {
      let iron = mix(0.16 * step(abs(hung.x), half_wide), escape(hung, storey, half_wide, w), fades);
      out.base = mix(out.base, vec3f(0.035, 0.03, 0.028), iron);
      out.normal = normalize(mix(out.normal, n, iron));
      out.f0 = mix(out.f0, vec3f(0.04), iron);
      out.rough = mix(out.rough, 0.6, iron);
      material.emissive *= 1.0 - iron;
    }
    let shaded = spot_at + slant * 0.9;
    if shaded.y > 0.0 && shaded.y < crown_from - base_top - 0.6 {
      own_sun *= 1.0 - 0.85 * mix(0.2 * step(abs(shaded.x), half_wide), escape(shaded, storey, half_wide, w + 0.03), fades);
    }
  }
  return out;
}

fn surface(in: Varying) -> Surface {
  let w = max(fwidth(in.object.xy), vec2f(1e-4));
  footprint = max(fwidth(in.world), vec3f(1e-4));
  let kind = min(in.look & 0x7fu, 8u);
  let seed = in.look >> 16u;
  material = materials[0];
  let part = (in.key >> 12u) & 7u;
  if (in.look & 0x7fu) >= TOWN {
    return town_surface(in, seed, part, w);
  }
  if part == GABLE && (in.look & 0x7fu) <= 17u {
    // More of the wall under it.
    var base = in.wall.rgb;
    if kind == HOUSE {
      base *= 1.0 - 0.35 * (1.0 - covered(in.world.y / 0.19, w.y / 0.19, 0.86)) * step(0.35, city_hash(seed, 6u, 7u));
    }
    return Surface(base * (0.8 + 0.25 * noise(in.world.xz + in.world.y)), 0.0, in.normal, 0.86, vec3f(0.04), 1.0, 0.05, 0.0);
  }
  if part != WALL || (in.look & 0x7fu) > GARAGE {
    let made = above(in, in.look & 0x7fu, seed, part, w);
    material.emissive += made.base * vec3f(1.0, 0.62, 0.35) * (GLOW * g.lamps * LAMP_LIGHT);
    return made;
  }
  let f = front_of(in, kind, seed, w);
  return Surface(f.base, 0.0, f.normal, f.rough, f.f0, 1.0, 0.05, 0.0);
}
