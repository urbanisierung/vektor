// Made up towns: fronts of the kinds from 64 on, their roofs, and what stands in gardens and hangs on walls. After city_shade.wgsl
// and city_roof.wgsl, whose helpers it uses. New York has none of these kinds.
const HOME = 0u;     // cottages, small houses
const TERRACE = 1u;  // rows of narrow houses
const VILLA = 2u;
const CUBE = 3u;     // white boxes with large panes
const BLOCK = 4u;    // closed rows of flats, a century old
const SLAB = 5u;     // flats of prefabricated panels
const FLATS = 6u;    // flats of today
const STORE = 7u;    // department stores, market halls
const OFFICE = 8u;
const SPIRE = 9u;    // towers of glass
const WORKS = 10u;   // workshops and mills of brick
const HALL = 11u;    // halls of sheet metal
const SITE = 12u;    // floors and columns without walls
const PORT = 13u;    // garages: a gate in front
// Under it a wall's material, over it how the house fares.
const STATE = 3u;
const PLASTER = 0u;
const BRICK = 1u;
const TIMBER = 2u;
const BOARDS = 3u;
const CONCRETE = 4u;
const METAL = 5u;
const ASHLAR = 6u;
const CLADDING = 7u;
const NO_POWER = 1u;
const EMPTY = 2u;
const BURNT = 3u;
const FRONT = 0x8000u;

// As GRIDS and PANES. The bays also stand in apps/wayleave/src/city/houses/kit.ts, which has to know where a door is.
const TOWN_GRIDS = array<vec4f, 14>(
  vec4f(2.9, 2.75, 2.8, 0.15), vec4f(2.6, 2.9, 3.0, 0.35), vec4f(2.7, 3.3, 3.5, 0.45), vec4f(4.2, 3.0, 3.0, 0.4),
  vec4f(2.4, 3.4, 3.9, 0.8), vec4f(3.2, 2.8, 2.9, 0.5), vec4f(3.4, 2.95, 3.2, 0.45), vec4f(5.2, 4.6, 5.0, 1.2),
  vec4f(2.9, 3.6, 4.2, 0.9), vec4f(1.5, 3.8, 6.0, 1.6), vec4f(4.0, 4.4, 4.6, 0.9), vec4f(6.0, 6.0, 6.0, 0.6),
  vec4f(5.0, 3.2, 3.2, 0.1), vec4f(3.2, 2.6, 2.6, 0.2),
);
const TOWN_PANES = array<vec4f, 14>(
  vec4f(0.40, 0.46, 0.95, 0.12), vec4f(0.42, 0.56, 0.75, 0.12), vec4f(0.40, 0.60, 0.70, 0.16), vec4f(0.80, 0.78, 0.25, 0.20),
  vec4f(0.46, 0.60, 0.70, 0.18), vec4f(0.58, 0.52, 0.85, 0.10), vec4f(0.60, 0.76, 0.12, 0.16), vec4f(0.80, 0.72, 0.60, 0.30),
  vec4f(0.80, 0.56, 0.80, 0.16), vec4f(0.95, 0.74, 0.90, 0.03), vec4f(0.56, 0.62, 1.00, 0.22), vec4f(0.0, 0.0, 0.0, 0.0),
  vec4f(0.90, 0.88, 0.02, 1.50), vec4f(0.0, 0.0, 0.0, 0.0),
);

// From here on a game brings the fronts, see `setCityFronts` and city_own.wgsl.
const OWN = 14u;
fn grid_of(kind: u32) -> vec4f {
  if kind >= OWN {
    return own_grid(kind + TOWN);
  }
  return TOWN_GRIDS[kind];
}
fn pane_of(kind: u32) -> vec4f {
  if kind >= OWN {
    return own_pane(kind + TOWN);
  }
  return TOWN_PANES[kind];
}

fn rgb_565(c: u32) -> vec3f {
  let v = vec3f(f32(c >> 11u) / 31.0, f32((c >> 5u) & 63u) / 63.0, f32(c & 31u) / 31.0);
  let linear = v * v * (0.75 + 0.25 * v) * 0.9 + 0.006;
  // Dust and weather: nothing on a street is as pure as its paint in the tin.
  return mix(vec3f(dot(linear, vec3f(0.3, 0.6, 0.1))), linear, 0.78);
}

// Slates go round its ends, too.
fn mansard(look: u32) -> bool {
  return ((look >> 8u) & 15u) == 7u;
}
fn town_vary(in: CityVertex, begun: Varying, part: u32, height: f32) -> Varying {
  var out = begun;
  let kind = (in.look & 0x7fu) - TOWN;
  out.wall = vec4f(rgb_565(select(in.colours & 0xffffu, in.colours >> 16u, part == ROOF || (part == GABLE && mansard(in.look)))), in.wide);
  if part != WALL {
    return out;
  }
  var grid = grid_of(kind);
  var pane = pane_of(kind);
  if (in.look & GROUNDED) == 0u {
    grid.z = 0.0; // an upper part
  }
  if height < grid.z + grid.y * 0.6 + grid.w {
    grid.w = min(grid.w, height * 0.12);
    grid.z = height - grid.w;
  }
  let rest = height - grid.z - grid.w;
  // With a ground floor only nothing is left to share out.
  if rest > 0.5 {
    grid.y = rest / max(1.0, floor(rest / grid.y + 0.5));
  }
  grid.x = in.wide / max(1.0, floor(in.wide / grid.x + 0.5));
  if in.wide < 1.3 || (in.look & PARTY) != 0u {
    pane.x = 0.0;
  }
  grid.w += in.over;
  out.grid = grid;
  out.pane = pane;
  return out;
}

