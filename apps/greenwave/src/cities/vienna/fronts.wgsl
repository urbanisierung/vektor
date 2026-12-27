// House fronts of Vienna, after those of Paris and the engine's city_town.wgsl. Which house gets which kind: packages/newyork/src/fronts/vienna.ts.
// Odd kinds stand under a pitched roof. `Building.material`: 3 bits of style, then 1 for floodlights.
const VIENNA_STUCCO = 80u;  // of the Ring's time: rusticated foot, roofs over the windows of the best floor
const VIENNA_PLAIN = 82u;   // older or simpler: smooth plaster, flat frames
const VIENNA_WAGNER = 84u;  // about 1900: smooth, with ornament painted or gilded
const VIENNA_PALACE = 86u;
const VIENNA_STALL = 88u;   // of the market: boards, a lit counter, an awning
const VIENNA_TILES = 1u;    // styles of the third: flowers on glazed tiles,
const VIENNA_MEDALS = 2u;   // gilded medallions and palm leaves
const VIENNA_FLOODED = 8u;
// `floodlights.ts` does the rest where the great houses stand.
const VIENNA_FLOOD = vec3f(0.42, 0.31, 0.19);
const VIENNA_GOLD = vec3f(0.78, 0.52, 0.16);

fn vienna_crown(sort: u32) -> f32 {
  switch sort {
    case 86u: { return 1.7; }
    case 88u: { return 0.34; }
    case 82u: { return 0.8; }
    default: { return 1.25; }
  }
}
// Metres from window to window, from floor to floor, of the ground floor, and above the last one.
fn own_grid(kind: u32) -> vec4f {
  switch kind & 0xfeu {
    case 82u: { return vec4f(2.55, 3.45, 3.9, 0.8); }
    case 84u: { return vec4f(2.8, 3.6, 4.6, 1.25); }
    case 86u: { return vec4f(4.3, 5.2, 5.6, 1.7); }
    case 88u: { return vec4f(2.5, 3.4, 3.4, 0.34); }
    default: { return vec4f(2.95, 3.95, 4.7, 1.25); }
  }
}
fn own_pane(kind: u32) -> vec4f {
  switch kind & 0xfeu {
    case 82u: { return vec4f(0.41, 0.58, 0.16, 0.24); }
    case 84u: { return vec4f(0.45, 0.62, 0.16, 0.24); }
    case 86u: { return vec4f(0.41, 0.70, 0.55, 0.42); }
    case 88u: { return vec4f(0.90, 0.60, 0.5, 0.3); }
    default: { return vec4f(0.40, 0.60, 0.16, 0.24); }
  }
}

