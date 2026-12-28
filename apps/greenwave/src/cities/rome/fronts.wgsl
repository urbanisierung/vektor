// House fronts of Rome, after the engine's city_town.wgsl. Which house gets which kind: packages/newyork/src/fronts/rome.ts.
// Odd kinds stand under a low roof of tiles, even ones are flat: the wall is painted the same way. `Building.material`: 8 floodlights.
const ROME_PALAZZO = 80u; // Renaissance: corner stones, stone frames with little gables, a deep cornice
const ROME_PLAIN = 82u;   // plaster and wooden shutters
const ROME_MODERN = 84u;  // travertine of the thirties
const ROME_PALACE = 86u;  // the great public ones
const ROME_RUIN = 88u;    // brick without windows
const ROME_CHURCH = 90u;
const ROME_FLOODED = 8u;
const ROME_FLOOD = vec3f(1.0, 0.68, 0.36);
const ROME_STONE = vec3f(0.56, 0.49, 0.37); // travertine
const ROME_WOOD = array<vec3f, 6>(
  vec3f(0.022, 0.068, 0.040), vec3f(0.030, 0.090, 0.055), vec3f(0.085, 0.045, 0.024), vec3f(0.150, 0.150, 0.135),
  vec3f(0.038, 0.072, 0.060), vec3f(0.060, 0.034, 0.022),
);

// Bay, storey, ground floor, cornice.
fn own_grid(kind: u32) -> vec4f {
  switch kind & 0xfeu {
    case 80u: { return vec4f(3.6, 4.2, 5.0, 1.35); }
    case 84u: { return vec4f(2.9, 3.4, 4.6, 0.8); }
    case 86u: { return vec4f(4.4, 5.6, 6.4, 2.0); }
    case 88u: { return vec4f(4.6, 4.8, 0.0, 0.0); }
    case 90u: { return vec4f(6.5, 8.5, 9.0, 1.8); }
    default: { return vec4f(2.85, 3.45, 4.3, 0.8); }
  }
}
fn own_pane(kind: u32) -> vec4f {
  switch kind & 0xfeu {
    case 80u: { return vec4f(0.34, 0.54, 0.16, 0.24); }
    case 84u: { return vec4f(0.44, 0.55, 0.16, 0.2); }
    case 86u: { return vec4f(0.34, 0.60, 0.55, 0.42); }
    case 88u: { return vec4f(0.3, 0.4, 0.1, 0.2); }
    case 90u: { return vec4f(0.3, 0.52, 0.1, 0.3); }
    default: { return vec4f(0.37, 0.57, 0.16, 0.24); }
  }
}

