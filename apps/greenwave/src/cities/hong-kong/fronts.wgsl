// Hong Kong's two kinds of front, for `setCityFronts`: with the helpers of city_town.wgsl and city_shade.wgsl.
const HK_OLD = 84u;   // tiled blocks over shops, sixty years old: air conditioners, pipes, cages before the windows
const HK_TOWER = 85u; // pencil towers of flats: bay windows by the hundred, deep slots between them

// Bay, storey, height of the ground floor and of the crown.
fn own_grid(kind: u32) -> vec4f {
  return select(vec4f(3.1, 2.95, 5.4, 0.9), vec4f(2.7, 2.95, 4.3, 0.9), kind == HK_OLD);
}
fn own_pane(kind: u32) -> vec4f {
  return vec4f(0.7, 0.6, 0.85, 0.2);
}
const HK_INKS = array<vec3f, 10>(
  vec3f(1.00, 0.05, 0.03), vec3f(1.00, 0.90, 0.74), vec3f(0.02, 0.58, 0.18), vec3f(1.00, 0.58, 0.02), vec3f(1.00, 0.08, 0.36),
  vec3f(0.05, 0.22, 1.00), vec3f(1.00, 0.05, 0.03), vec3f(0.86, 0.95, 1.00), vec3f(0.02, 0.60, 0.80), vec3f(1.00, 0.80, 0.05),
);
// Tubes of cold white, bulbs, a little green, a screen here and there.
fn hk_lamp(cell: vec2i, key: u32, seed: u32) -> vec4f {
  let x = u32(cell.x + 4096) + key * 131u;
  let y = u32(cell.y + 64);
  let on = step(0.47, city_hash(x, y, seed));
  let own = city_hash(x, y, seed + 3u);
  let strong = 0.45 + 0.65 * city_hash(x, y, seed + 9u);
  var c = vec3f(1.0, 0.64, 0.32);
  if own > 0.42 { c = vec3f(0.90, 0.96, 0.92); }
  if own > 0.78 { c = vec3f(1.0, 0.82, 0.58); }
  if own > 0.94 { c = vec3f(0.45, 0.62, 1.0) * 0.6; }
  return vec4f(c * strong, on);
}
// Mosaic tiles of 45 mm in fields, as nearly every wall there wears.
fn hk_tiles(p: vec2f, w: vec2f, seed: u32) -> f32 {
  let fine = 1.0 - smoothstep(0.25, 0.7, max(w.x, w.y) / 0.05);
  let field = 1.0 + 0.09 * sheets(p, vec2f(1.35, 1.0), seed, w);
  if fine <= 0.0 {
    return field;
  }
  let q = p / 0.05;
  let own = city_hash(u32(vec2i(floor(q)).x + 65536), u32(vec2i(floor(q)).y + 4096), seed);
  let joint = min(covered(q.x, w.x / 0.05, 0.88), covered(q.y, w.y / 0.05, 0.88));
  return field * mix(1.0, mix(0.7, 0.92 + 0.16 * own, joint), fine);
}
// Dense strokes in square cells: writing nobody can read. `p` from the lower left corner of a field `size` large.
fn hk_script(p: vec2f, size: vec2f, cell: f32, seed: u32, w: vec2f) -> f32 {
  let inside = band(p.x, 0.0, size.x, w.x) * band(p.y, 0.0, size.y, w.y);
  let q = p / cell;
  let at = vec2i(floor(q));
  let f = fract(q) * 5.0;
  let soft = max(w.x, w.y) / cell * 5.0;
  let bits = u32(city_hash(u32(at.x + 512), u32(at.y + 512), seed) * 16777215.0);
  var ink = 0.0;
  for (var i = 0u; i < 4u; i++) {
    let there = f32(((bits >> (i * 2u)) & 3u) != 0u);
    let y = 0.85 + f32(i) * 1.1;
    ink = max(ink, there * band(f.y, y - 0.17, y + 0.17, soft) * band(f.x, 0.6 + 0.5 * f32((bits >> (i + 18u)) & 1u), 4.4, soft));
    let up = f32((bits >> (i + 10u)) & 1u);
    ink = max(ink, up * band(f.x, y - 0.17, y + 0.17, soft) * band(f.y, 0.5, 4.5, soft));
  }
  return inside * mix(ink, 0.45 * band(f.x, 0.6, 4.4, soft), smoothstep(0.8, 2.4, soft));
}

