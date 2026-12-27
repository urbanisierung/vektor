// House fronts of Paris, after the engine's city_town.wgsl. Which house gets which kind: packages/newyork/src/fronts/paris.ts.
// Even kinds have a last floor painted as a steep roof, odd ones stand under a roof of their own. `Building.material`: 3 bits of style,
// then 1 for floodlights.
const PARIS_STONE = 80u;  // with balconies along the second and the last floor
const PARIS_PLAIN = 82u;  // older, plastered, a railing before every window
const PARIS_WIDE = 84u;   // of the thirties: smooth, wide windows
const PARIS_PALACE = 86u;
const PARIS_HALL = 88u;   // glass between iron columns
const PARIS_BRICK = 1u;   // a style: bricks between bands of stone
const PARIS_FLOODED = 8u;
const PARIS_OUT = 0.72; // metres a balcony stands out
const PARIS_FLOOD = vec3f(1.0, 0.70, 0.40);

fn paris_crown(sort: u32) -> f32 {
  return select(0.85, 1.7, sort >= PARIS_PALACE);
}
fn own_grid(kind: u32) -> vec4f {
  let sort = kind & 0xfeu;
  let painted = select(0.0, 1.0, (kind & 1u) == 0u);
  switch sort {
    case 82u: { return vec4f(2.35, 2.95, 3.5, 0.85 + 2.9 * painted); }
    case 84u: { return vec4f(3.4, 2.95, 3.7, 0.85); }
    case 86u: { return vec4f(4.3, 5.2, 5.6, 1.7 + 4.2 * painted); }
    case 88u: { return vec4f(5.2, 7.5, 6.4, 1.7); }
    default: { return vec4f(2.65, 3.2, 3.9, 0.85 + 3.0 * painted); }
  }
}
fn own_pane(kind: u32) -> vec4f {
  switch kind & 0xfeu {
    case 82u: { return vec4f(0.43, 0.70, 0.16, 0.24); }
    case 84u: { return vec4f(0.72, 0.68, 0.16, 0.2); }
    case 86u: { return vec4f(0.41, 0.70, 0.55, 0.42); }
    case 88u: { return vec4f(0.88, 0.84, 0.55, 0.3); }
    default: { return vec4f(0.44, 0.77, 0.16, 0.24); }
  }
}

// Wrought iron: `p` along it and over its foot, a metre high.
fn paris_iron(p: vec2f, w: vec2f, rich: bool) -> f32 {
  let rails = max(band(p.y, 0.92, 0.99, w.y), band(p.y, 0.08, 0.12, w.y));
  let inside = band(p.y, 0.0, 0.99, w.y);
  if !rich {
    return max(rails, covered(p.x / 0.13, w.x / 0.13, 0.17) * inside);
  }
  let cell = 0.42;
  let q = vec2f((fract(p.x / cell) - 0.5) * cell, p.y - 0.5);
  let soft = max(w.x, w.y);
  let clear = 1.0 - smoothstep(0.03, 0.1, soft);
  let r = length(q * vec2f(1.0, 0.62));
  var lace = max(saturate((0.013 - abs(r - 0.15)) / soft + 0.5), saturate((0.012 - abs(length(q) - 0.07)) / soft + 0.5));
  let s = length(vec2f(abs(q.x) - 0.21, abs(q.y) - 0.25));
  lace = max(lace, saturate((0.012 - abs(s - 0.1)) / soft + 0.5));
  let bars = covered(p.x / 0.21, w.x / 0.21, 0.09);
  return max(rails, max(bars, mix(0.26, lace, clear)) * inside);
}