fn own_front(in: Varying, kind: u32, seed: u32, w: vec2f) -> Front {
  let up = vec3f(0.0, 1.0, 0.0);
  let n = normalize(in.normal);
  let t = vec3f(-n.z, 0.0, n.x);
  let u = in.object.x;
  let y = in.object.y;
  let bay = in.grid.x;
  let storey = in.grid.y;
  let low = in.grid.z;
  let sort = kind & 0xfeu;
  let palazzo = sort == ROME_PALAZZO;
  let plain = sort == ROME_PLAIN;
  let modern = sort == ROME_MODERN;
  let palace = sort == ROME_PALACE;
  let ruin = sort == ROME_RUIN;
  let church = sort == ROME_CHURCH;
  let great = palace || church;
  let whole = own_grid(kind).w;
  // A roof of tiles takes the wall from above: the cornice sits under its eaves.
  let over = max(in.grid.w - whole, 0.0);
  let height = in.object.z - over;
  let length = in.wall.w;
  let crown = min(in.grid.w, whole);
  let crown_from = height - crown;
  let bald = in.pane.x == 0.0;
  let key = in.key & 0x7ffu;
  let bits = in.key >> 16u;
  let flooded = (bits & ROME_FLOODED) != 0u;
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
  let edge = min(u, length - u);
  let paint = in.wall.rgb;
  let stone = select(ROME_STONE, paint * 1.08 + 0.02, modern || great);
  let broad = noise(vec2f(u * 0.31 + f32(seed & 63u), y * 0.23));
  let grain = noise(vec2f(u, y) * 7.0) * (1.0 - smoothstep(0.03, 0.1, soft));
  let stain = noise(vec2f(u * 0.9 + f32(key & 255u), y * 0.11)) * 0.6 + noise(vec2f(u, y) * 0.23 + f32(seed & 63u)) * 0.4;
  let runs = noise(vec2f(u * 5.3 + f32(key & 127u) * 3.1, y * 0.21)) * 0.65 + noise(vec2f(u * 17.0, y * 0.5)) * 0.35;
  // The street lamps of Rome hang low and yellow: the plaster glows above them and fades to the roof.
  let lamps = vec3f(1.0, 0.57, 0.23) * (0.30 * exp(-max(y, 0.0) / 8.5) + 0.025)
    * (0.75 + 0.5 * noise(vec2f(u * 0.11 + f32(seed & 31u), 0.5))) * select(1.0, 0.45, bald);

  if ruin {
    // Thin Roman bricks, courses of tile, holes of old scaffolds, broken arches, weeds on top.
    var brick = paint * bricks(vec2f(u, y * 1.4), w * vec2f(1.0, 1.4), seed) * (0.6 + 0.7 * broad);
    brick = mix(brick, vec3f(0.30, 0.23, 0.15) * (0.7 + 0.5 * grain), smoothstep(0.55, 0.75, noise(vec2f(u, y) * 0.34 + f32(seed & 15u))));
    brick *= 1.0 - 0.3 * lines(y, 1.45, 0.09, w.y);
    let hole = covered(u / 1.9, w.x / 1.9, 0.09) * covered(y / 1.45 + 0.4, w.y / 1.45, 0.11);
    brick *= 1.0 - 0.8 * hole;
    var dark = 0.0;
    let q = vec2f((fract(u / bay) - 0.5) * bay, y - floor(y / storey) * storey);
    if city_hash(u32(i32(floor(u / bay)) + 64), u32(i32(floor(y / storey)) + 8), seed) > 0.55 && y < height - 1.2 && length > 4.0 {
      let r = length2(vec2f(q.x, max(q.y - 2.1, 0.0)));
      dark = saturate((1.15 - r) / max(soft, 0.02) + 0.5) * band(q.y, 0.3, 9.0, w.y);
      let ring = saturate((1.5 - r) / max(soft, 0.02) + 0.5) * band(q.y, 2.1, 9.0, w.y) * (1.0 - dark);
      brick = mix(brick, paint * 1.25, ring);
    }
    // The top is broken off: black bites of sky do not work, dark ones do.
    let bite = noise(vec2f(u * 0.7 + f32(seed & 31u), 3.0)) * 1.6 + noise(vec2f(u * 2.9, 1.0)) * 0.5;
    brick = mix(brick, vec3f(0.035, 0.05, 0.02), band(y, height - bite, height + 9.0, w.y) * 0.85);
    brick *= 1.0 - 0.9 * dark;
    // Lamps in the grass at its foot.
    let spot = 0.35 + 0.65 * pow(0.5 + 0.5 * cos(u * 1.15 + f32(seed & 7u)), 2.0);
    material.emissive = brick * ROME_FLOOD * (1.5 * exp(-max(y, 0.0) / 4.5) * spot + 0.07) * (night * LAMP_LIGHT);
    return Front(brick, 0.94, n, vec3f(0.03));
  }

  let on_ground = y < low;
  let shops = (in.look & SHOPS) != 0u && low > 0.0 && !great;

  // --- which window ---
  var cell_size = vec2f(bay, storey);
  var q = vec2f(u / bay, (y - low) / storey);
  var open = vec2f(in.pane.x * bay, in.pane.y * storey);
  var sill = select(0.2, 0.22, great) * storey;
  var reveal = select(0.24, 0.45, great);
  if on_ground {
    cell_size.y = low;
    q.y = y / low;
    sill = 1.35;
    open = vec2f(min(open.x, 1.3), low - 2.5);
    if shops {
      open = vec2f(min(bay - 0.55, 2.3), low - 1.25);
      sill = 0.06;
      reveal = 0.3;
    }
    if great {
      open = vec2f(min(bay * 0.45, 2.3), low - 2.3);
      sill = 1.1;
      reveal = 0.7;
    }
  }
  let cell = vec2i(floor(q)) + vec2i(0, select(1, 0, on_ground));
  let bays = u32(max(1.0, floor(length / bay + 0.5)));
  let door = on_ground && (in.look & FRONT) != 0u && cell.x == i32((seed >> 3u) % bays) && !bald;
  if door {
    open = vec2f(min(bay - 0.35, select(2.4, 3.4, great)), low - 0.55);
    sill = 0.03;
    reveal = 0.5;
  }
  let shop = shops && on_ground && !door;
  // At this hour many have pulled their iron down.
  let trade = city_hash(u32(cell.x + 4096), key, seed + 11u);
  let down = shop && city_hash(u32(cell.x + 4096), key, seed + 13u) > 0.62;
  let from_middle = (fract(q.x) - 0.5) * cell_size.x;
  let above = fract(q.y) * cell_size.y;
  let in_crown = y > crown_from;
  let windowed = select(1.0, 0.0, in_crown || bald || y < 0.0 || (church && cell.y != 1 && !door));
  let own = city_hash(u32(cell.x + 4096) + key * 131u, u32(cell.y + 64), seed + 1u);

  // --- the wall ---
  var wall = paint * (0.86 + 0.2 * broad + 0.07 * grain);
  if plain || palazzo {
    // Old lime wash: clouds of it, darker and paler, and patches where it has fallen off.
    wall *= 0.82 + 0.36 * noise(vec2f(u * 0.45 + f32(key & 63u), y * 0.7));
    let patches = noise(vec2f(u * 0.62 + f32(seed & 127u), y * 0.85)) * 0.7 + noise(vec2f(u, y) * 2.7) * 0.3;
    // Mostly low down, where the damp is.
    let worn = smoothstep(0.73, 0.78, patches + 0.2 * exp(-max(y, 0.0) / 3.0)) * step(select(0.45, 0.8, palazzo), pick) * 0.8;
    let under = select(paint * 0.55 + vec3f(0.08, 0.07, 0.05), vec3f(0.30, 0.15, 0.09) * bricks(vec2f(u, y), w, seed), taste > 0.6);
    wall = mix(wall, under * (0.85 + 0.3 * grain), worn);
  }
  if modern || great {
    // Slabs of travertine, streaked.
    let row = floor(y / 0.75);
    let joint = max(lines(y, 0.75, 0.016, w.y), lines(u + 0.8 * row, 1.6, 0.012, w.x));
    let vein = noise(vec2f(u * 0.6 + row * 7.0, y * 9.0)) * (1.0 - smoothstep(0.05, 0.2, w.y));
    wall *= (0.92 + 0.16 * vein) * (1.0 - 0.3 * joint);
  }
  var shade = 1.0;
  if !modern {
    wall *= 1.0 - (0.05 + 0.2 * taste) * smoothstep(0.35, 0.95, stain);
    wall *= 1.0 - 0.28 * smoothstep(0.45, 0.8, runs) * smoothstep(3.5, 0.0, crown_from - y) * step(y, crown_from);
  }

  // The foot: a darker course of stone, or big rusticated blocks.
  if (palazzo || palace) && on_ground && !shop {
    let joint = max(lines(y, 0.56, 0.07, w.y), lines(u + 0.7 * floor(y / 0.56), 1.4, 0.05, w.x));
    let block = city_hash(u32(i32(floor(y / 0.56)) + 64), u32(i32(floor((u + 0.7 * floor(y / 0.56)) / 1.4)) + 64), seed);
    wall = stone * (0.72 + 0.2 * block + 0.08 * grain) * (1.0 - 0.55 * joint);
  } else if plain && on_ground {
    wall = mix(wall, stone * 0.52 * (1.0 - 0.4 * lines(u, 1.3, 0.02, w.x)), band(y, -9.0, 1.15, w.y));
    wall = mix(wall, stone * 0.8, band(y, 1.15, 1.25, w.y));
  }
  if on_ground {
    wall *= mix(vec3f(0.66, 0.63, 0.58), vec3f(1.0), smoothstep(0.0, 1.6, y + 0.8 * stain));
  }
  if bald {
    wall = mix(wall, paint * 0.62 * (0.8 + 0.3 * stain), 0.6);
  }

  if !bald {
    // The cornice: a bright lip, brackets under it, its shadow; heavy on palaces.
    let lip = band(y, crown_from + crown * 0.5, height + 9.0, w.y);
    let frieze = band(y, crown_from, crown_from + crown * 0.5, w.y);
    let spacing = select(0.62, 0.95, palazzo || great);
    let bracket = covered(u / spacing, w.x / spacing, 0.34) * band(y, crown_from + crown * 0.14, crown_from + crown * 0.5, w.y);
    wall = mix(wall, stone * select(0.55, 0.42, palazzo), frieze * select(0.6, 1.0, palazzo || great));
    wall = mix(wall, stone * 1.05, bracket * select(1.0, 0.0, modern));
    wall = mix(wall, stone * (1.18 - 0.3 * band(y, height - crown * 0.22, height - crown * 0.16, max(w.y, 0.03))), lip);
    wall = mix(wall, stone, band(y, crown_from - 0.06, crown_from + 0.08, w.y));
    wall *= 1.0 - 0.45 * band(y, crown_from - 0.4, crown_from - 0.06, max(w.y, 0.05));
    if low > 0.0 {
      // A course over the ground floor, and under the windows of the best one.
      let course = max(band(y, low - 0.26, low + 0.06, w.y), band(y, low + 0.2 * storey - 0.22, low + 0.2 * storey - 0.02, w.y) * select(0.0, 1.0, palazzo));
      wall = mix(wall, stone, course * select(1.0, 0.6, modern));
      wall *= 1.0 - 0.45 * band(y, low - 0.38, low - 0.26, max(w.y, 0.04));
    }
    if palazzo && length > 5.0 {
      // Corner stones, long and short in turn.
      let row = floor(y / 0.52);
      let wide = select(0.55, 0.95, row - 2.0 * floor(row * 0.5) > 0.5);
      let quoin = band(edge, -1.0, wide, w.x) * band(y, -1.0, crown_from, w.y);
      wall = mix(wall, stone * (1.04 - 0.45 * lines(y, 0.52, 0.05, w.y)), quoin);
      wall *= 1.0 - 0.3 * band(edge, wide, wide + 0.08, max(w.x, 0.03)) * step(y, crown_from);
    }
    if great && !on_ground && !in_crown {
      // Flat columns between the windows, in pairs on churches.
      var off = bay * 0.5 - abs(from_middle);
      if church {
        off = abs(off - 0.75);
      }
      let half_wide = 0.42;
      let column = band(off, -9.0, half_wide, w.x);
      let capital = band(above, cell_size.y - 0.85, cell_size.y - 0.25, w.y);
      wall = mix(wall, stone * (1.1 + 0.25 * capital * covered(off / 0.17 + y / 0.22, soft / 0.17, 0.5)), column);
      wall *= 1.0 - 0.45 * band(off, half_wide, half_wide + 0.18, max(w.x, 0.04));
      wall = mix(wall, stone * 1.1, band(above, cell_size.y - 0.25, 99.0, w.y));
    }
  }

  // --- windows ---
  let centre = sill + open.y * 0.5;
  let arched = on_ground || ((palace || church) && cell.y == 1);
  let arch_drop = select(0.0, open.x * 0.5 - sqrt(max(open.x * open.x * 0.25 - from_middle * from_middle, 0.0)), arched && abs(from_middle) < open.x * 0.5);
  let across = covered(q.x, w.x / cell_size.x, open.x / cell_size.x);
  let rise = band(above, sill, sill + open.y - arch_drop, w.y);
  let far_rise = covered(q.y - centre / cell_size.y + 0.5, w.y / cell_size.y, open.y / cell_size.y);
  let near = 1.0 - smoothstep(0.12, 0.35, max(w.x / cell_size.x, w.y / cell_size.y));
  var glazed = across * mix(far_rise, rise, near) * windowed;
  let half = open.x * 0.5;
  // Shutters: beside every window of a plain house; many are closed over it.
  let shutters = plain && !on_ground;
  let closed = shutters && own > 0.52;
  let ajar = shutters && own < 0.1;
  let wood = ROME_WOOD[u32(taste * 5.99)] * (0.85 + 0.3 * city_hash(u32(cell.x + 64), u32(cell.y + 8), seed));
  var wooden = 0.0;
  if windowed > 0.0 && !shop && near > 0.0 {
    let e = abs(from_middle) - half;
    let head = above - sill - open.y + arch_drop;
    // A frame of stone and a sill.
    let framed = select(0.17, 0.24, palazzo || great);
    let around = band(e, -9.0, framed, w.x) * band(head, -9.0, framed, w.y) * band(above, sill - 0.04, 99.0, w.y);
    wall = mix(wall, stone * (1.02 - 0.25 * band(max(e, head), framed * 0.45, framed * 0.62, soft)), around * near);
    let ledge = band(above, sill - 0.17, sill, w.y) * band(abs(from_middle), -9.0, half + 0.3, w.x) * select(1.0, 0.0, on_ground && !great);
    wall = mix(wall, stone * 1.15, ledge * near);
    wall *= 1.0 - 0.45 * near * band(above, sill - 0.45, sill - 0.17, max(w.y, 0.04)) * band(abs(from_middle), -9.0, half + 0.22, w.x);
    let side = half + 0.45;
    let x = abs(from_middle) / side;
    let top = above - sill - open.y;
    if !on_ground && (palazzo || palace) && cell.y == 1 {
      // Little gables, triangles and bows in turn.
      let round = (cell.x & 1) == 0;
      let curve = select(0.55 * (1.0 - x), 0.5 * sqrt(max(1.0 - x * x, 0.0)), round);
      let inside = band(x, -1.0, 1.0, w.x / side);
      let field = band(top, 0.38, 0.38 + curve, w.y) * inside;
      let rim = band(top, 0.38 + curve - 0.05, 0.38 + curve + 0.12, w.y) * inside;
      let bed = band(top, 0.30, 0.44, w.y) * inside;
      wall = mix(wall, stone * 0.7, field * near);
      wall = mix(wall, stone * 1.25, max(rim, bed) * near);
      wall *= 1.0 - 0.5 * near * band(top, 0.18, 0.30, max(w.y, 0.04)) * inside;
    } else if (palazzo || palace) && !on_ground {
      let lintel = band(top, 0.36, 0.52, w.y) * band(x, -1.0, 0.95, w.x / side);
      wall = mix(wall, stone * 1.18, lintel * near);
      wall *= 1.0 - 0.45 * near * band(top, 0.25, 0.36, max(w.y, 0.04)) * band(x, -1.0, 0.95, w.x / side);
    }
    if shutters {
      // Folded back against the wall, louvres in a frame.
      let out = abs(from_middle) - half - 0.17;
      let wide = half * select(0.92, 0.55, closed);
      let leaf = band(out, 0.0, wide, w.x) * band(above, sill, sill + open.y, w.y) * select(1.0, 0.0, closed);
      let slats = 0.6 + 0.55 * covered(above / 0.11, w.y / 0.11, 0.6);
      let rails = max(band(out, 0.06, wide - 0.06, w.x), 0.0) * (1.0 - lines(above - centre, open.y * 0.5, 0.08, w.y));
      wall = mix(wall, wood * mix(1.25, slats, rails), leaf * near);
      wall *= 1.0 - 0.4 * near * band(out, wide, wide + 0.1, max(w.x, 0.04)) * band(above, sill - 0.1, sill + open.y - 0.1, w.y) * select(1.0, 0.0, closed);
    }
  }
  // From far away shutters are still two dark strokes beside each window.
  if shutters && windowed > 0.0 && !closed {
    let far_leaf = covered(q.x - (half * 1.45 + 0.17) / cell_size.x, w.x / cell_size.x, half * 0.9 / cell_size.x)
      + covered(q.x + (half * 1.45 + 0.17) / cell_size.x, w.x / cell_size.x, half * 0.9 / cell_size.x);
    wall = mix(wall, wood, saturate(far_leaf) * far_rise * (1.0 - near));
  }
  var out = Front(wall, 0.9, n, vec3f(0.035));
  own_sun = shade;

  let like = select(HOUSE, CIVIC, great);
  let lamp = lamp_in(like, seed, key, cell);
  let per_pixel = w / cell_size;
  // Few windows are lit, and warm.
  let awake = step(0.45, city_hash(u32(cell.x + 4096), u32(cell.y + 64) + key * 7u, seed + 9u));
  var glow = mix(lamps_far(like, seed, key, q, per_pixel) * 0.45, lamp.colour * lamp.on * awake, 1.0 - smoothstep(0.5, 1.1, max(per_pixel.x, per_pixel.y)));
  glow *= vec3f(1.0, 0.82, 0.6);
  if shop {
    glow = mix(vec3f(1.0, 0.52, 0.20), vec3f(1.0, 0.76, 0.46), own) * (0.45 + 0.55 * trade);
  } else if (church || palace) && !on_ground {
    glow *= 0.5;
  }
  var lit_on = select(lamp.on * awake, 1.0, shop);
  var inside = vec3f(0.022, 0.022, 0.024);
  let daylight = day.sky * 0.055 * vec3f(0.95, 1.0, 1.06) + day.sun_color * (0.018 * day.sun_on * max(sun.z, 0.15));
  var light = glow * night * 0.85 * LAMP_LIGHT;
  // Closed shutters take the window.
  if closed && glazed > 0.0 {
    let slats = 0.55 + 0.6 * covered(above / 0.11, w.y / 0.11, 0.6);
    var shut = wood * mix(1.0, slats, near);
    shut *= 1.0 - 0.6 * near * saturate((0.035 - abs(from_middle)) / soft + 0.5);
    let glint = covered(above / 0.11 + 0.5, w.y / 0.11, 0.16);
    out.base = mix(out.base, shut, glazed);
    out.rough = mix(out.rough, 0.7, glazed);
    // Light from the room through the louvres.
    material.emissive = light * (0.3 * glint * near + 0.04) * glazed;
    wooden = glazed;
    glazed = 0.0;
  }
  if down && glazed > 0.0 {
    let ribs = mix(0.85, 0.6 + 0.5 * covered(above / 0.12, w.y / 0.12, 0.65), near);
    let tone = select(vec3f(0.11, 0.115, 0.12), vec3f(0.045, 0.075, 0.06), trade > 0.6);
    out.base = mix(out.base, tone * ribs * (0.8 + 0.3 * noise(vec2f(u * 2.3, y * 3.1))), glazed);
    out.rough = mix(out.rough, 0.55, glazed);
    wooden = glazed;
    glazed = 0.0;
  }
  if near > 0.0 && glazed > 0.0 {
    let size = open * 0.5;
    let on_wall = vec2f(from_middle, above - centre);
    let behind = on_wall + ray.xy / ray.z * reveal;
    var past = abs(behind) - size;
    if arched {
      let up_there = behind.y - (size.y - size.x);
      if up_there > 0.0 {
        let r = length2(vec2f(behind.x, up_there)) - size.x;
        past = vec2f(r, r - 0.01);
      }
    }
    if max(past.x, past.y) > 0.0 {
      let sideways = past.x > past.y;
      let hit = select(mix(t * -sign(behind.x), n, 0.2), mix(up * -sign(behind.y), n, 0.2), !sideways);
      out.base = mix(out.base, stone * 0.66, near * glazed);
      out.normal = normalize(mix(n, hit, near * glazed));
      own_sun = mix(shade, 0.35 * shade, near * glazed);
      glazed *= 1.0 - near;
    } else {
      let rim = min(-past.x, -past.y);
      var frame = select(vec3f(0.20, 0.13, 0.07), vec3f(0.55, 0.52, 0.45), taste > 0.6);
      var bar = saturate((0.07 - rim) / soft + 0.5);
      if door {
        // A great door of old wood with nails under its arch.
        let rel = (behind + size) / open;
        let panel = min(covered(rel.x * 4.0, soft / open.x * 4.0, 0.84), covered(rel.y * 5.0, soft / open.y * 5.0, 0.86));
        frame = vec3f(0.075, 0.040, 0.020) * mix(0.55, 1.15, panel);
        let fan = step(size.y - size.x, behind.y);
        // Over it an iron fan with light behind.
        let spokes = max(covered(atan2(behind.y - (size.y - size.x), behind.x) * 3.2, soft / size.x * 4.0, 0.16),
          band(length2(vec2f(behind.x, behind.y - (size.y - size.x))), size.x * 0.45, size.x * 0.5, soft));
        bar = max(bar, mix(1.0, spokes, fan));
        frame = mix(frame, vec3f(0.015), fan);
        light = mix(light, vec3f(1.0, 0.62, 0.3) * 0.7 * night * LAMP_LIGHT, fan);
        lit_on = 1.0;
      } else if shop {
        frame = PAINTS[(seed >> 2u) % 6u] * 0.55;
        bar = max(bar, saturate((0.03 - abs(behind.x)) / soft + 0.5) * step(0.4, own));
        bar = max(bar, band(behind.y, size.y - size.x - 0.1, size.y - size.x, soft));
      } else if on_ground {
        // Iron grilles before every low window.
        frame = vec3f(0.012);
        bar = max(bar, max(covered(behind.x / 0.19, w.x / 0.19, 0.16), covered(behind.y / 0.34, w.y / 0.34, 0.09)));
      } else {
        bar = max(bar, saturate((0.05 - abs(behind.x)) / soft + 0.5));
        bar = max(bar, lines(behind.y + size.y - 0.2, open.y / 3.0, 0.04, soft) * 0.95);
      }
      if PAINT && !door {
        let curtain = size.x - abs(behind.x) < 0.3 * open.x && own > 0.3 && !shop && !on_ground;
        if curtain || ajar {
          let cloth = vec3f(0.55, 0.45, 0.32) * (0.8 + 0.2 * sin(behind.x * 52.0));
          inside = cloth * (daylight * 1.8 + lamp.colour * lamp.on * awake * night * 0.45 * LAMP_LIGHT);
        } else {
          let here = RoomLamp(select(lamp.colour * 0.75, glow, shop), lit_on * max(night, select(0.0, 0.3, shop)));
          inside = room(like, seed, key, cell, vec2f(behind.x, behind.y + size.y + sill), ray, vec2f(max(cell_size.x, 2.6), cell_size.y), here, daylight * 1.7);
        }
        light = mix(light, inside, near);
        inside = mix(vec3f(0.022), vec3f(0.0), near);
      }
      if door && !(behind.y > size.y - size.x) {
        light = vec3f(0.0);
        inside = frame;
      }
      out.base = mix(out.base, frame, bar * near * glazed);
      glazed *= 1.0 - bar * near;
    }
  }
  let lean = vec2f(own, city_hash(u32(cell.x + 4096), u32(cell.y + 64), key + 77u)) - 0.5;
  let settled = 1.0 - smoothstep(0.3, 0.9, max(w.x / cell_size.x, w.y / cell_size.y));
  out.base = mix(out.base, inside, glazed);
  // Behind iron there is no light.
  material.emissive += light * 0.93 * glazed * (1.0 - wooden);
  out.normal = normalize(mix(out.normal, normalize(n + (t * lean.x + up * lean.y) * 0.03 * settled), glazed));
  out.rough = mix(out.rough, mix(0.16, 0.09, settled), glazed);
  out.f0 = mix(out.f0, vec3f(0.045), glazed);

  if shop && !bald {
    // A board of stone, wood or brass in letters nobody can read, narrow as old shops have them.
    let mine = trade;
    let restaurant = mine > 0.55 && !down;
    let colour = select(PAINTS[u32(mine * 11.9)] * 0.6, stone * 0.85, mine < 0.25);
    let board = band(y, low - 0.92, low - 0.38, w.y) * band(abs(from_middle), -9.0, half + 0.12, w.x);
    let letter = covered(u / 0.21, w.x / 0.21, 0.55) * band(y, low - 0.78, low - 0.52, w.y) * band(abs(from_middle), -1.0, half * (0.45 + 0.4 * mine), w.x)
      * step(0.2, city_hash(u32(i32(floor(u / 0.21)) + 64), seed, 3u));
    let face = mix(colour, select(vec3f(0.78, 0.62, 0.30), vec3f(0.05), mine < 0.25), letter * 0.9);
    out.base = mix(out.base, face, board);
    out.rough = mix(out.rough, 0.45, board);
    out.normal = normalize(mix(out.normal, n, board));
    material.emissive = mix(material.emissive, (face * 0.4 + vec3f(1.0, 0.70, 0.34) * 1.1 * letter * step(0.25, mine)) * select(1.0, 0.12, down) * night * LAMP_LIGHT, board);
    if restaurant {
      let cloth = band(y, low - 1.7, low - 0.98, w.y) * band(abs(from_middle), -9.0, half + 0.25, w.x);
      let dye = select(select(vec3f(0.33, 0.025, 0.018), vec3f(0.02, 0.085, 0.045), taste > 0.45), vec3f(0.50, 0.40, 0.22), taste > 0.78);
      let fringe = band(y, low - 1.7, low - 1.5, w.y) * (1.0 - covered(u / 0.3, w.x / 0.3, 0.82));
      let there = cloth * (1.0 - fringe);
      out.base = mix(out.base, dye, there);
      out.normal = normalize(mix(out.normal, normalize(n + up * 0.8), there));
      out.rough = mix(out.rough, 0.92, there);
      material.emissive = mix(material.emissive, dye * vec3f(1.0, 0.70, 0.45) * 0.9 * night * LAMP_LIGHT, there);
      own_sun *= 1.0 - 0.9 * band(y, low - 1.7 - 1.1 * max(slant.y, 0.0), low - 1.7, max(w.y, 0.05));
    }
  }
  if (door || shop) && !bald {
    // The arch of stone around the portal.
    let r = max(above - sill - open.y + half, 0.0);
    let round = length2(vec2f(from_middle, r));
    let ring = band(round, half, half + select(0.26, 0.4, door), max(soft, 0.02)) * band(y, 0.0, low - 0.3, w.y);
    let joints = 1.0 - 0.4 * covered(atan2(r, from_middle) * 4.5, soft / half * 5.0, 0.1) * step(0.001, r);
    out.base = mix(out.base, stone * joints, ring);
    material.emissive *= 1.0 - ring;
    out.rough = mix(out.rough, 0.85, ring);
    out.normal = normalize(mix(out.normal, n, ring));
  }
  if night > 0.0 {
    var bounced = lamps;
    if flooded {
      let pier = 0.55 + 0.45 * pow(abs(from_middle) / (bay * 0.5), 2.0);
      let from_ledge = max(y - low, 0.0);
      bounced += ROME_FLOOD * (0.8 * exp(-max(y, 0.0) / 4.5) + select(0.85 * exp(-from_ledge / 9.0) + 0.14, 0.0, on_ground))
        * pier * select(1.0, 0.7, church);
    }
    material.emissive += out.base * bounced * (night * LAMP_LIGHT) * (1.0 - glazed);
  }
  return out;
}