// What a wall is made of, before anything is set into it.
fn town_wall(stuff: u32, paint: vec3f, seed: u32, u: f32, y: f32, bay: f32, storey: f32, base_top: f32, w: vec2f) -> vec3f {
  let broad = noise(vec2f(u * 0.31 + f32(seed & 63u), y * 0.23));
  switch stuff {
    case 1u: {
      return paint * bricks(vec2f(u, y), w, seed) * (0.86 + 0.28 * broad);
    }
    case 2u: {
      // Oak between plaster: posts at the bays and half way, rails at the floors, a brace here and there.
      if y < base_top {
        return paint * (0.92 + 0.12 * broad);
      }
      let up = (y - base_top) / storey;
      let half = u / (bay * 0.5);
      let post = lines(u - bay * 0.25, bay * 0.5, 0.17, w.x);
      let rail = max(lines(y - base_top, storey, 0.2, w.y), lines(y - base_top - storey * 0.33, storey, 0.13, w.y));
      let cell = vec2i(floor(vec2f(half + 0.5, up)));
      let own = city_hash(u32(cell.x + 512), u32(cell.y + 8), seed);
      let f = vec2f(fract(half + 0.5), fract(up));
      let brace = saturate((0.11 - abs(select(f.x, 1.0 - f.x, own > 0.5) - f.y) * 0.8) / max(w.x, 0.02) + 0.5) * step(0.72, abs(own - 0.5) * 2.0);
      let oak = mix(vec3f(0.075, 0.045, 0.028), vec3f(0.12, 0.085, 0.06), noise(vec2f(u * 9.0, y * 0.8)));
      return mix(paint * (0.92 + 0.12 * broad), oak, max(max(post, rail), brace));
    }
    case 3u: {
      let board = floor(y / 0.17);
      let own = city_hash(u32(i32(board) + 64), u32(i32(floor(u / 3.4 + 0.37 * board)) + 64), seed);
      let fine = 1.0 - smoothstep(0.04, 0.12, w.y);
      return paint * (1.0 + 0.22 * (own - 0.5) * fine) * (1.0 - 0.4 * lines(y, 0.17, 0.02, w.y)) * (0.86 + 0.25 * broad);
    }
    case 4u: {
      // Slabs a storey high and a bay wide, each a little different from years of rain.
      let cell = vec2i(floor(vec2f(u / bay, (y - base_top) / storey)));
      let own = city_hash(u32(cell.x + 64), u32(cell.y + 8), seed + 3u) * (1.0 - smoothstep(0.3, 0.9, w.x / bay));
      let joint = max(lines(u, bay, 0.035, w.x), lines(y - base_top, storey, 0.035, w.y));
      return paint * (0.9 + 0.14 * own + 0.1 * broad) * (1.0 - 0.45 * joint);
    }
    case 5u: {
      let rib = covered(u / 0.28, w.x / 0.28, 0.55) / 0.55;
      return paint * (0.80 + 0.2 * rib) * (0.92 + 0.12 * broad);
    }
    case 6u: {
      let row = floor(y / 0.42);
      let joint = min(covered(y / 0.42, w.y / 0.42, 0.965), covered(u / 0.9 + 0.5 * row, w.x / 0.9, 0.982));
      let own = city_hash(u32(i32(row) + 64), u32(i32(floor(u / 0.9 + 0.5 * row + 0.5)) + 64), seed) * (1.0 - smoothstep(0.15, 0.5, w.y));
      return paint * (0.86 + 0.18 * own + 0.08 * broad) * mix(0.7, 1.0, joint);
    }
    case 7u: {
      let joint = max(lines(y, 0.6, 0.012, w.y), lines(u, bay * 0.5, 0.012, w.x));
      return paint * (0.94 + 0.1 * broad) * (1.0 - 0.5 * joint);
    }
    default: {
      let rough = noise(vec2f(u, y) * 6.0) * (1.0 - smoothstep(0.03, 0.12, max(w.x, w.y)));
      return paint * (0.90 + 0.12 * broad + 0.05 * rough);
    }
  }
}

// Colours for doors, shutters and shops.
const PAINTS = array<vec3f, 12>(
  vec3f(0.030, 0.085, 0.060), vec3f(0.035, 0.060, 0.120), vec3f(0.180, 0.030, 0.025), vec3f(0.050, 0.050, 0.055),
  vec3f(0.095, 0.150, 0.190), vec3f(0.150, 0.080, 0.040), vec3f(0.420, 0.410, 0.380), vec3f(0.120, 0.170, 0.110),
  vec3f(0.300, 0.190, 0.050), vec3f(0.110, 0.045, 0.080), vec3f(0.200, 0.250, 0.260), vec3f(0.020, 0.110, 0.120),
);