// Slates or zinc on the steep part of a roof, with windows in it. `y` from its foot.
fn paris_attic(u: f32, y: f32, high: f32, in: Varying, seed: u32, w: vec2f) -> vec4f {
  let bay = in.grid.x;
  let own = city_hash(seed, 51u, 7u);
  let tone = mix(vec3f(0.075, 0.085, 0.10), vec3f(0.19, 0.205, 0.215), step(0.5, own));
  var base = tone * (0.85 + 0.3 * noise(vec2f(u * 0.5 + f32(seed & 63u), y * 0.4)));
  if own < 0.5 {
    let row = floor(y / 0.18);
    base *= 1.0 + 0.4 * sheets(vec2f(u + 0.11 * (row - 2.0 * floor(row * 0.5)), y), vec2f(0.22, 0.18), seed, w);
    base *= 1.0 - 0.35 * lines(y, 0.18, 0.025, w.y);
  } else {
    base *= 1.0 - 0.3 * lines(u, 0.65, 0.05, w.x);
  }
  base = mix(base, vec3f(0.26, 0.27, 0.28), band(y, high - 0.22, high + 9.0, w.y));
  // Windows under small roofs: stone around them, a pane.
  var pane = 0.0;
  if in.pane.x > 0.0 {
    let every = select(1.0, 2.0, city_hash(seed, 52u, 7u) > 0.6);
    let x = (fract(u / (bay * every)) - 0.5) * bay * every;
    let top = min(high - 0.55, 2.05);
    let bow = top - 0.55 * x * x;
    let house = band(abs(x), -1.0, 0.72, w.x) * band(y, 0.1, bow + 0.24, w.y);
    base = mix(base, mix(vec3f(0.55, 0.53, 0.48), vec3f(0.22, 0.23, 0.24), step(0.7, own)), house);
    pane = band(abs(x), -1.0, 0.46, w.x) * band(y, 0.45, bow - 0.02, w.y);
    let bar = max(band(abs(x), -1.0, 0.035, w.x), lines(y - 0.45, 0.55, 0.04, w.y) * band(abs(x), -1.0, 0.46, w.x));
    base = mix(base, vec3f(0.55, 0.54, 0.50), bar * pane);
    pane *= 1.0 - bar;
  }
  return vec4f(base, pane);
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
  let palace = sort >= PARIS_PALACE;
  let hall = sort == PARIS_HALL;
  let wide_kind = sort == PARIS_WIDE;
  let whole = paris_crown(sort);
  let attic = select(0.0, in.grid.w - whole, in.grid.w > whole + 1.2);
  let height = in.object.z - attic; // of the stone
  let length = in.wall.w;
  let crown = min(in.grid.w, whole);
  let floors = floor((in.object.z - in.grid.w - low) / storey + 0.5);
  let crown_from = height - crown;
  let bald = in.pane.x == 0.0;
  let key = in.key & 0x7ffu;
  let bits = in.key >> 16u;
  let brick = (bits & 7u) == PARIS_BRICK;
  let plain = sort == PARIS_PLAIN;
  let rich = sort == PARIS_STONE;
  let flooded = (bits & PARIS_FLOODED) != 0u;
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
  let street = vec3f(1.0, 0.60, 0.29) * 0.17 * exp(-max(y, 0.0) / 9.0) * select(1.0, 0.35, bald);

  if y > height && attic > 0.5 {
    let a = paris_attic(u, y - height, attic, in, seed, w);
    let cell = vec2i(i32(floor(u / bay)), 40);
    let lamp = lamp_in(HOUSE, seed, key, cell);
    let tilted = normalize(n + up * 0.35);
    material.emissive = lamp.colour * lamp.on * 0.6 * a.w * night * LAMP_LIGHT + a.rgb * street * night * LAMP_LIGHT;
    return Front(mix(a.rgb, vec3f(0.03), a.w), mix(0.55, 0.1, a.w), normalize(mix(tilted, n, a.w)), vec3f(0.045));
  }

  let on_ground = y < low;
  let shops = (in.look & SHOPS) != 0u && low > 0.0 && !palace;
  let paint = in.wall.rgb;
  let trim = min(paint * 1.12 + 0.03, vec3f(0.78));

  // --- which window ---
  var cell_size = vec2f(bay, storey);
  var q = vec2f(u / bay, (y - low) / storey);
  var open = vec2f(in.pane.x * bay, in.pane.y * storey);
  var sill = select(0.16, 0.55, palace);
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
  // The second floor and the last one have a balcony from end to end.
  let noble = select(1.0, 2.0, floors > 3.5);

  // --- the wall ---
  let broad = noise(vec2f(u * 0.31 + f32(seed & 63u), y * 0.23));
  let grain = noise(vec2f(u, y) * 7.0) * (1.0 - smoothstep(0.03, 0.1, soft));
  var wall = paint * (0.90 + 0.12 * broad + 0.06 * grain);
  if brick && !on_ground && !palace {
    let quoin = min(u, length - u) < 0.6 || abs(from_middle) < open.x * 0.5 + 0.2;
    wall = select(vec3f(0.33, 0.135, 0.085) * bricks(vec2f(u, y), w, seed) * (0.85 + 0.25 * broad), wall, quoin);
  } else if rich || palace || on_ground {
    let row = floor(y / 0.46);
    let own_stone = city_hash(u32(i32(row) + 64), u32(i32(floor(u / 1.05 + 0.5 * row)) + 64), seed) * (1.0 - smoothstep(0.15, 0.5, w.y));
    let joint = max(lines(y, 0.46, 0.012, w.y), lines(u + 0.52 * row, 1.05, 0.01, w.x));
    wall *= (0.95 + 0.1 * own_stone) * (1.0 - 0.3 * joint);
  }
  var shade = 1.0;
  if on_ground && !shop && !bald {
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
      let wide = select(0.5, mix(0.42, 0.68, odd), pick > 0.5);
      wall = mix(wall, trim * (1.0 - 0.35 * lines(y, 0.46, 0.03, w.y)), band(edge, 0.05, wide, w.x));
      wall *= 1.0 - 0.3 * band(edge, wide, wide + 0.05, max(w.x, 0.03));
    }
    if wide_kind {
      wall = mix(wall, trim, band(above, -1.0, 0.3, w.y) * select(1.0, 0.0, on_ground) * 0.6);
    }
  }

  // --- windows ---
  let centre = sill + open.y * 0.5;
  // Arches: the opening's top falls towards its sides.
  let arched = palace && !hall && (on_ground || cell.y == 1);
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
      let key_stone = band(abs(from_middle), -9.0, 0.13 + 0.05 * head, w.x) * band(head, -0.02, 0.34, w.y);
      wall = mix(wall, trim * 1.06, key_stone * near);
      if f32(cell.y) == noble || palace {
        let side = half + 0.32;
        let bow = select(0.0, 0.26 * (1.0 - (from_middle / side) * (from_middle / side)), (cell.x & 1) == 0 || taste > 0.5);
        let ledge = band(head, 0.26, 0.36 + bow, w.y) * band(abs(from_middle), -9.0, side, w.x);
        wall = mix(wall, trim * 1.05, ledge * near);
        wall *= 1.0 - 0.45 * near * band(head, 0.2, 0.26, max(w.y, 0.03)) * band(abs(from_middle), -9.0, side, w.x);
        shade *= 1.0 - 0.8 * near * band(head, 0.26 - 0.22 * max(slant.y, 0.0), 0.26, max(w.y, 0.04)) * band(abs(from_middle), -9.0, side, w.x);
      }
    }
    // Shutters of iron, folded into thin leaves beside the pane.
    if !palace && !on_ground && pick > 0.4 && !wide_kind {
      let leaf = band(abs(from_middle), half + 0.02, half + select(0.2, 0.5, plain), w.x) * band(above, sill, sill + open.y, w.y);
      let slats = 0.72 + 0.28 * covered(above / 0.07, w.y / 0.07, 0.6) / 0.6;
      wall = mix(wall, mix(vec3f(0.55, 0.55, 0.52), vec3f(0.30, 0.33, 0.35), step(0.7, taste)) * slats, leaf * near);
    }
  }
  var out = Front(wall, 0.86, n, vec3f(0.04));
  own_sun = shade;

  let like = select(HOUSE, CIVIC, palace);
  let lamp = lamp_in(like, seed, key, cell);
  let per_pixel = w / cell_size;
  var glow = mix(lamps_far(like, seed, key, q, per_pixel), lamp.colour * lamp.on, 1.0 - smoothstep(0.5, 1.1, max(per_pixel.x, per_pixel.y)));
  if shop {
    glow = mix(vec3f(1.0, 0.70, 0.40), vec3f(1.0, 0.90, 0.74), own) * 1.3;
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
      var frame = mix(vec3f(0.62, 0.61, 0.57), vec3f(0.34, 0.33, 0.30), step(0.75, taste));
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
        // Two leaves, three panes one over the other, wood at the foot.
        bar = max(bar, saturate((0.045 - abs(behind.x)) / soft + 0.5));
        bar = max(bar, lines(behind.y + half.y - 0.2, open.y / select(3.6, 5.0, palace), 0.035, soft) * 0.95);
        if palace {
          bar = max(bar, lines(behind.x, open.x / 4.0, 0.035, soft));
        } else {
          bar = max(bar, band(behind.y, -half.y, -half.y + 0.38, soft));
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

  if shop && !bald {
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
    if taste > 0.45 {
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

  // --- iron before the windows and the balconies ---
  if !bald && !on_ground && !in_crown && windowed > 0.0 && !palace && !wide_kind {
    let rail = band(abs(from_middle), -1.0, open.x * 0.5 + 0.03, w.x) * paris_iron(vec2f(from_middle, above - sill), w, taste > 0.35);
    out.base = mix(out.base, vec3f(0.022, 0.021, 0.02), rail);
    material.emissive *= 1.0 - rail;
    out.f0 = mix(out.f0, vec3f(0.04), rail);
    out.rough = mix(out.rough, 0.55, rail);
    out.normal = normalize(mix(out.normal, n, rail));
  }
  if !bald && floors > 1.5 && low > 0.0 && !palace && length > 4.0 && (rich || wide_kind) {
    let hang = ray.xy / ray.z * PARIS_OUT;
    for (var k = 0; k < 2; k++) {
      let at = low + storey * select(floors - 1.0, noble - 1.0, k == 0);
      if k == 1 && (floors <= noble || taste < 0.12) {
        continue;
      }
      let front_y = y - hang.y - at;
      let front_x = u - hang.x;
      let ends = band(min(front_x, length - front_x), 0.22, 1e4, w.x);
      // Its slab from below, where the way to the wall leads through it.
      let slab_low = at - 0.2;
      let under = saturate((y - slab_low) / w.y + 0.5) * saturate((slab_low - (y - hang.y)) / w.y + 0.5) * ends;
      if under > 0.0 {
        let deep = saturate((y - slab_low) / max(hang.y, 1e-3)); // 0 at the wall, 1 at its edge
        let console = covered(u / (bay * 0.5) - deep * hang.x / (bay * 0.5), w.x / (bay * 0.5), 0.2);
        let base = trim * mix(0.62, 0.95, console) * (0.75 + 0.25 * deep);
        out.base = mix(out.base, base, under);
        out.normal = normalize(mix(out.normal, normalize(n - up * 1.5), under));
        out.rough = mix(out.rough, 0.88, under);
        out.f0 = mix(out.f0, vec3f(0.04), under);
        material.emissive *= 1.0 - under;
        own_sun *= 1.0 - 0.9 * under;
      }
      let slab = band(front_y, -0.2, 0.0, w.y) * ends;
      out.base = mix(out.base, trim * (1.0 - 0.3 * band(front_y, -0.13, -0.1, max(w.y, 0.02))), slab);
      out.normal = normalize(mix(out.normal, n, slab));
      out.rough = mix(out.rough, 0.88, slab);
      out.f0 = mix(out.f0, vec3f(0.04), slab);
      material.emissive *= 1.0 - slab;
      let iron = paris_iron(vec2f(front_x, front_y), w, pick > 0.25) * ends;
      out.base = mix(out.base, vec3f(0.02, 0.019, 0.018), iron);
      out.normal = normalize(mix(out.normal, n, iron));
      out.rough = mix(out.rough, 0.5, iron);
      out.f0 = mix(out.f0, vec3f(0.04), iron);
      material.emissive *= 1.0 - iron;
      let lit_y = y + slant.y * PARIS_OUT - at;
      own_sun *= 1.0 - 0.85 * band(lit_y, -0.2, 0.0, max(w.y, 0.05)) - 0.4 * band(lit_y, 0.0, 1.0, max(w.y, 0.05));
    }
  }
  if night > 0.0 {
    var bounced = street;
    if flooded {
      // Lamps at the foot, on the ledge over the ground floor and at every pier.
      let pier = 0.55 + 0.45 * pow(abs(from_middle) / (bay * 0.5), 2.0);
      let from_ledge = max(y - low, 0.0);
      bounced += PARIS_FLOOD * (0.95 * exp(-max(y, 0.0) / 4.0) * select(0.6, 1.0, on_ground) + select(1.05 * exp(-from_ledge / 9.0) + 0.16, 0.0, on_ground)) * pier;
    }
    material.emissive += out.base * bounced * (night * LAMP_LIGHT) * (1.0 - glazed);
  }
  return out;
}