// A flower or a leaf of the glazed tiles, or nothing: colour and how much of it. `h` 0 at the best floor, 1 below the cornice.
fn vienna_tiles(u: f32, y: f32, h: f32, w: vec2f) -> vec4f {
  let cell = 0.62;
  let at = vec2f(u, y) / cell;
  let id = vec2i(floor(at));
  let a = city_hash(u32(id.x + 4096), u32(id.y + 64), 11u);
  let b = city_hash(u32(id.x + 4096), u32(id.y + 64), 12u);
  let q = (fract(at) - 0.5 - 0.22 * (vec2f(a, b) - 0.5)) * cell;
  let turn = atan2(q.y, q.x);
  let r = length2(q);
  let petals = 0.17 + 0.075 * cos(turn * 5.0 + a * 6.0);
  let soft = max(max(w.x, w.y), 0.012);
  let there = step(a, 0.18 + 0.75 * h * h);
  let bloom = saturate((petals - r) / soft + 0.5) * there;
  let pink = select(vec3f(0.52, 0.10, 0.13), vec3f(0.60, 0.26, 0.25), b > 0.5);
  let heart = saturate((0.05 - r) / soft + 0.5);
  // Stems wind up between them.
  let stem = saturate((0.028 - abs(u - 1.4 * round(u / 1.4) - 0.34 * sin(y * 1.25 + round(u / 1.4) * 2.1))) / soft + 0.5);
  let leaf = max(stem, saturate((0.09 - length2(q * vec2f(1.0, 2.1) + vec2f(0.0, 0.16))) / soft + 0.5) * step(0.35, b)) * smoothstep(-0.05, 0.12, h);
  let green = select(vec3f(0.10, 0.24, 0.11), vec3f(0.08, 0.19, 0.26), a > 0.6);
  let c = mix(mix(green, pink, bloom), vec3f(0.70, 0.48, 0.10), heart * bloom);
  // From afar the tiles are a tint.
  let clear = 1.0 - smoothstep(0.12, 0.45, max(w.x, w.y));
  return mix(vec4f(0.36, 0.20, 0.17, 0.30 * h + 0.08), vec4f(c, max(bloom, leaf)), clear);
}
// How much of a wall is gilded: medallions under the cornice with ribbons falling from them, palm leaves at the corners.
fn vienna_medals(from_pier: f32, below: f32, w: vec2f) -> f32 {
  let soft = max(max(w.x, w.y), 0.008);
  let r = length2(vec2f(from_pier, below - 1.05));
  let ring = saturate((0.035 - abs(r - 0.52)) / soft + 0.5);
  let q = vec2f(abs(from_pier + 0.05), below - 1.0);
  let head = saturate((0.23 - length2(q * vec2f(1.0, 0.8))) / soft + 0.5);
  let rays = covered(atan2(from_pier, below - 1.05) * 3.0, soft * 5.0, 0.4) * band(r, 0.56, 0.72, soft);
  let long = 1.7 + 0.9 * (1.0 - abs(from_pier) / 0.42);
  let ribbons = covered(from_pier / 0.14 + 0.5, w.x / 0.14, 0.34) * band(abs(from_pier), -1.0, 0.42, w.x) * band(below, 1.62, 1.62 + long, w.y);
  return max(max(ring, head * 0.75), max(rays, ribbons));
}