fn town_front(in: Varying, kind: u32, seed: u32, w: vec2f) -> Front {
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
  let key = in.key & 0x7ffu;
  let own_bits = in.key >> 16u;
  let stuff = own_bits & 7u;
  let state = (own_bits >> STATE) & 7u;
  let d = normalize(in.world - g.camera);
  let ray = vec3f(dot(d, t), d.y, max(-dot(d, n), 0.02));
  let sun = vec3f(dot(day.sun_direction, t), day.sun_direction.y, dot(day.sun_direction, n));
  let slant = sun.xy / max(sun.z, 0.04);
  let powered = state == 0u;
  let night = g.lamps;

  let on_ground = y < base_top;
  let shops = (in.look & SHOPS) != 0u && base_top > 0.0;
  let bald = pane.x == 0.0;
  let old = kind == HOME || kind == TERRACE || kind == VILLA || kind == BLOCK;
  let office = kind == OFFICE || kind == SPIRE || kind == STORE;
  // Lamps and rooms as New York's kinds have them.
  let like = select(HOUSE, TOWER, office);
  let pick = city_hash(seed, 21u, 7u);
  let taste = city_hash(seed, 22u, 7u);

  // Which window, and where in its cell.
  var cell_size = vec2f(bay, storey);
  var q = vec2f(u / bay, (y - base_top) / storey);
  var open = vec2f(pane.x * bay, pane.y * storey);
  var sill = pane.z;
  let reveal = pane.w;
  if kind == OFFICE && pick > 0.55 {
    open.x = bay; // ribbons around the house
  } else if kind == OFFICE && pick < 0.2 {
    open = vec2f(bay * 0.52, storey * 0.66);
  }
  if on_ground {
    cell_size.y = base_top;
    q.y = y / base_top;
    if shops {
      open = vec2f(select(bay - 0.4, bay * 0.86, kind == STORE), base_top - 1.35);
      sill = 0.35;
    } else if kind == SPIRE || kind == OFFICE {
      open.y = base_top - 1.0;
      sill = 0.12;
    } else {
      open.y = min(open.y, base_top - sill - 0.4);
    }
  }
  let cell = vec2i(floor(q)) + vec2i(0, select(1, 0, on_ground));
  // The door: `doorAt` in kit.ts counts the same way.
  let bays = u32(max(1.0, floor(length / bay + 0.5)));
  let door = on_ground && (in.look & FRONT) != 0u && cell.x == i32((seed >> 3u) % bays) && !bald && kind != WORKS;
  if door {
    open = vec2f(select(1.05, 1.7, kind == BLOCK || kind == SLAB || kind == FLATS || shops), min(base_top - 0.45, 2.75));
    if shops || kind == OFFICE || kind == SPIRE {
      open = vec2f(min(bay * 0.9, 2.2), open.y);
    }
    sill = 0.08;
  }
  let from_middle = (fract(q.x) - 0.5) * cell_size.x;
  let above_floor = fract(q.y) * cell_size.y;
  let crown = y > crown_from;
  let windowed = select(1.0, 0.0, crown || bald || y < 0.0);
  let own = city_hash(u32(cell.x + 4096) + key * 131u, u32(cell.y + 64), seed + 1u);
  let across = covered(q.x, w.x / cell_size.x, open.x / cell_size.x);
  let centre = (sill + 0.5 * open.y) / cell_size.y;
  let rise = covered(q.y - centre + 0.5, w.y / cell_size.y, open.y / cell_size.y);
  var glazed = across * rise * windowed;
  let near = 1.0 - smoothstep(0.12, 0.35, max(w.x / cell_size.x, w.y / cell_size.y));

  // --- the wall ---
  let paint = in.wall.rgb;
  var wall = town_wall(stuff, paint, seed, u, y, bay, storey, base_top, w);
  var rough = select(0.9, 0.5, stuff == METAL || stuff == CLADDING);
  let light_trim = mix(paint * 1.25 + 0.05, vec3f(0.62, 0.60, 0.55), select(0.55, 0.85, stuff == BRICK));
  let trim = min(light_trim, vec3f(0.78));
  if kind == BLOCK && on_ground && !shops && !bald {
    // Heavy courses under the light floors.
    wall *= 1.0 - 0.35 * lines(y, 0.48, 0.05, w.y);
    wall = mix(wall, paint * 0.8, 0.5);
  }
  if kind == OFFICE || kind == SPIRE || kind == STORE {
    let between = across * (1.0 - rise) * select(0.0, 1.0, !crown && !on_ground);
    let dark = mix(vec3f(0.07, 0.075, 0.08), paint * 0.55, select(0.0, 1.0, taste > 0.5));
    wall = mix(wall, dark, between * select(0.0, 1.0, kind != OFFICE || pick > 0.2));
    if kind == SPIRE {
      wall = mix(mix(vec3f(0.10, 0.105, 0.11), vec3f(0.45, 0.46, 0.46), step(0.6, pick)), wall, across);
      rough = 0.35;
    }
  }
  // Rain, soot, damp at the foot.
  let stain = noise(vec2f(u * 0.9 + f32(key & 255u), y * 0.11)) * 0.6 + noise(vec2f(u, y) * 0.23 + f32(seed & 63u)) * 0.4;
  let dirt = city_hash(seed, 12u, 7u) + select(0.0, 0.8, state == EMPTY);
  wall *= 1.0 - (0.04 + 0.16 * dirt) * smoothstep(0.35, 0.95, stain);
  wall *= mix(vec3f(0.80, 0.80, 0.76), vec3f(1.0), smoothstep(0.0, 1.6, y + 0.5 * stain));

  if old || kind == WORKS || kind == SLAB || kind == OFFICE || kind == STORE {
    // Runs of rain from the edge of the roof and from both ends of every sill.
    let runs = noise(vec2f(u * 5.3 + f32(key & 127u) * 3.1, y * 0.21)) * 0.65 + noise(vec2f(u * 17.0, y * 0.5)) * 0.35;
    let from_top = smoothstep(3.2, 0.0, height - y) * 0.8;
    let under = saturate(sill - above_floor) * step(above_floor, sill);
    let ends = band(abs(abs(from_middle) - open.x * 0.5), -1.0, 0.22, max(w.x, 0.12));
    let below = windowed * under * smoothstep(1.3, 0.1, sill - above_floor) * (0.35 + ends);
    wall *= 1.0 - (0.10 + 0.32 * dirt) * smoothstep(0.42, 0.8, runs) * max(from_top, below);
    // Plaster that came off, and places mended in another year.
    if stuff == PLASTER && taste < 0.45 {
      let blot = noise(vec2f(u * 0.55 + f32(seed & 31u) * 1.7, y * 0.7)) * 0.72 + noise(vec2f(u, y) * 2.9) * 0.28;
      let gone_off = smoothstep(0.80, 0.815, blot
        - select(0.16 * smoothstep(0.8, 2.6, y), 0.0, state == EMPTY));
      let mended = smoothstep(0.73, 0.745, noise(vec2f(u * 0.42 + 7.0, y * 0.5 + f32(seed & 15u))));
      wall *= 1.0 + 0.07 * mended;
      wall = mix(wall, vec3f(0.20, 0.105, 0.07) * bricks(vec2f(u, y), w, seed), gone_off * select(0.6, 1.0, state == EMPTY));
    }
  }

  // --- what stands out of it ---
  var shade = 1.0;
  if !bald && kind != HALL && kind != SITE && kind != PORT && base_top > 0.0 {
    let plinth = band(y, -9.0, select(0.45, 0.75, kind == VILLA || kind == BLOCK), w.y);
    wall = mix(wall, mix(vec3f(0.20, 0.19, 0.18), paint * 0.45, 0.4), plinth * select(1.0, 0.0, kind == CUBE || kind == SPIRE));
  }
  if old && !bald {
    let reach = select(0.1, 0.4, kind == BLOCK) * max(slant.y, 0.0);
    if kind != HOME {
      // Cornice, and a course over the ground floor.
      let lip = band(y, crown_from, height + 9.0, w.y);
      let teeth = covered(u / 0.44, w.x / 0.44, 0.5);
      wall = mix(wall, trim * (1.0 - 0.3 * band(y, crown_from, crown_from + 0.22, w.y) * (1.0 - teeth)), lip * select(1.0, 0.0, kind == TERRACE && stuff == TIMBER));
      shade *= 1.0 - 0.9 * band(y, crown_from - reach, crown_from, max(w.y, 0.06));
      if kind != TERRACE && height > 7.0 && base_top > 0.0 {
        let course = band(y, base_top - 0.28, base_top, w.y);
        wall = mix(wall, trim, course);
        shade *= 1.0 - 0.8 * band(y, base_top - 0.28 - 0.15 * max(slant.y, 0.0), base_top - 0.28, max(w.y, 0.05));
      }
    }
    if (kind == VILLA || (kind == BLOCK && taste > 0.6)) && stuff != TIMBER {
      // Corner stones.
      let odd = floor(y / 0.42) - 2.0 * floor(floor(y / 0.42) * 0.5);
      let edge = min(u, length - u);
      wall = mix(wall, trim * (1.0 - 0.3 * lines(y, 0.42, 0.03, w.y)), band(edge, -1.0, mix(0.34, 0.56, odd), w.x));
    }
    if windowed > 0.0 && !door && !(shops && on_ground) {
      let frame = select(0.10, 0.17, kind == BLOCK || kind == VILLA) * select(1.0, 0.0, stuff == TIMBER);
      let e = abs(vec2f(from_middle, above_floor - sill - open.y * 0.5)) - open * 0.5;
      if near > 0.0 {
        let surround = band(max(e.x, e.y), -1.0, frame, max(w.x, w.y));
        wall = mix(wall, trim, surround * near * select(1.0, 0.0, kind == HOME && taste < 0.5));
        let ledge = band(above_floor, sill - 0.12, sill, w.y) * band(abs(from_middle), -1.0, open.x * 0.5 + 0.12, w.x);
        wall = mix(wall, trim * 0.9, ledge * near);
        shade *= 1.0 - 0.7 * near * band(above_floor, sill - 0.12 - 0.1 * max(slant.y, 0.0), sill - 0.12, max(w.y, 0.03)) * band(abs(from_middle), -1.0, open.x * 0.5 + 0.12, w.x);
        if kind == BLOCK && cell.y > 0 && cell.y < 3 {
          // Little roofs over the windows of the best floors.
          let top = above_floor - sill - open.y - 0.24;
          let side = open.x * 0.5 + 0.2;
          let gable = band(top, 0.0, 0.10 + select(0.0, 0.34 * (1.0 - abs(from_middle) / side), (cell.x + cell.y) % 2 == 0 && taste > 0.3), w.y) * band(abs(from_middle), -1.0, side, w.x);
          wall = mix(wall, trim * 1.05, gable * near);
        }
      } else {
        wall = mix(wall, trim, 0.12);
      }
      // Shutters.
      if (kind == HOME || kind == VILLA) && pick > 0.45 && stuff != TIMBER && !(on_ground && kind == HOME && taste > 0.8) {
        let leaf = open.x * 0.46;
        let off_pane = abs(from_middle) - open.x * 0.5;
        let there = band(off_pane, 0.05, 0.05 + leaf, w.x) * band(above_floor, sill - 0.03, sill + open.y + 0.03, w.y);
        let slats = 0.75 + 0.25 * covered(above_floor / 0.075, w.y / 0.075, 0.6) / 0.6;
        wall = mix(wall, PAINTS[seed % 8u] * 1.6 * slats, there);
        shade = mix(shade, 1.0, there);
      }
    }
  }
  if kind == SLAB && !bald && windowed > 0.0 && taste > 0.25 {
    // Painted fields under the windows, in every column or in every other one.
    let tint = mix(paint, PAINTS[(seed >> 4u) % 12u] * 1.7, 0.55);
    let there = band(abs(from_middle), -1.0, open.x * 0.5 + 0.1, w.x) * (1.0 - band(above_floor, sill - 0.1, cell_size.y - 0.18, w.y))
      * select(1.0, f32(cell.x & 1), pick > 0.5);
    wall = mix(wall, tint * (0.9 + 0.15 * stain), there);
  }
  if kind == STORE && !on_ground && !bald {
    let pier = 1.0 - covered(q.x, w.x / bay, 0.86);
    wall = mix(wall, trim, pier * 0.6);
  }
  if kind == HALL && !bald {
    // A line of windows high up, gates below in some bays, a coloured band under the eaves.
    let stripe = band(y, height - 1.7, height - 0.9, w.y);
    wall = mix(wall, PAINTS[seed % 12u] * 1.5, stripe);
  }
  if (old || kind == SLAB || kind == WORKS) && height > 3.0 && length > 4.5 && base_top > 0.0 {
    // The pipe that brings the rain down, and its shadow.
    let off_pipe = u - 0.3;
    let across_pipe = saturate(1.0 - abs(off_pipe) / 0.055);
    let pipe = band(abs(off_pipe), -1.0, 0.055, w.x);
    let zinc = select(vec3f(0.24, 0.25, 0.26), trim * 0.85, city_hash(seed, 41u, 7u) > 0.6);
    shade *= 1.0 - 0.75 * band(off_pipe + slant.x * 0.09, -0.06, 0.06, w.x) * (1.0 - pipe);
    wall = mix(wall, zinc * (0.55 + 0.6 * across_pipe) * (1.0 - 0.3 * lines(y, 1.9, 0.07, w.y)), pipe);
  }
  // Ivy on some old walls: from the ground up along one end.
  if (kind == HOME || kind == VILLA || kind == TERRACE || kind == WORKS) && taste > 0.78 && base_top > 0.0 {
    let edge = noise(vec2f(u * 0.45 + f32(seed & 31u), 3.0)) * height * 1.3 - 0.15 * height - select(2.5, 0.0, bald);
    let leaf = noise(vec2f(u, y) * 5.0) * 0.6 + noise(vec2f(u, y) * 1.7) * 0.4;
    let grown = smoothstep(-0.25, 0.25, (edge - y) * 0.45 + (leaf - 0.5) * 1.6) * (1.0 - 0.92 * glazed);
    wall = mix(wall, mix(vec3f(0.022, 0.050, 0.014), vec3f(0.075, 0.125, 0.035), leaf), grown);
    rough = mix(rough, 0.95, grown);
  }
  var out = Front(wall, rough, n, vec3f(0.04));
  material.emissive = vec3f(0.0);
  own_sun = shade;

  if state == BURNT {
    // Black over every hole, and up under the roof.
    let soot = max(smoothstep(0.2, 0.9, stain + 0.4 * y / height), across * smoothstep(sill, sill + open.y * 1.4, above_floor));
    out.base = mix(out.base, vec3f(0.018, 0.016, 0.015), 0.92 * soot);
    out.base = mix(out.base, vec3f(0.008), glazed);
    out.rough = 0.95;
    return out;
  }
  if kind == PORT && (in.look & FRONT) != 0u {
    let gate = band(abs(u - length * 0.5), -1.0, min(length * 0.5 - 0.35, 2.4), w.x) * band(y, -4.0, 2.2, w.y);
    let slats = 1.0 - 0.3 * lines(y, 0.45, 0.03, w.y);
    out.base = mix(out.base, mix(vec3f(0.50), PAINTS[seed % 12u] * 2.0, step(0.5, pick)) * slats, gate);
    return out;
  }
  if kind == HALL && !bald {
    let gate = step(0.5, own) * covered(q.x, w.x / bay, 0.66) * band(y, -4.0, 4.2, w.y) * select(0.0, 1.0, (in.look & FRONT) != 0u);
    let slats = 0.8 + 0.2 * covered(y / 0.25, w.y / 0.25, 0.6) / 0.6;
    out.base = mix(out.base, mix(vec3f(0.40, 0.42, 0.43), vec3f(0.55, 0.35, 0.05), step(0.88, own)) * slats, gate);
    let strip = band(y, height - 3.0, height - 2.0, w.y) * covered(q.x, w.x / bay, 0.88) * select(1.0, 0.0, height < 6.0);
    out.base = mix(out.base, vec3f(0.05, 0.06, 0.065), strip);
    out.rough = mix(out.rough, 0.12, strip);
    out.f0 = mix(out.f0, vec3f(0.05), strip);
    material.emissive = vec3f(0.95, 0.92, 0.80) * strip * night * LAMP_LIGHT * 0.5 * f32(powered) * step(0.35, city_hash(seed, 24u, u32(cell.x + 64)));
    material.emissive += out.base * vec3f(1.0, 0.56, 0.25) * (0.10 * exp(-max(y, 0.0) / 8.0)) * (night * LAMP_LIGHT);
    return out;
  }
  if kind == SITE {
    // Bare floors: dark in there.
    out.base = mix(out.base, vec3f(0.05, 0.048, 0.045), glazed);
    own_sun = mix(shade, 0.12, glazed);
    return out;
  }

  // --- doors and windows ---
  let lamp_own = lamp_in(like, seed, key, cell);
  let lamp = RoomLamp(lamp_own.colour, lamp_own.on * f32(powered));
  let shop_light = shops && on_ground;
  let per_pixel = w / cell_size;
  var glow = mix(lamps_far(like, seed, key, q, per_pixel) * f32(powered), lamp.colour * lamp.on, 1.0 - smoothstep(0.5, 1.1, max(per_pixel.x, per_pixel.y)));
  if shop_light {
    glow = mix(vec3f(1.0, 0.78, 0.5), vec3f(1.0, 0.93, 0.82), own) * 1.25 * f32(powered);
  }
  var mirror = vec3f(0.045);
  if kind == SPIRE {
    mirror = 0.10 + paint * 0.55;
  } else if kind == OFFICE || kind == STORE {
    mirror = vec3f(0.08);
  }
  let blind = 0.5 * city_hash(u32(cell.x + 4096), u32(cell.y + 64) + key * 57u, seed + 5u);
  var inside = vec3f(0.030, 0.032, 0.034) + vec3f(0.12, 0.115, 0.10) * blind * select(1.0, 0.35, kind == SPIRE);
  // After sunset `day.sky` grows, for the picture's sake: rooms do not get lighter by it.
  let daylight = min(day.sky, 3.2) * (1.0 - 0.8 * g.lamps) * 0.055 * vec3f(0.95, 1.0, 1.06) + day.sun_color * (0.018 * day.sun_on * max(sun.z, 0.15));
  var light = glow * night * 0.85 * LAMP_LIGHT;
  if near > 0.0 && glazed > 0.0 {
    let half = open * 0.5;
    let on_wall = vec2f(from_middle, above_floor - sill - half.y);
    let behind = on_wall + ray.xy / ray.z * reveal;
    let past = abs(behind) - half;
    let soft = max(w.x, w.y);
    if max(past.x, past.y) > 0.0 && open.x < bay {
      let sideways = past.x > past.y;
      let hit = select(mix(t * -sign(behind.x), n, 0.2), mix(up * -sign(behind.y), n, 0.2), !sideways);
      out.base = mix(out.base, mix(wall, trim, 0.5) * 0.8, near * glazed);
      out.normal = normalize(mix(n, hit, near * glazed));
      own_sun = mix(shade, 0.35 * shade, near * glazed);
      glazed *= 1.0 - near;
    } else {
      let edge = min(-past.x, -past.y);
      let white = mix(vec3f(0.62, 0.61, 0.58), PAINTS[(seed >> 5u) % 12u], select(0.0, 1.0, taste < 0.22 || !old));
      var bar = saturate((0.06 - edge) / soft + 0.5);
      let sunny = abs(behind + slant * reveal) - half;
      own_sun = mix(shade, shade * saturate(0.5 - max(sunny.x, sunny.y) / max(soft, 0.02)), near * glazed);
      var frame = white;
      if door && !shop_light && !office {
        // Panels, a pane in the top of it, a handle.
        let leaf = PAINTS[(seed >> 7u) % 12u] * 1.3;
        let rel = (behind + half) / open;
        let panel = min(covered(rel.x * select(2.0, 1.0, open.x < 1.3), soft / open.x, 0.7), covered(rel.y * 3.0, soft / open.y * 3.0, 0.8));
        let glass = step(0.72, rel.y) * panel;
        frame = leaf * mix(0.62, 1.0, panel);
        bar = max(bar, 1.0 - glass);
        frame = mix(frame, vec3f(0.5, 0.42, 0.25), band(length2(behind - vec2f(half.x - 0.14, -0.1)), -1.0, 0.035, soft));
      } else if old && !shop_light {
        // A cross of bars; sashes in terraces.
        bar = max(bar, saturate((0.028 - abs(behind.x)) / soft + 0.5));
        bar = max(bar, saturate((0.028 - abs(behind.y - select(half.y * 0.35, 0.0, kind == TERRACE))) / soft + 0.5));
        if kind == HOME {
          bar = max(bar, 0.8 * lines(behind.y + half.y, open.y * 0.33, 0.03, soft));
        }
      } else if kind == WORKS {
        bar = max(bar, max(lines(behind.x + half.x, open.x / 4.0, 0.05, soft), lines(behind.y + half.y, open.y / 5.0, 0.05, soft)));
        frame = vec3f(0.06);
      } else {
        let post = open.x / max(1.0, round(open.x / 1.4));
        let beside = abs(fract(behind.x / post + select(0.5, 0.0, fract(round(open.x / 1.4) * 0.5) > 0.25)) - 0.5) * post;
        bar = max(bar * select(1.0, 0.0, kind == SPIRE || open.x >= bay), saturate((0.035 - (0.5 * post - beside)) / soft + 0.5));
      }
      if state == EMPTY {
        // Boards nailed over it.
        let plank = sheets(vec2f(behind.y * 1.0 + 0.12 * behind.x, 0.0), vec2f(0.24, 9.0), seed + u32(cell.x + 64), vec2f(w.y, w.x));
        frame = vec3f(0.23, 0.165, 0.10) * (1.0 + 0.8 * plank) * (1.0 - 0.6 * lines(behind.y + 0.12 * behind.x, 0.24, 0.02, w.y));
        bar = select(bar, 1.0, own > 0.25 || on_ground);
      }
      if PAINT {
        let drop = select(0.0, blind * 1.7, blind > select(0.12, 0.34, kind == SPIRE || kind == OFFICE)) * open.y;
        let hangs = half.y - behind.y < drop && !shop_light;
        let curtain = half.x - abs(behind.x) < 0.2 * open.x && !office && own > 0.3 && !shop_light;
        if (hangs || curtain) && state != EMPTY {
          let cloth = mix(vec3f(0.62, 0.59, 0.52), vec3f(0.45, 0.48, 0.52), own) * (0.85 + 0.15 * sin(select(behind.x * 45.0, behind.y * 90.0, hangs)));
          inside = cloth * (daylight * 1.8 + lamp.colour * lamp.on * night * 0.4 * LAMP_LIGHT);
        } else {
          let here = RoomLamp(select(lamp.colour * 0.8, glow, shop_light), select(lamp.on * night, max(night, 0.3) * f32(powered), shop_light));
          inside = room(like, seed, key, cell, vec2f(behind.x, behind.y + half.y + sill), ray, vec2f(max(cell_size.x, 2.6), cell_size.y), here, daylight * 1.7);
        }
        light = mix(light, inside, near);
        inside = mix(vec3f(0.03), vec3f(0.0), near);
      }
      out.base = mix(out.base, frame, bar * near * glazed);
      glazed *= 1.0 - bar * near;
    }
  } else {
    own_sun = shade * mix(1.0, 0.8, glazed);
    if state == EMPTY {
      inside = vec3f(0.17, 0.125, 0.08);
      mirror = vec3f(0.04);
    }
  }
  let lean = vec2f(own, city_hash(u32(cell.x + 4096), u32(cell.y + 64), key + 77u)) - 0.5;
  let settled = 1.0 - smoothstep(0.3, 0.9, max(w.x / cell_size.x, w.y / cell_size.y));
  let through = 1.0 - 1.4 * dot(mirror, vec3f(0.33));
  out.base = mix(out.base, inside, glazed);
  material.emissive = light * through * glazed;
  out.normal = normalize(mix(out.normal, normalize(n + (t * lean.x + up * lean.y) * 0.016 * settled), glazed));
  out.rough = mix(out.rough, mix(0.14, 0.07, settled), glazed);
  out.f0 = mix(out.f0, mirror, glazed);

  // The board over a shop, lit at night.
  if shop_light && !bald {
    let board = band(y, base_top - 0.95, base_top - 0.3, w.y) * band(min(u, length - u), 0.15, 1e4, w.x);
    let shop = PAINTS[(seed >> 2u) % 12u] * select(0.8, 1.6, taste > 0.5);
    // Letters nobody can read.
    let letter = covered(u / 0.34, w.x / 0.34, 0.62) * band(y, base_top - 0.78, base_top - 0.47, w.y)
      * band(abs(u - length * 0.5), -1.0, length * (0.14 + 0.18 * pick), w.x)
      * step(0.12, city_hash(u32(i32(floor(u / 0.34)) + 64), seed, 3u));
    let ink = mix(vec3f(0.70, 0.66, 0.55), vec3f(0.05), step(0.6, dot(shop, vec3f(1.0))));
    let face = mix(shop, ink, letter * 0.85);
    out.base = mix(out.base, face, board);
    out.rough = mix(out.rough, 0.5, board);
    out.normal = normalize(mix(out.normal, n, board));
    out.f0 = mix(out.f0, vec3f(0.04), board);
    material.emissive = mix(material.emissive, face * 1.4 * night * LAMP_LIGHT * f32(powered), board);
  }
  if night > 0.0 {
    let bounced = vec3f(1.0, 0.56, 0.25) * 0.10 * exp(-max(y, 0.0) / 9.0) * select(1.0, 0.3, bald);
    material.emissive += out.base * bounced * (night * LAMP_LIGHT);
    if door && !shop_light && powered {
      // The lamp beside the door.
      let from_lamp = length2(vec2f(from_middle - open.x * 0.5 - 0.25, y - 2.2));
      material.emissive += vec3f(1.0, 0.70, 0.38) * night * LAMP_LIGHT * (out.base * 0.8 * exp(-from_lamp * 1.4) + 2.0 * saturate((0.08 - from_lamp) / max(w.y, 0.02) + 0.5));
    }
  }
  return out;
}
fn length2(v: vec2f) -> f32 {
  return sqrt(dot(v, v));
}