fn own_front(in: Varying, kind: u32, seed: u32, w: vec2f) -> Front {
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
  let key = in.key & 0x7ffu;
  let street = (in.look & SHOPS) != 0u;
  let night = g.lamps * LAMP_LIGHT;
  let d = normalize(in.world - g.camera);
  let ray = vec3f(dot(d, t), d.y, max(-dot(d, n), 0.03));
  let taste = city_hash(seed, 22u, 7u);
  let pick = city_hash(seed, 21u, 7u);
  let old = kind == HK_OLD;
  // Above a lower neighbour's roof most walls have windows all the same; where it is as high nobody sees them.
  let bald = length < 2.0 || (in.pane.x == 0.0 && city_hash(seed, key, 28u) < 0.12);
  let paint = in.wall.rgb;
  let broad = noise(vec2f(u * 0.31 + f32(seed & 63u), y * 0.19));
  let runs = noise(vec2f(u * 3.7 + f32(key & 127u) * 3.1, y * 0.13));

  var out = Front(paint, 0.45, n, vec3f(0.04));
  own_sun = 1.0;
  var glow = vec3f(0.0);
  let dirt = select(0.18, 0.42, old) * (0.5 + taste);
  out.base = paint * hk_tiles(vec2f(u, y), w, seed) * (0.86 + 0.2 * broad) * (1.0 - dirt * smoothstep(0.5, 0.85, runs));

  let on_ground = y < base_top && base_top > 0.0;
  let level = i32(floor((y - base_top) / storey));
  let above = y - base_top - f32(level) * storey;
  // A street full of neon colours the lowest floors: red here, green or violet a few steps on.
  let hue = noise(vec2f(in.world.x, in.world.z) * 0.045);
  let mood = mix(mix(vec3f(1.0, 0.42, 0.30), vec3f(1.0, 0.76, 0.46), smoothstep(0.25, 0.5, hue)), vec3f(0.62, 0.85, 1.0), smoothstep(0.55, 0.8, hue));
  let bounce = mood * select(0.05, 0.2, street) * exp(-max(y, 0.0) / 13.0) + vec3f(0.55, 0.62, 0.8) * 0.012;

  if bald || y < 0.0 {
    let pipe = band(abs(u - length * (0.2 + 0.6 * pick)), -1.0, 0.07, w.x);
    out.base = mix(out.base, paint * 0.45, pipe);
    material.emissive = out.base * bounce * night;
    return out;
  }

  if on_ground {
    let count = max(1.0, floor(length / 3.7 + 0.5));
    let wide = length / count;
    let q = u / wide;
    let shop = u32(floor(q));
    let own = city_hash(shop + key * 131u, seed, 31u);
    let side = (fract(q) - 0.5) * wide;
    if street {
      let pane = covered(q, w.x / wide, 0.93) * band(y, 0.1, base_top - 1.35, w.y);
      let shut = step(0.88, own);
      let white = mix(vec3f(1.0, 0.76, 0.48), vec3f(0.92, 1.0, 0.98), step(0.4, city_hash(shop, seed, 32u)));
      let lamp = RoomLamp(white, max(night, 0.3) * (1.0 - shut));
      let inside = room(HOUSE, seed, key, vec2i(i32(shop), 0), vec2f(side, y) + ray.xy / ray.z * 0.1, ray, vec2f(wide, base_top), lamp, vec3f(0.02));
      let shutter = vec3f(0.30, 0.31, 0.31) * (0.7 + 0.3 * covered(y / 0.09, w.y / 0.09, 0.6) / 0.6);
      out.base = mix(out.base, mix(vec3f(0.02), shutter, shut), pane);
      out.rough = mix(out.rough, mix(0.1, 0.6, shut), pane);
      // Shelves to the ceiling along the walls, or a counter before a bright room: narrow things in every colour, boards between them.
      let board_at = floor(y / 0.38);
      let thing = city_hash(u32(i32(floor(side / 0.13)) + 512) + shop * 57u, u32(i32(board_at) + 8), seed + 2u);
      let tall = 0.5 + 0.4 * city_hash(u32(i32(floor(side / 0.13)) + 90), u32(i32(board_at) + 8), seed + 6u);
      let coarse = smoothstep(0.3, 0.9, max(w.x / 0.13, w.y / 0.38));
      let kind_of = HK_INKS[u32(city_hash(shop, u32(i32(board_at) + 8), seed + 7u) * 9.99)];
      let packed = mix(mix(kind_of, HK_INKS[u32(thing * 9.99)], 0.45), vec3f(0.8, 0.72, 0.6), 0.35) * (0.10 + 0.5 * thing);
      let shelf = mix(packed * mix(0.16, 1.0, band(fract(y / 0.38), 0.08, 0.08 + tall, w.y / 0.38)), mix(kind_of, vec3f(0.8, 0.72, 0.6), 0.6) * 0.24, coarse);
      let style = city_hash(shop, seed, 35u);
      let door = band(abs(side - wide * (style - 0.5) * 0.5), -1.0, 0.75, w.x);
      let full = step(0.34, style) * band(y, 0.3, mix(1.7, 2.9, step(0.66, style)), w.y) * (1.0 - door);
      let falls = 0.45 + 0.55 * smoothstep(0.0, base_top - 1.4, y);
      let tone = mix(0.55, 1.05, city_hash(shop, seed, 37u));
      let frame = max(lines(side + wide * 0.5, wide * 0.5, 0.06, w.x), band(abs(y - 2.65), -1.0, 0.04, w.y));
      glow += mix(inside * falls * tone, shelf * white * 1.5 * tone * night, full) * pane * (1.0 - shut) * (1.0 - 0.85 * frame);
      // Tubes along the ceiling.
      glow += white * 2.6 * night * pane * (1.0 - shut) * band(abs(y - base_top + 1.55), -1.0, 0.045, w.y) * band(abs(side), -1.0, wide * 0.36, w.x);
      // The board over it, as high as a man.
      let low = base_top - 1.3;
      let board = band(y, low, base_top - 0.06, w.y) * covered(q, w.x / wide, 0.985);
      let ink = HK_INKS[u32(city_hash(shop, seed, 36u) * 9.99)];
      let cell = 0.86;
      let letters = floor(wide * 0.86 / cell);
      let text = hk_script(vec2f(side + letters * cell * 0.5, y - low - 0.18), vec2f(letters * cell, cell), cell, seed + shop * 7u, w);
      let pale = step(0.6, city_hash(shop, seed, 33u));
      let face = mix(mix(ink * 0.8, vec3f(1.0, 0.94, 0.80), text), mix(vec3f(0.98, 0.96, 0.9), ink * 0.6, text), pale);
      out.base = mix(out.base, face * 0.5, board);
      out.rough = mix(out.rough, 0.35, board);
      glow = mix(glow, face * 1.0 * step(0.12, own) * night, board);
    } else {
      let door = band(abs(u - length * (0.25 + 0.5 * pick)), -1.0, 1.1, w.x) * band(y, 0.05, 2.6, w.y);
      out.base = mix(out.base * 0.8, vec3f(0.03), door);
      glow += vec3f(0.9, 1.0, 0.9) * 0.7 * door * night;
    }
    out.f0 = vec3f(0.045);
    material.emissive = glow + out.base * bounce * night;
    return out;
  }
  if y > crown_from {
    out.base *= 1.0 - 0.5 * band(y, crown_from, crown_from + 0.1, w.y);
    material.emissive = out.base * bounce * night;
    return out;
  }

  // The first floors over the street belong to whoever pays: restaurants, dentists, tailors, lit from edge to edge.
  let trade = street && level < select(2, 3, city_hash(seed, 41u, 3u) > 0.5) && city_hash(seed, u32(level + 64), 42u) > select(0.42, 0.12, old);
  if trade {
    let ink = HK_INKS[u32(city_hash(seed, u32(level + 64), 16u) * 9.99)];
    let whole = city_hash(seed, u32(level + 64), 43u) > 0.6;
    if whole {
      // One lit board over the whole floor.
      let p = vec2f(u - 0.3, above - 0.25);
      let field = band(p.x, 0.0, length - 0.6, w.x) * band(p.y, 0.0, storey - 0.5, w.y);
      let cell = (storey - 0.5) * 0.62;
      let letters = max(1.0, floor((length - 1.4) / cell * 0.8));
      let left = (length - 0.6 - letters * cell) * 0.5;
      let text = hk_script(p - vec2f(left, 0.75), vec2f(letters * cell, cell), cell, seed + u32(level + 9), w);
      let small = hk_script(p - vec2f(left, 0.2), vec2f(letters * cell, 0.34), 0.34, seed + u32(level + 77), w);
      let pale = step(0.5, city_hash(seed, u32(level + 64), 19u));
      let face = mix(mix(ink * 0.75, vec3f(1.0, 0.94, 0.78), max(text, small)), mix(vec3f(0.98, 0.97, 0.92), ink * 0.6, max(text, small)), pale);
      let edge = field - band(p.x, 0.12, length - 0.72, w.x) * band(p.y, 0.12, storey - 0.62, w.y);
      out.base = mix(out.base, face * 0.5, field);
      glow = mix(glow, mix(face * 0.8, vec3f(1.0, 0.85, 0.5) * 1.9, edge) * night, field);
    } else {
      let x = fract(u / bay);
      let cell = vec2i(i32(floor(u / bay)), level);
      let glazed = covered(x - 0.0, w.x / bay, 0.95) * band(above, 0.55, storey - 0.35, w.y);
      let warm = mix(vec3f(1.0, 0.72, 0.42), vec3f(0.92, 1.0, 0.98), step(0.5, city_hash(seed, u32(level + 64), 6u)));
      let lamp = RoomLamp(warm * 0.9, night);
      let behind = room(TOWER, seed, key, cell, vec2f((x - 0.5) * bay, above) + ray.xy / ray.z * 0.15, ray, vec2f(3.2, storey), lamp, vec3f(0.02));
      let poster = step(0.55, city_hash(u32(cell.x + 64), u32(level + 9), seed));
      let words = hk_script(vec2f(x * bay - 0.3, above - 0.7), vec2f(bay - 0.6, storey - 1.25), 0.52, seed + u32(cell.x + 9) * 5u, w);
      let field = HK_INKS[u32(city_hash(u32(cell.x + 64), u32(level + 9), seed + 1u) * 9.99)];
      out.base = mix(out.base, vec3f(0.02), glazed);
      out.rough = mix(out.rough, 0.1, glazed);
      glow += mix(behind * 0.85, mix(field * 0.7, vec3f(1.0, 0.97, 0.88), words) * 0.6 * night, poster) * glazed;
    }
    material.emissive = glow + out.base * bounce * night;
    return out;
  }

  // Bays in threes and a slot between them: pipes, the bathroom's little window.
  let group = select(4.0, 3.0, old && taste < 0.6);
  let index = floor(u / bay);
  let bays = floor(length / bay + 0.5);
  let slot = bays > group && index - group * floor(index / group) == group - 1.0;
  let cell = vec2i(i32(index), level);
  let lit = hk_lamp(cell, key, seed);
  let x = (fract(u / bay) - 0.5) * bay;
  let soft = max(w.x, w.y) * 1.2;
  let far = smoothstep(0.35, 0.9, max(w.x / bay, w.y / storey));
  let own = city_hash(u32(index + 512.0) + key * 131u, u32(level + 64), seed + 1u);
  var pane = 0.0;
  if slot {
    out.base *= 0.42;
    own_sun = 0.4;
    let small = band(abs(x + bay * 0.18), -1.0, 0.28, soft) * band(above, 1.25, 1.95, soft);
    let pipes = max(band(abs(x - bay * 0.22), -1.0, 0.075, w.x), band(abs(x - bay * 0.34), -1.0, 0.05, w.x));
    let bend = band(abs(above - 0.7 - 0.3 * abs(x)), -1.0, 0.05, soft) * step(x, bay * 0.22);
    out.base = mix(out.base, vec3f(0.24, 0.23, 0.21), max(pipes, bend * 0.8));
    out.base = mix(out.base, vec3f(0.03), small);
    glow += vec3f(0.72, 1.0, 0.86) * 0.42 * small * lit.w * night;
    // Light from the kitchens falls into it.
    glow += out.base * lit.rgb * lit.w * 0.10 * night;
    glow = mix(glow, lit.rgb * lit.w * 0.03 * night, far);
  } else {
    let half = select(bay * 0.40, bay * 0.35, old);
    let sill = select(0.62, 0.92, old);
    let top = select(2.42, 2.35, old);
    pane = band(abs(x), -1.0, half, w.x) * band(above, sill, top, w.y);
    // A bay window stands out: a light slab over and below, its shadow beneath.
    if !old {
      let slab = band(abs(x), -1.0, half + 0.12, w.x) * (band(above, sill - 0.14, sill, w.y) + band(above, top, top + 0.14, w.y));
      out.base = mix(out.base, paint * 1.2 + 0.03, slab * 0.8);
      out.base *= 1.0 - 0.45 * band(abs(x), -1.0, half + 0.1, w.x) * band(above, sill - 0.55, sill - 0.14, w.y);
      out.base *= 1.0 - 0.25 * band(abs(abs(x) - half - 0.17), -1.0, 0.05, w.x);
    }
    // Two or three leaves of aluminium, a light above.
    let leaf = select(half, half * 0.6667, own > 0.5);
    let frame = max(lines(x + half, leaf, 0.05, w.x), max(lines(above - sill, top - sill, 0.07, w.y), band(abs(above - top + 0.5), -1.0, 0.025, w.y)));
    let near = 1.0 - smoothstep(0.25, 0.8, w.x / half);
    var inside = vec3f(0.0);
    if lit.w > 0.0 && near > 0.0 {
      let lamp = RoomLamp(lit.rgb, night);
      inside = room(HOUSE, seed, key, cell, vec2f(x, above) + ray.xy / ray.z * 0.15, ray, vec2f(bay, storey), lamp, vec3f(0.01)) * 1.15;
    }
    // Curtains, blinds, paper on the glass.
    let cloth = city_hash(u32(index + 512.0), u32(level + 64), seed + 4u);
    let drawn = step(0.4, cloth) * step(select(half * 2.0 * (cloth - 0.4), 9.0, cloth > 0.75), x + half + 0.001) * 0.9;
    let tint = mix(vec3f(1.0), mix(vec3f(1.0, 0.72, 0.55), vec3f(0.7, 0.9, 1.0), step(0.8, own)), 0.55);
    let cover = lit.rgb * tint * (0.42 + 0.1 * sin(x * 41.0) * near);
    inside = mix(inside, cover * night * lit.w, drawn);
    inside = mix(lit.rgb * 0.42 * night * lit.w, inside, near);
    out.base = mix(out.base, mix(vec3f(0.02, 0.025, 0.025), vec3f(0.33, 0.34, 0.34), frame * near), pane);
    out.rough = mix(out.rough, 0.1, pane);
    glow += inside * pane * (1.0 - frame * near);
    // Cages before one in four of the old ones: bars, and what is kept in them.
    if old && own > 0.72 {
      let cage = band(abs(x), -1.0, half + 0.1, w.x) * band(above, sill - 0.32, top + 0.05, w.y);
      let bars = max(lines(x + half, 0.13, 0.022, w.x), lines(above - sill + 0.32, 0.5, 0.03, w.y)) * near;
      out.base = mix(out.base, vec3f(0.30, 0.29, 0.27), cage * bars);
      glow *= 1.0 - 0.8 * cage * bars;
      let kept = cage * band(above, sill - 0.3, sill + 0.05 + 0.25 * noise(vec2f(x * 5.0 + own * 40.0, own * 9.0)), w.y);
      out.base = mix(out.base, HK_INKS[u32(own * 97.0) % 10u] * 0.12 + 0.03, kept * near);
    }
    // The air conditioner: a white box below or beside, rust under it.
    let side = select(-1.0, 1.0, city_hash(u32(level + 9), u32(index + 9.0), seed) > 0.5);
    let has = step(select(0.45, 0.2, old), city_hash(u32(index + 512.0), u32(level + 64), seed + 8u));
    let ax = x - side * half * 0.45;
    let box = has * band(abs(ax), -1.0, 0.36, w.x) * band(above, sill - 0.62, sill - 0.16, w.y) * (1.0 - pane);
    let grille = 0.55 + 0.45 * covered(above / 0.055, w.y / 0.055, 0.5) / 0.5;
    out.base = mix(out.base, vec3f(0.46, 0.46, 0.43) * mix(1.0, grille, near), box);
    let drip = has * band(abs(ax), -1.0, 0.3, 0.1) * (1.0 - smoothstep(0.0, 1.5, abs(above - sill + 0.62) * 1.0)) * step(above, sill - 0.62);
    out.base *= 1.0 - 0.3 * drip;
    // Washing on poles over the street, high enough that it stays clean.
    if old && (!street || level > 3) {
      let hangs = step(0.83, city_hash(u32(index + 9.0), u32(level + 7), seed + 11u));
      let piece = floor((x + half) / 0.34);
      let what = city_hash(u32(piece + 16.0), u32(index + 9.0), u32(level + 7));
      let shirt = hangs * band(abs(x), -1.0, half, w.x) * band(above, 0.95 - 0.62 * what, 0.95, w.y) * covered((x + half) / 0.34, w.x / 0.34, 0.8) * step(0.2, what);
      out.base = mix(out.base, mix(vec3f(0.55), HK_INKS[u32(what * 9.99)] * 0.4, step(0.55, what)), shirt * near);
      glow *= 1.0 - shirt * near;
    }
  }
  // A slab's edge, or a strip of another tile along each floor.
  let stripe = band(above, -0.02, select(0.06, 0.16, pick > 0.55), w.y);
  out.base = mix(out.base, paint * select(0.55, 1.25, pick > 0.55), stripe * 0.6 * (1.0 - pane));
  out.f0 = mix(out.f0, vec3f(0.06), pane);
  if far > 0.0 && !slot {
    // Finer than a pixel: few bright points, evening out.
    let wide = max(w / vec2f(bay, storey), vec2f(1.0));
    let out_by = ceil(log2(wide));
    let block = vec2i(floor(vec2f(u / bay, (y - base_top) / storey) / exp2(out_by)));
    let l = hk_lamp(block * 3 + 7, key, seed + 5u);
    let steady = saturate((out_by.x + out_by.y) * 0.2);
    let mean = mix(l.rgb * l.w * 0.2, vec3f(0.9, 0.76, 0.55) * 0.075, steady);
    glow = mix(glow, mean * night, far);
  }
  material.emissive = glow + out.base * bounce * night;
  return out;
}