fn own_front(in: Varying, kind: u32, seed: u32, w: vec2f) -> Front {
  let up = vec3f(0.0, 1.0, 0.0);
  let n = normalize(in.normal);
  let t = vec3f(-n.z, 0.0, n.x);
  let u = in.object.x;
  let y = in.object.y;
  let bay = in.grid.x;
  let storey = in.grid.y;
  let sort = kind & 0xfeu;
  // A stall has one floor, whatever the grid makes of its height.
  let low = select(in.grid.z, in.object.z - 0.34, sort == VIENNA_STALL);
  let palace = sort >= VIENNA_PALACE;
  let stall = sort == VIENNA_STALL;
  let wagner = sort == VIENNA_WAGNER;
  let whole = vienna_crown(sort);
  let height = in.object.z;
  let length = in.wall.w;
  let crown = min(in.grid.w, whole);
  let floors = floor((in.object.z - in.grid.w - low) / storey + 0.5);
  let crown_from = height - crown;
  let bald = in.pane.x == 0.0;
  let key = in.key & 0x7ffu;
  let bits = in.key >> 16u;
  let style = bits & 7u;
  let plain = sort == VIENNA_PLAIN;
  let rich = sort == VIENNA_STUCCO;
  let flooded = (bits & VIENNA_FLOODED) != 0u;
  let night = g.lamps;
  let pick = city_hash(seed, 21u, 7u);
  let taste = city_hash(seed, 22u, 7u);
  let d = normalize(in.world - g.camera);
  let ray = vec3f(dot(d, t), d.y, max(-dot(d, n), 0.02));
  let sun = vec3f(dot(day.sun_direction, t), day.sun_direction.y, dot(day.sun_direction, n));
  let slant = sun.xy / max(sun.z, 0.04);
  let soft = max(w.x, w.y);
  material.emissive = vec3f(0.0);
  own_sun = 1.0;
  // Lamps of the street shine up at the fronts.
  let street = vec3f(1.0, 0.76, 0.51) * 0.15 * exp(-max(y, 0.0) / 9.0) * select(1.0, 0.35, bald);

  let on_ground = y < low;
  let shops = (stall || (in.look & SHOPS) != 0u) && low > 0.0 && !palace;
  let paint = in.wall.rgb;
  let trim = min(paint * select(1.12, 1.3, rich || plain) + 0.05, vec3f(0.80));

  // --- which window ---
  var cell_size = vec2f(bay, storey);
  var q = vec2f(u / bay, (y - low) / storey);
  var open = vec2f(in.pane.x * bay, in.pane.y * storey);
  var sill = select(0.82, 0.55, palace);
  var reveal = select(0.24, 0.42, palace);
  if on_ground {
    cell_size.y = low;
    q.y = y / low;
    sill = 0.55;
    open.y = low - 1.35;
    if shops {
      open = vec2f(bay - 0.34, low - 1.35);
      sill = 0.42;
      reveal = 0.14;
      if stall {
        open = vec2f(bay - 0.2, 1.5);
        sill = 0.95;
        reveal = 0.5;
      }
    }
    if palace {
      open = vec2f(min(bay * 0.6, 2.7), low - 1.15);
      sill = 0.1;
      reveal = 0.75;
    }
  }
  let cell = vec2i(floor(q)) + vec2i(0, select(1, 0, on_ground));
  let bays = u32(max(1.0, floor(length / bay + 0.5)));
  let door = on_ground && (in.look & FRONT) != 0u && cell.x == i32((seed >> 3u) % bays) && !bald && !palace;
  if door {
    open = vec2f(min(bay - 0.4, 1.9), low - 0.75);
    sill = 0.03;
    reveal = 0.3;
  }
  let shop = shops && on_ground && !door;
  let from_middle = (fract(q.x) - 0.5) * cell_size.x;
  let above = fract(q.y) * cell_size.y;
  let in_crown = y > crown_from;
  let windowed = select(1.0, 0.0, in_crown || bald || y < 0.0);
  let own = city_hash(u32(cell.x + 4096) + key * 131u, u32(cell.y + 64), seed + 1u);
  // The best floor: rooms are highest there, and so are the windows' roofs.
  let noble = select(1.0, 2.0, floors > 4.5);

  // --- the wall ---
  let broad = noise(vec2f(u * 0.31 + f32(seed & 63u), y * 0.23));
  let grain = noise(vec2f(u, y) * 7.0) * (1.0 - smoothstep(0.03, 0.1, soft));
  var wall = paint * (0.90 + 0.12 * broad + 0.06 * grain);
  let rustic = (rich && f32(cell.y) < noble && !in_crown) || (on_ground && !stall);
  if rustic || palace {
    let row = floor(y / 0.46);
    let own_stone = city_hash(u32(i32(row) + 64), u32(i32(floor(u / 1.05 + 0.5 * row)) + 64), seed) * (1.0 - smoothstep(0.15, 0.5, w.y));
    let joint = max(lines(y, 0.46, 0.035, w.y), lines(u + 0.52 * row, 1.05, 0.03, w.x));
    wall *= (0.95 + 0.1 * own_stone) * (1.0 - 0.38 * joint);
  }
  if stall {
    // Upright boards.
    wall *= 1.0 - 0.4 * lines(u, 0.18, 0.02, w.x);
  }
  var shade = 1.0;
  if on_ground && !shop && !bald && !stall {
    // Deep courses.
    wall *= 1.0 - 0.5 * lines(y, 0.46, 0.055, w.y);
    let foot = band(y, -9.0, 0.6, w.y);
    wall = mix(wall, paint * 0.62, foot);
  }
  // Rain and soot under everything that stands out.
  let stain = noise(vec2f(u * 0.9 + f32(key & 255u), y * 0.11)) * 0.6 + noise(vec2f(u, y) * 0.23 + f32(seed & 63u)) * 0.4;
  let dirt = city_hash(seed, 12u, 7u);
  let runs = noise(vec2f(u * 5.3 + f32(key & 127u) * 3.1, y * 0.21)) * 0.65 + noise(vec2f(u * 17.0, y * 0.5)) * 0.35;
  wall *= 1.0 - (0.06 + 0.22 * dirt) * smoothstep(0.3, 0.95, stain);
  wall *= 1.0 - (0.08 + 0.25 * dirt) * smoothstep(0.45, 0.8, runs) * smoothstep(3.0, 0.0, crown_from - y) * step(y, crown_from);
  wall *= mix(vec3f(0.82, 0.81, 0.78), vec3f(1.0), smoothstep(0.0, 2.2, y + 0.6 * stain));
  if bald {
    wall = mix(wall, vec3f(0.42, 0.40, 0.36) * (0.8 + 0.3 * stain), 0.7);
  }

  if !bald {
    // Cornice with its teeth, a course over the ground floor and under every balcony.
    let lip = band(y, crown_from, height + 9.0, w.y);
    let teeth = covered(u / 0.36, w.x / 0.36, 0.52);
    wall = mix(wall, trim * (1.0 - 0.45 * band(y, crown_from + 0.12, crown_from + 0.32, w.y) * (1.0 - teeth)), lip);
    wall *= 1.0 - 0.35 * lip * band(y, crown_from + 0.42, crown_from + 0.48, w.y);
    shade *= 1.0 - 0.9 * band(y, crown_from - 0.45 * max(slant.y, 0.0), crown_from, max(w.y, 0.06));
    if palace && in_crown {
      // A balustrade over it.
      let baluster = band(y, height - 0.92, height - 0.14, w.y) * (1.0 - covered(u / 0.3, w.x / 0.3, 0.52));
      wall = mix(wall, vec3f(0.05), baluster * 0.8 * (1.0 - band(abs(from_middle), bay * 0.5 - 0.45, 99.0, w.x)));
    }
    if low > 0.0 && floors > 0.5 {
      let course = band(y, low - 0.3, low + 0.02, w.y);
      wall = mix(wall, trim, course);
      wall *= 1.0 - 0.4 * band(y, low - 0.36, low - 0.3, max(w.y, 0.03));
      shade *= 1.0 - 0.8 * band(y, low - 0.3 - 0.2 * max(slant.y, 0.0), low - 0.3, max(w.y, 0.05));
    }
    if palace && !on_ground && !in_crown {
      // Flat columns between the windows with a capital each.
      let off = bay * 0.5 - abs(from_middle);
      let half_wide = min(0.42, bay * 0.12);
      let column = band(off, -9.0, half_wide, w.x);
      let round = 0.72 + 0.36 * sqrt(max(1.0 - (off / half_wide) * (off / half_wide), 0.0));
      let capital = band(above, storey - 0.75, storey - 0.18, w.y);
      let flutes = 1.0 - 0.3 * covered(off / 0.14, w.x / 0.14, 0.35) * (1.0 - capital);
      wall = mix(wall, trim * round * flutes * (1.0 - 0.35 * capital * covered(off / 0.16 + y / 0.2, soft / 0.16, 0.5)), column);
      wall = mix(wall, trim * 0.96, band(above, storey - 0.18, 99.0, w.y) + band(above, -1.0, 0.24, w.y) * column);
      shade *= 1.0 - 0.5 * band(off, half_wide, half_wide + 0.2 * abs(slant.x), max(w.x, 0.04));
    }
    if rich && !on_ground && length > 7.0 {
      // Corner stones, or flat columns at both ends of the house.
      let edge = min(u, length - u);
      let odd = floor(y / 0.46) - 2.0 * floor(floor(y / 0.46) * 0.5);
      let wide = mix(0.5, 0.8, odd);
      wall = mix(wall, trim * (1.0 - 0.35 * lines(y, 0.46, 0.03, w.y)), band(edge, 0.05, wide, w.x));
      wall *= 1.0 - 0.3 * band(edge, wide, wide + 0.05, max(w.x, 0.03));
      // Flat columns through two floors on some, a moulding over the rusticated part on all.
      if f32(cell.y) >= noble && f32(cell.y) < floors && pick > 0.55 && !in_crown {
        let off = bay * 0.5 - abs(from_middle);
        let shaft = band(off, -9.0, 0.24, w.x);
        let rounded = 0.86 + 0.22 * sqrt(max(1.0 - (off / 0.24) * (off / 0.24), 0.0));
        wall = mix(wall, trim * rounded, shaft);
        wall *= 1.0 - 0.35 * band(off, 0.24, 0.3, max(w.x, 0.03));
      }
      let ledge_y = y - low - (noble - 1.0) * storey;
      wall = mix(wall, trim * (1.0 - 0.3 * band(ledge_y, -0.1, -0.05, w.y)), band(ledge_y, -0.28, 0.06, w.y));
      wall *= 1.0 - 0.45 * band(ledge_y, -0.4, -0.28, max(w.y, 0.04));
    }
    if (rich || plain) && !on_ground && !in_crown {
      // A thin moulding at every floor.
      wall = mix(wall, trim, band(above, -0.02, 0.13, w.y) * 0.8);
      wall *= 1.0 - 0.3 * band(above, storey - 0.09, storey, max(w.y, 0.03));
    }
    if rich && in_crown {
      // Consoles that carry the cornice.
      let console = covered(u / 0.74, w.x / 0.74, 0.34) * band(y, crown_from + 0.1, crown_from + 0.72, w.y);
      wall = mix(wall * (1.0 - 0.45 * band(y, crown_from + 0.1, crown_from + 0.72, w.y)), trim, console);
    }
    if wagner && !on_ground {
      let up_there = saturate((y - low) / max(crown_from - low, 1.0));
      if style == VIENNA_TILES {
        let tile = vienna_tiles(u, y, up_there, w);
        wall = mix(wall, tile.rgb, tile.a * select(1.0, 0.35, in_crown));
      } else if style == VIENNA_MEDALS {
        let gilt = vienna_medals(bay * 0.5 - abs(from_middle), crown_from - y, w) * step(low, y);
        wall = mix(wall, VIENNA_GOLD, gilt);
      } else {
        // Studs of metal hold the slabs.
        let stud = length2(vec2f((fract(u / 0.8) - 0.5) * 0.8, (fract(y / 0.62) - 0.5) * 0.62));
        wall = mix(wall, vec3f(0.35, 0.34, 0.31), saturate((0.03 - stud) / soft + 0.5) * (1.0 - smoothstep(0.02, 0.07, soft)));
      }
      wall = mix(wall, trim, band(above, -0.02, 0.1, w.y) * 0.5);
    }
  }

  // --- windows ---
  let centre = sill + open.y * 0.5;
  // Arches: the opening's top falls towards its sides.
  let arched = palace && (on_ground || cell.y == 1);
  let arch_drop = select(0.0, open.x * 0.5 - sqrt(max(open.x * open.x * 0.25 - from_middle * from_middle, 0.0)), arched && abs(from_middle) < open.x * 0.5);
  let across = covered(q.x, w.x / cell_size.x, open.x / cell_size.x);
  let rise = band(above, sill, sill + open.y - arch_drop, w.y);
  let far_rise = covered(q.y - centre / cell_size.y + 0.5, w.y / cell_size.y, open.y / cell_size.y);
  let near = 1.0 - smoothstep(0.12, 0.35, max(w.x / cell_size.x, w.y / cell_size.y));
  var glazed = across * mix(far_rise, rise, near) * windowed;
  if windowed > 0.0 && !shop && near > 0.0 {
    let half = open.x * 0.5;
    let e = abs(from_middle) - half;
    // Mouldings around it, a key stone, on the best floor a little roof.
    let around = band(e, -9.0, 0.2, w.x) * band(above, sill, sill + open.y - arch_drop + 0.2, w.y);
    let fold = band(max(e, above - sill - open.y + arch_drop), 0.09, 0.12, soft);
    wall = mix(wall, trim * (1.0 - 0.35 * fold), around * near * select(1.0, 0.45, plain));
    let head = above - sill - open.y;
    if !on_ground && (rich || palace) {
      let key_stone = band(abs(from_middle), -9.0, 0.13 + 0.05 * head, w.x) * band(head, -0.02, 0.3, w.y);
      wall = mix(wall, trim * 1.06, key_stone * near);
      // A field with a relief under the sill.
      let field = band(above, 0.2, sill - 0.16, w.y) * band(abs(from_middle), -9.0, half + 0.05, w.x) * near * select(0.0, 1.0, f32(cell.y) >= noble);
      let relief = 0.8 + 0.25 * covered(from_middle / 0.17 + 0.3 * sin(above * 21.0), soft / 0.17, 0.5);
      wall = mix(wall, trim * relief, field * 0.8);
      wall = mix(wall, trim * 1.05, band(above, sill - 0.13, sill, w.y) * band(abs(from_middle), -9.0, half + 0.24, w.x) * near);
      if f32(cell.y) >= noble && (f32(cell.y) < noble + 2.0 || palace) {
        let side = half + 0.34;
        let share = abs(from_middle) / side;
        // Gables and bows in turn on the best floor, straight ledges over it.
        let pointed = 0.52 * (1.0 - share);
        let bowed = 0.44 * (1.0 - share * share);
        let bow = select(0.0, select(bowed, pointed, (cell.x & 1) == 0 || taste < 0.4), f32(cell.y) == noble || palace);
        let hollow = band(head, 0.38, 0.22 + bow, w.y) * band(abs(from_middle), -9.0, side - 0.16, w.x);
        let ledge = band(head, 0.26, 0.36 + bow, w.y) * band(abs(from_middle), -9.0, side, w.x);
        wall = mix(wall, trim * (1.08 - 0.42 * hollow), ledge * near);
        wall *= 1.0 - 0.45 * near * band(head, 0.2, 0.26, max(w.y, 0.03)) * band(abs(from_middle), -9.0, side, w.x);
        shade *= 1.0 - 0.8 * near * band(head, 0.26 - 0.22 * max(slant.y, 0.0), 0.26, max(w.y, 0.04)) * band(abs(from_middle), -9.0, side, w.x);
      }
    }
  }
  var out = Front(wall, 0.86, n, vec3f(0.04));
  own_sun = shade;

  let like = select(HOUSE, CIVIC, palace);
  let lamp = lamp_in(like, seed, key, cell);
  let per_pixel = w / cell_size;
  var glow = mix(lamps_far(like, seed, key, q, per_pixel), lamp.colour * lamp.on, 1.0 - smoothstep(0.5, 1.1, max(per_pixel.x, per_pixel.y)));
  if shop {
    glow = mix(vec3f(1.0, 0.70, 0.40), vec3f(1.0, 0.90, 0.74), own) * (0.55 + 0.3 * own);
  } else if palace && (flooded || on_ground) {
    glow = vec3f(1.0, 0.66, 0.34) * (0.45 + 0.4 * own);
  }
  var lit_on = select(lamp.on, 1.0, shop || (palace && flooded));
  var inside = vec3f(0.030, 0.032, 0.034);
  let daylight = day.sky * 0.055 * vec3f(0.95, 1.0, 1.06) + day.sun_color * (0.018 * day.sun_on * max(sun.z, 0.15));
  var light = glow * night * 0.85 * LAMP_LIGHT;
  if near > 0.0 && glazed > 0.0 {
    let half = open * 0.5;
    let on_wall = vec2f(from_middle, above - centre);
    let behind = on_wall + ray.xy / ray.z * reveal;
    var past = abs(behind) - half;
    if arched {
      let up_there = behind.y - (half.y - half.x);
      if up_there > 0.0 {
        let r = length2(vec2f(behind.x, up_there)) - half.x;
        past = vec2f(r, r - 0.01);
      }
    }
    if max(past.x, past.y) > 0.0 {
      let sideways = past.x > past.y;
      let hit = select(mix(t * -sign(behind.x), n, 0.2), mix(up * -sign(behind.y), n, 0.2), !sideways);
      out.base = mix(out.base, trim * 0.72, near * glazed);
      out.normal = normalize(mix(n, hit, near * glazed));
      own_sun = mix(shade, 0.35 * shade, near * glazed);
      glazed *= 1.0 - near;
    } else {
      let edge = min(-past.x, -past.y);
      var frame = mix(vec3f(0.70, 0.69, 0.65), vec3f(0.24, 0.15, 0.08), step(0.86, taste));
      let sunny = abs(behind + slant * reveal) - half;
      own_sun = mix(shade, shade * saturate(0.5 - max(sunny.x, sunny.y) / max(soft, 0.02)), near * glazed);
      var bar = saturate((0.05 - edge) / soft + 0.5);
      if door {
        // Two leaves of heavy wood under a pane.
        let leaf = PAINTS[(seed >> 7u) % 6u] * 1.1;
        let rel = (behind + half) / open;
        let panel = min(covered(rel.x * 2.0, soft / open.x * 2.0, 0.72), covered(rel.y * 4.0, soft / open.y * 4.0, 0.82));
        let glass = step(0.76, rel.y) * panel;
        frame = leaf * mix(0.55, 1.0, panel);
        frame = mix(frame, vec3f(0.55, 0.40, 0.16), band(length2(abs(behind) - vec2f(0.12, 0.35)), -1.0, 0.045, soft));
        bar = max(bar, 1.0 - glass);
      } else if shop {
        frame = PAINTS[(seed >> 2u) % 12u] * 0.9;
        bar = max(bar, saturate((0.028 - abs(behind.x)) / soft + 0.5) * step(0.4, own));
        bar = max(bar, band(behind.y, half.y - 0.55, half.y - 0.49, soft));
      } else {
        // Two leaves, and two small ones over them: the box windows of the city.
        bar = max(bar, saturate((0.045 - abs(behind.x)) / soft + 0.5));
        if palace {
          bar = max(bar, max(lines(behind.y + half.y - 0.2, open.y / 5.0, 0.035, soft), lines(behind.x, open.x / 4.0, 0.035, soft)));
        } else {
          bar = max(bar, band(abs(behind.y - open.y * 0.2), -1.0, 0.055, soft));
        }
      }
      if PAINT {
        let curtain = half.x - abs(behind.x) < 0.26 * open.x && own > 0.25 && !shop && !palace;
        let blind = city_hash(u32(cell.x + 4096), u32(cell.y + 64) + key * 57u, seed + 5u);
        let hangs = half.y - behind.y < open.y * select(0.0, blind, blind > 0.72) && !shop && !palace;
        if curtain || hangs {
          let cloth = mix(vec3f(0.66, 0.62, 0.54), vec3f(0.55, 0.52, 0.48), own) * (0.85 + 0.15 * sin(select(behind.x * 52.0, behind.y * 90.0, hangs)));
          inside = cloth * (daylight * 1.8 + lamp.colour * lamp.on * night * 0.5 * LAMP_LIGHT);
        } else {
          let here = RoomLamp(select(lamp.colour * 0.85, glow, shop || palace), lit_on * max(night, select(0.0, 0.3, shop)));
          inside = room(like, seed, key, cell, vec2f(behind.x, behind.y + half.y + sill), ray, vec2f(max(cell_size.x, 2.6), cell_size.y), here, daylight * 1.7);
          if shop {
            // Lamps under the ceiling: darker towards the floor, goods in rows on the back wall.
            let rise = saturate((behind.y + half.y) / open.y);
            let row = floor(rise * 5.0);
            let ware = city_hash(u32(i32(floor((behind.x + ray.x / ray.z * 1.6) / 0.34)) + 4096), u32(row) + seed, 9u);
            let tint = mix(vec3f(1.0), PAINTS[u32(ware * 11.9)] * 2.2 + 0.25, step(0.35, ware) * step(rise, 0.78) * 0.55);
            inside *= tint * mix(0.38, 1.1, smoothstep(0.0, 0.9, rise));
          }
        }
        light = mix(light, inside, near);
        inside = mix(vec3f(0.03), vec3f(0.0), near);
      }
      out.base = mix(out.base, frame, bar * near * glazed);
      glazed *= 1.0 - bar * near;
    }
  } else {
    own_sun = shade * mix(1.0, 0.8, glazed);
  }
  let lean = vec2f(own, city_hash(u32(cell.x + 4096), u32(cell.y + 64), key + 77u)) - 0.5;
  let settled = 1.0 - smoothstep(0.3, 0.9, max(w.x / cell_size.x, w.y / cell_size.y));
  out.base = mix(out.base, inside, glazed);
  material.emissive = light * 0.93 * glazed;
  out.normal = normalize(mix(out.normal, normalize(n + (t * lean.x + up * lean.y) * 0.018 * settled), glazed));
  out.rough = mix(out.rough, mix(0.14, 0.08, settled), glazed);
  out.f0 = mix(out.f0, vec3f(0.045), glazed);

  if shop && !bald && !stall {
    // The shop's name on a painted board, in letters nobody can read, and cloth over some.
    let colour = PAINTS[(seed >> 2u) % 12u] * 0.9;
    let board = band(y, low - 0.98, low - 0.34, w.y) * band(min(u, length - u), 0.12, 1e4, w.x);
    let letter = covered(u / 0.3, w.x / 0.3, 0.55) * band(y, low - 0.8, low - 0.54, w.y) * band(abs(u - length * 0.5), -1.0, length * (0.1 + 0.16 * pick), w.x)
      * step(0.12, city_hash(u32(i32(floor(u / 0.3)) + 64), seed, 3u));
    let face = mix(colour, vec3f(0.80, 0.64, 0.34), letter * 0.9);
    out.base = mix(out.base, face, board);
    out.rough = mix(out.rough, 0.4, board);
    out.normal = normalize(mix(out.normal, n, board));
    out.f0 = mix(out.f0, vec3f(0.04), board);
    material.emissive = mix(material.emissive, (face * 0.35 + vec3f(1.0, 0.72, 0.36) * 1.3 * letter) * night * LAMP_LIGHT, board);
    if taste > 0.75 {
      let cloth = band(y, low - 1.75, low - 0.95, w.y) * band(min(u, length - u), 0.3, 1e4, w.x);
      let dye = select(select(vec3f(0.30, 0.018, 0.022), vec3f(0.018, 0.075, 0.05), pick > 0.4), vec3f(0.42, 0.37, 0.28), pick > 0.75);
      let fringe = band(y, low - 1.75, low - 1.56, w.y) * (1.0 - covered(u / 0.34, w.x / 0.34, 0.85));
      let there = cloth * (1.0 - fringe);
      out.base = mix(out.base, dye, there);
      out.normal = normalize(mix(out.normal, normalize(n + up * 0.8), there));
      out.rough = mix(out.rough, 0.92, there);
      out.f0 = mix(out.f0, vec3f(0.03), there);
      // The light of the shop comes through it.
      material.emissive = mix(material.emissive, dye * vec3f(1.0, 0.75, 0.5) * 0.8 * night * LAMP_LIGHT, there);
      own_sun = mix(own_sun, 1.0, there);
      own_sun *= 1.0 - 0.9 * band(y, low - 1.75 - 1.1 * max(slant.y, 0.0), low - 1.75, max(w.y, 0.05));
    }
  }

  if stall && !bald && on_ground {
    // Striped cloth over the counter; what lies on it glows under bare bulbs.
    let cloth = band(y, 2.25, 3.05, w.y);
    let stripe = covered(u / 0.62, w.x / 0.62, 0.5);
    let dye = mix(vec3f(0.62, 0.58, 0.48), select(vec3f(0.05, 0.17, 0.09), vec3f(0.36, 0.04, 0.035), pick > 0.5), stripe);
    out.base = mix(out.base, dye, cloth);
    out.normal = normalize(mix(out.normal, normalize(n + up * 0.9), cloth));
    out.rough = mix(out.rough, 0.9, cloth);
    out.f0 = mix(out.f0, vec3f(0.03), cloth);
    material.emissive = mix(material.emissive, dye * vec3f(1.0, 0.72, 0.42) * 0.75 * night * LAMP_LIGHT, cloth);
    let goods = band(y, 0.95, 1.5, w.y);
    let fruit = PAINTS[(u32(i32(floor(u / 0.42)) + 64) * 5u + seed) % 12u] * 1.6 + vec3f(0.22, 0.09, 0.0);
    let heap = 0.6 + 0.5 * noise(vec2f(u, y) * 11.0);
    out.base = mix(out.base, fruit * heap, goods);
    out.rough = mix(out.rough, 0.6, goods);
    out.normal = normalize(mix(out.normal, normalize(n + up * 0.6), goods));
    material.emissive = mix(material.emissive, fruit * heap * vec3f(1.0, 0.8, 0.55) * 1.2 * night * LAMP_LIGHT, goods);
    glazed *= 1.0 - max(cloth, goods);
  }
  if night > 0.0 {
    var bounced = street;
    if flooded {
      // Lamps at the foot, on the ledge over the ground floor and at every pier.
      let pier = 0.55 + 0.45 * pow(abs(from_middle) / (bay * 0.5), 2.0);
      let from_ledge = max(y - low, 0.0);
      bounced += VIENNA_FLOOD * (0.95 * exp(-max(y, 0.0) / 4.0) * select(0.6, 1.0, on_ground) + select(1.05 * exp(-from_ledge / 9.0) + 0.16, 0.0, on_ground)) * pier;
    }
    if wagner && style != 0u {
      // Lamps on the masts of the market show the ornament.
      bounced += vec3f(1.0, 0.80, 0.55) * 0.55;
    }
    material.emissive += out.base * bounced * (night * LAMP_LIGHT) * (1.0 - glazed);
  }
  return out;
}