// Tiles, slates, sheets; gravel, felt and sedum where it is flat.
fn town_roof(in: Varying, kind: u32, seed: u32, p: vec2f, wide: vec2f) -> Surface {
  let told = in.wall.rgb;
  let state = (in.key >> 19u) & 7u;
  if ((in.look >> 8u) & 15u) == 0u {
    let broad = noise(p * 0.13 + f32(seed & 255u));
    let fine = noise(p * 0.9 + f32(seed & 127u));
    let grit = mix(noise(p * 17.0), 0.5, smoothstep(0.03, 0.09, wide.x));
    if told.g > told.r * 1.25 {
      // Sedum, moss and grasses in patches.
      let leaves = mix(told, vec3f(0.16, 0.11, 0.05), smoothstep(0.5, 0.85, fine)) * (0.55 + 0.9 * grit) * (0.8 + 0.4 * broad);
      return Surface(leaves, 0.0, in.normal, 0.95, vec3f(0.04), 1.0, 0.05, 0.0);
    }
    var base = told * (0.62 + 0.55 * grit) * (0.85 + 0.3 * fine);
    base *= 1.0 - 0.3 * lines(p.y, 1.6, 0.05, wide.y) * step(0.5, city_hash(seed, 31u, 7u));
    let puddle = smoothstep(0.68, 0.76, broad * 0.8 + 0.2 * fine);
    return Surface(base * (1.0 - 0.35 * puddle), 0.0, in.normal, mix(0.92, 0.4, puddle), vec3f(0.04), 1.0, 0.05, 0.0);
  }
  let n = normalize(in.normal);
  let along = normalize(vec3f(-n.z, 0.0, n.x) + vec3f(1e-5, 0.0, 0.0));
  let slope = max(length2(n.xz), 0.05);
  let q = vec2f(dot(in.world, along), in.world.y / slope);
  let w = vec2f(dot(footprint, abs(along)), footprint.y / slope);
  let weather = noise(q * vec2f(0.35, 0.16) + f32(seed & 63u));
  if kind == HALL || (kind == WORKS && city_hash(seed, 34u, 7u) > 0.6) || kind == SPIRE {
    let base = told * (1.0 - 0.32 * lines(q.x, 0.45, 0.07, w.x)) * (0.85 + 0.25 * weather);
    return Surface(base, 0.0, n, 0.5, vec3f(0.05), 1.0, 0.05, 0.0);
  }
  let slate = told.r < told.b * 1.5;
  let size = select(vec2f(0.24, 0.32), vec2f(0.28, 0.19), slate);
  let row = floor(q.y / size.y);
  let at = vec2f(q.x + select(0.0, 0.5 * size.x * (row - 2.0 * floor(row * 0.5)), slate), q.y);
  let fine = 1.0 - smoothstep(0.25, 0.8, max(w.x / size.x, w.y / size.y));
  var base = told * (1.0 + 0.5 * sheets(at, size, seed, w)) * (0.78 + 0.42 * weather);
  base *= 1.0 - 0.5 * lines(q.y, size.y, 0.035, w.y);
  // Moss where it stays wet.
  base = mix(base, vec3f(0.060, 0.075, 0.030), 0.55 * smoothstep(0.62, 0.9, noise(q * vec2f(0.9, 0.45) + 9.0)) * city_hash(seed, 35u, 7u));
  var bent = n;
  if !slate && fine > 0.0 {
    // Waves of pantiles.
    let wave = cos(fract(at.x / size.x) * 6.2832);
    base *= 1.0 + 0.16 * wave * fine;
    bent = normalize(n + along * (0.45 * sin(fract(at.x / size.x) * 6.2832) * fine));
  }
  if state == BURNT {
    base = mix(base, vec3f(0.012), smoothstep(0.25, 0.6, noise(q * 0.45 + f32(seed & 15u))));
  }
  return Surface(base, 0.0, bent, select(0.88, 0.62, slate), vec3f(0.04), 1.0, 0.05, 0.0);
}

// A pane in a small wall, with its frame: how much of the pixel it is, and what shines out.
fn small_pane(p: vec2f, middle: vec2f, size: vec2f, w: vec2f) -> vec2f {
  let e = abs(p - middle) - size * 0.5;
  let there = saturate(0.5 - max(e.x, e.y) / max(max(w.x, w.y), 1e-3));
  let bars = max(saturate((0.05 + max(e.x, e.y)) / max(w.x, 0.01) + 0.5), saturate((0.025 - abs(p.x - middle.x)) / max(w.x, 0.01) + 0.5));
  return vec2f(there, bars);
}

// `CityThing` from 18 on. `p`: tops in metres from the middle, sides along the wall and above its foot.
fn town_thing(in: Varying, kind: u32, seed: u32, part: u32, p: vec2f, w: vec2f) -> Surface {
  let n = normalize(in.normal);
  let paint = rgb_565(seed);
  let own = in.key >> 16u;
  let tone = city_hash(own, 38u, 5u);
  let top = part == ROOF;
  let first = (in.key & 0x7ffu) == 0u && part == WALL;
  let height = in.object.z;
  let at = in.world.xz * 0.9 + in.world.y * 0.7;
  let worn = noise(at + f32(own & 255u));
  let soft = max(w.x, w.y);
  var base = paint * (0.82 + 0.3 * worn);
  var rough = 0.85;
  var normal = n;
  switch kind {
    case 18u, 35u: {
      // Leaves: lumps that catch the light.
      let q = select(vec2f(p.x, p.y), in.world.xz, top);
      // Two grids across one another, or the leaves would stand in rows.
      let r = vec2f(q.x * 0.8 - q.y * 0.6, q.x * 0.6 + q.y * 0.8);
      let leaf = noise(q * 13.0) * 0.36 + noise(r * 21.0) * 0.36 + noise(r * 3.7) * 0.28;
      let clear = 1.0 - smoothstep(0.05, 0.2, soft);
      base = paint * mix(1.0, 0.1 + 1.8 * leaf * leaf + 0.75 * leaf, clear) * (0.8 + 0.4 * worn);
      if kind == 35u {
        let bloom = smoothstep(0.70, 0.78, noise(r * 9.0 + 31.0) * 0.7 + noise(q * 23.0) * 0.3) * step(0.35, tone);
        base = mix(base, PAINTS[own % 12u] * 3.0 + vec3f(0.12, 0.06, 0.06), bloom * 0.8 * clear);
      }
      let bend = vec3f(noise(q * 13.0) - 0.5, 0.0, noise(r * 11.0) - 0.5) * 1.7 * clear;
      normal = normalize(n + bend);
      rough = 0.95;
    }
    case 20u: {
      base = select(paint * (0.8 + 0.3 * worn), paint * bricks(p, w, seed) * (0.85 + 0.3 * worn), paint.r > paint.b * 1.8);
      if top {
        base = vec3f(0.36, 0.34, 0.31) * (0.8 + 0.3 * worn);
      }
    }
    case 21u: {
      let across = select(p.x, p.y, top);
      base = paint * (1.0 + 0.5 * sheets(vec2f(across, 0.0), vec2f(0.15, 50.0), own, vec2f(soft))) * (1.0 - 0.45 * lines(across, 0.15, 0.015, soft)) * (0.75 + 0.4 * worn);
    }
    case 22u: {
      if part == WALL {
        base = mix(paint, vec3f(0.55, 0.54, 0.50), select(0.0, 0.5, first));
        if first {
          let made = small_pane(p, vec2f(in.wall.w * 0.5, height * 0.5), vec2f(in.wall.w - 0.5, min(height - 0.5, 1.3)), w);
          return town_glass(base, n, made, own, true);
        }
      } else if part == ROOF {
        base = paint * (1.0 - 0.3 * lines(p.x, 0.3, 0.03, soft)) * (0.8 + 0.3 * worn);
      }
    }
    case 25u: {
      let stripe = covered(select(p.x, dot(p, vec2f(1.0, 0.0)), top) / 0.5, soft / 0.5, 0.5);
      base = mix(paint * 1.2, mix(paint, vec3f(0.62, 0.60, 0.54), 0.9), stripe * step(0.4, tone));
      rough = 0.95;
    }
    case 26u: {
      let letter = covered(p.x / 0.5, w.x / 0.5, 0.6) * band(p.y, height * 0.25, height * 0.75, w.y) * step(0.1, city_hash(u32(i32(floor(p.x / 0.5)) + 64), own, 3u));
      base = mix(paint, vec3f(0.72, 0.70, 0.64), letter * select(1.0, 0.0, top));
      material.emissive = base * 1.6 * g.lamps * LAMP_LIGHT * select(1.0, 0.0, top);
      rough = 0.45;
    }
    case 27u: {
      // White bands near its top, soot at the rim.
      let from_top = height - p.y;
      base = paint * bricks(p, w, own) * (0.8 + 0.3 * worn) * mix(0.35, 1.0, smoothstep(0.0, 5.0, from_top));
      base = mix(base, vec3f(0.55, 0.52, 0.48), band(from_top, 2.4, 3.4, w.y) * step(0.5, tone));
      if top {
        base = vec3f(0.01);
      }
    }
    case 28u: {
      base = paint * (1.0 - 0.25 * lines(p.y, 1.2, 0.05, w.y)) * (0.9 + 0.12 * covered(p.x / 0.2, w.x / 0.2, 0.5)) * (0.82 + 0.25 * worn);
      base = mix(base, vec3f(0.20, 0.10, 0.05), 0.35 * smoothstep(0.6, 0.9, noise(vec2f(p.x * 0.8, p.y * 0.12))) * tone);
      rough = 0.42;
    }
    case 29u: {
      let grid = max(lines(p.x, 0.17, 0.008, soft), lines(p.y, 0.17, 0.008, soft));
      let rim = max(lines(p.x, 1.05, 0.045, soft), lines(p.y, 1.7, 0.045, soft));
      base = mix(vec3f(0.010, 0.016, 0.040), vec3f(0.045, 0.055, 0.08), grid);
      base = mix(base, vec3f(0.35), rim);
      return Surface(base, 0.0, n, 0.16, vec3f(0.05), 1.0, 0.05, 0.0);
    }
    case 30u: {
      base = paint * (0.75 + 0.25 * covered(p.x / 0.28, w.x / 0.28, 0.55) / 0.55) * (0.82 + 0.25 * worn);
      rough = 0.6;
    }
    case 32u: {
      // A net, slack between its poles.
      let pole = max(lines(p.x, 2.4, 0.07, w.x), lines(p.y, 2.0, 0.09, w.y));
      let folds = 0.8 + 0.35 * noise(vec2f(p.x * 1.4, p.y * 0.35));
      base = mix(paint * folds, vec3f(0.36, 0.35, 0.33), pole);
      if top {
        base = vec3f(0.27, 0.20, 0.12) * (0.8 + 0.3 * worn);
      }
      normal = normalize(n + 0.35 * vec3f(-n.z, 0.0, n.x) * (noise(vec2f(p.x * 1.7, p.y * 0.4)) - 0.5));
    }
    case 33u: {
      base = paint * (0.8 + 0.3 * worn) * (1.0 - 0.18 * max(lines(p.x, 1.25, 0.02, soft), lines(p.y, 2.5, 0.02, soft)));
    }
    case 34u: {
      let bars = max(lines(p.x, 0.85, 0.06, soft), lines(p.y, 1.9, 0.06, soft));
      return town_glass(paint, n, vec2f(1.0, bars), own, false);
    }
    case 36u: {
      base = paint * (0.55 + 0.7 * noise(in.world.xz * 2.1)) * (0.8 + 0.4 * worn);
      rough = 0.97;
    }
    case 37u: {
      if part == WALL {
        let storeys = max(1.0, floor(height / 3.2 + 0.5));
        let q = vec2f(p.x, fract(p.y / height * storeys) * height / storeys);
        let made = small_pane(q, vec2f(in.wall.w * 0.5, height / storeys * 0.54), vec2f(in.wall.w - 0.5, height / storeys * 0.58), w);
        return town_glass(paint, n, vec2f(made.x * step(0.9, in.wall.w), made.y), own + u32(max(p.y / height * storeys, 0.0)) * 7u, true);
      }
    }
    default: {
      rough = 0.7;
    }
  }
  return Surface(base, 0.0, normal, rough, vec3f(0.04), 1.0, 0.05, 0.0);
}
// `made`: share of pane, share of frame in it.
fn town_glass(wall: vec3f, n: vec3f, made: vec2f, own: u32, room_behind: bool) -> Surface {
  let lit = step(0.6, city_hash(own, 5u, 9u)) * select(0.35, 1.0, room_behind);
  let base = mix(wall, mix(vec3f(0.028, 0.032, 0.036), vec3f(0.56, 0.55, 0.52), made.y), made.x);
  let glass = made.x * (1.0 - made.y);
  material.emissive = vec3f(1.0, 0.66, 0.36) * 0.55 * lit * glass * g.lamps * LAMP_LIGHT;
  return Surface(base, 0.0, n, mix(0.85, 0.09, glass), vec3f(mix(0.04, 0.05, glass)), 1.0, 0.05, 0.0);
}

// How much of a wall with holes is there, for city_blend.wgsl.
fn solid(in: Varying) -> f32 {
  let p = in.object.xy;
  let w = max(fwidth(p), vec2f(1e-4));
  let height = in.object.z;
  switch in.look & 0x7fu {
    case 19u: {
      // Pales between two rails, or wire between posts.
      if city_hash(in.look >> 16u, 1u, 3u) > 0.35 {
        return max(covered(p.x / 0.16, w.x / 0.16, 0.62), max(lines(p.y - 0.25, height * 0.55, 0.07, w.y), 0.0));
      }
      return max(max(lines(p.x, 2.4, 0.07, w.x), lines(p.y, height, 0.06, w.y)), 0.22);
    }
    case 24u: {
      return max(covered(p.x / 0.13, w.x / 0.13, 0.2), max(band(p.y, height - 0.06, height + 1.0, w.y), band(p.y, 0.04, 0.09, w.y)));
    }
    case 31u: {
      // Chords and diagonals.
      let long = max(in.wall.w, height);
      let q = select(p.yx, p, in.wall.w > height);
      let deep = min(in.wall.w, height);
      let wq = select(w.yx, w, in.wall.w > height);
      let zig = abs(fract(q.x / (2.0 * deep)) - 0.5) * 2.0 * deep;
      return max(max(band(q.y, -1.0, 0.1, wq.y), band(q.y, deep - 0.1, deep + 1.0, wq.y)), band(q.y, zig - 0.06, zig + 0.06, max(wq.x, wq.y))) * step(0.0, long);
    }
    default: {
      return 1.0;
    }
  }
}

fn town_surface(in: Varying, seed: u32, part: u32, w: vec2f) -> Surface {
  let kind = (in.look & 0x7fu) - TOWN;
  if part == GABLE {
    if mansard(in.look) {
      return snowed(town_roof(in, kind, seed, in.world.xz, vec2f(max(w.x, w.y))), in.world);
    }
    let n = normalize(in.normal);
    let u = dot(in.world, vec3f(-n.z, 0.0, n.x));
    let stuff = (in.key >> 16u) & 7u;
    let q = vec2f(max(footprint.x, footprint.z), footprint.y);
    let grid = grid_of(kind);
    let base = town_wall(select(stuff, BOARDS, kind == HOME && city_hash(seed, 26u, 7u) > 0.7 && stuff != TIMBER), in.wall.rgb, seed, u, in.world.y, grid.x, grid.y, 0.0, q);
    return Surface(base, 0.0, n, 0.88, vec3f(0.04), 1.0, 0.05, 0.0);
  }
  if part == WALL {
    var f: Front;
    if kind >= OWN {
      f = own_front(in, kind + TOWN, seed, w);
    } else {
      f = town_front(in, kind, seed, w);
    }
    return Surface(f.base, 0.0, f.normal, f.rough, f.f0, 1.0, 0.05, 0.0);
  }
  if part >= INNER {
    return snowed(parapet(in, select(MASONRY, GLASS, kind == SPIRE), seed, part, w), in.world);
  }
  let turn = in.wall.w;
  let across = vec2f(cos(turn), sin(turn));
  let p = mat2x2f(-across.y, across.x, across.x, across.y) * in.object.xy;
  return snowed(town_roof(in, kind, seed, p, vec2f(max(w.x, w.y))), in.world);
}
