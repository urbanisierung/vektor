// Tokyo's two kinds of front, for `setCityFronts`: with the helpers of city_town.wgsl and city_shade.wgsl.
const TOKYO = 84u;       // narrow, a tenant to a floor: bars, clinics, offices
const TOKYO_FLATS = 85u; // a balcony along every floor

// Bay, storey, height of the ground floor and of the crown.
fn own_grid(kind: u32) -> vec4f {
  return select(vec4f(5.6, 2.95, 3.2, 0.5), vec4f(1.55, 3.45, 3.9, 0.9), kind == TOKYO);
}
fn own_pane(kind: u32) -> vec4f {
  return vec4f(0.9, 0.7, 0.7, 0.2);
}
// Signs: saturated, as plastic lit from behind.
const TOKYO_INKS = array<vec3f, 10>(
  vec3f(1.00, 0.06, 0.04), vec3f(1.00, 0.93, 0.82), vec3f(0.06, 0.24, 1.00), vec3f(1.00, 0.62, 0.03), vec3f(0.02, 0.62, 0.20),
  vec3f(1.00, 0.10, 0.42), vec3f(0.86, 0.94, 1.00), vec3f(0.02, 0.55, 0.85), vec3f(1.00, 0.28, 0.02), vec3f(0.42, 0.10, 0.95),
);
// Light of a tenant's floor: rgb with its strength; dark where nobody is.
fn tokyo_tenant(seed: u32, floor: i32, part: u32) -> vec3f {
  let own = city_hash(seed + part * 57u, u32(floor + 64), 5u);
  let shade = 0.7 + 0.5 * city_hash(seed + part * 91u, u32(floor + 64), 6u);
  if own < 0.34 {
    return vec3f(0.0);
  }
  if own < 0.66 {
    return vec3f(0.88, 0.96, 1.0) * 0.75 * shade;
  }
  if own < 0.95 {
    return vec3f(1.0, 0.66, 0.34) * 0.75 * shade;
  }
  if own < 0.98 {
    return vec3f(1.0, 0.30, 0.46) * 0.45 * shade;
  }
  return vec3f(0.36, 0.44, 1.0) * 0.45 * shade;
}
// Small tiles, as on most fronts there: 45 by 95 mm, each a little different, joints.
fn tokyo_tiles(p: vec2f, w: vec2f, seed: u32) -> f32 {
  let size = vec2f(0.10, 0.05) * select(1.0, 2.4, (seed & 3u) == 0u);
  let fine = 1.0 - smoothstep(0.25, 0.7, max(w.x / size.x, w.y / size.y));
  let panel = 1.0 + 0.10 * sheets(p, vec2f(0.9, 1.15), seed, w);
  if fine <= 0.0 {
    return panel;
  }
  let q = p / size;
  let own = city_hash(u32(vec2i(floor(q)).x + 65536), u32(vec2i(floor(q)).y + 4096), seed);
  let joint = min(covered(q.x, w.x / size.x, 0.92), covered(q.y, w.y / size.y, 0.86));
  return panel * mix(1.0, mix(0.72, 0.93 + 0.14 * own, joint), fine);
}
// Writing nobody can read: strokes in square cells, 1 where there is ink. `p` from the lower left corner of a field `size` large.
fn tokyo_script(p: vec2f, size: vec2f, cell: f32, seed: u32, w: vec2f) -> f32 {
  let inside = band(p.x, 0.0, size.x, w.x) * band(p.y, 0.0, size.y, w.y);
  let q = p / cell;
  let at = vec2i(floor(q));
  let f = fract(q) * 5.0;
  let soft = max(w.x, w.y) / cell * 5.0;
  let bits = u32(city_hash(u32(at.x + 512), u32(at.y + 512), seed) * 16777215.0);
  var ink = 0.0;
  // Two or three strokes across and as many down, and one that slants.
  for (var i = 0u; i < 3u; i++) {
    let there = f32((bits >> (i * 3u)) & 1u);
    let y = 1.0 + f32(i) * 1.35;
    ink = max(ink, there * band(f.y, y - 0.24, y + 0.24, soft) * band(f.x, 0.7, 4.3, soft));
    let up = f32((bits >> (i * 3u + 10u)) & 1u);
    ink = max(ink, up * band(f.x, y - 0.24, y + 0.24, soft) * band(f.y, 0.6, 4.4, soft));
  }
  let slant = f32((bits >> 20u) & 1u);
  ink = max(ink, slant * band(f.x - f.y, -0.3, 0.3, soft * 1.4) * band(f.y, 0.7, 4.3, soft));
  // Too fine to tell apart: its mean.
  return inside * mix(ink, 0.36 * band(f.x, 0.6, 4.4, soft), smoothstep(0.8, 2.4, soft));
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
  let bald = in.pane.x == 0.0 || length < 2.2;
  let street = (in.look & SHOPS) != 0u;
  let night = g.lamps * LAMP_LIGHT;
  let d = normalize(in.world - g.camera);
  let ray = vec3f(dot(d, t), d.y, max(-dot(d, n), 0.03));
  let taste = city_hash(seed, 22u, 7u);
  let pick = city_hash(seed, 21u, 7u);
  let paint = in.wall.rgb;
  let broad = noise(vec2f(u * 0.31 + f32(seed & 63u), y * 0.23));
  let runs = noise(vec2f(u * 4.3 + f32(key & 127u) * 3.1, y * 0.17));

  var out = Front(paint, 0.5, n, vec3f(0.04));
  own_sun = 1.0;
  var glow = vec3f(0.0);
  // Tiles on most, bare concrete on some, sheet metal on a few.
  if taste < 0.7 {
    out.base = paint * tokyo_tiles(vec2f(u, y), w, seed);
    out.rough = 0.36;
  } else if taste < 0.88 {
    out.base = paint * (1.0 - 0.35 * max(lines(u, 1.8, 0.02, w.x), lines(y, 0.9, 0.02, w.y))) * (0.86 + 0.2 * broad);
    out.rough = 0.8;
  } else {
    out.base = paint * (0.82 + 0.18 * covered(u / 0.2, w.x / 0.2, 0.6) / 0.6);
    out.rough = 0.45;
  }
  out.base *= (0.88 + 0.16 * broad) * (1.0 - 0.22 * smoothstep(0.55, 0.9, runs));

  let on_ground = y < base_top && base_top > 0.0;
  let crown = y > crown_from;
  let level = i32(floor((y - base_top) / storey));
  let above = y - base_top - f32(level) * storey;
  // Streets throw their light at everything: signs and lamps, less the higher.
  let bounce = mix(vec3f(1.0, 0.72, 0.48), vec3f(0.85, 0.80, 1.0), pick) * select(0.045, 0.13, street) * exp(-max(y, 0.0) / 14.0);

  if bald || y < 0.0 {
    // The blank wall to the neighbour's plot: a pipe or two, and narrow windows of the stairs.
    let pipe = band(abs(u - length * (0.2 + 0.6 * pick)), -1.0, 0.07, w.x);
    out.base = mix(out.base, paint * 0.6, pipe);
    material.emissive = out.base * bounce * night;
    return out;
  }

  if on_ground {
    let wide = select(5.0, 3.4, kind == TOKYO);
    let shops = select(kind == TOKYO, street, kind == TOKYO_FLATS && taste > 0.45);
    let count = max(1.0, floor(length / wide + 0.5));
    let q = u / length * count;
    let shop = u32(floor(q));
    let own = city_hash(shop + key * 131u, seed, 31u);
    let open_x = covered(q, w.x * count / length, 0.93);
    let ink = TOKYO_INKS[u32(own * 9.99)];
    let side = (fract(q) - 0.5) * length / count;
    if (shops || kind == TOKYO) && street {
      let pane = open_x * band(y, 0.12, base_top - 1.1, w.y);
      let shut = step(0.86, own);
      let white = mix(vec3f(1.0, 0.80, 0.55), vec3f(0.94, 0.98, 1.0), step(0.45, city_hash(shop, seed, 32u)));
      let lamp = RoomLamp(white, max(night, 0.3) * (1.0 - shut));
      let inside = room(HOUSE, seed, key, vec2i(i32(shop), 0), vec2f(side, y) + ray.xy / ray.z * 0.1, ray, vec2f(length / count, base_top), lamp, vec3f(0.02));
      let shutter = vec3f(0.36, 0.37, 0.38) * (0.75 + 0.25 * covered(y / 0.11, w.y / 0.11, 0.6) / 0.6);
      let post = lines(side + length, 1.15, 0.05, w.x);
      out.base = mix(out.base, mix(mix(vec3f(0.02), shutter, shut), vec3f(0.12), post), pane);
      out.rough = mix(out.rough, mix(0.08, 0.6, max(post, shut)), pane);
      glow += inside * 1.7 * pane * (1.0 - post) * (1.0 - shut);
      // The board over it.
      let board = band(y, base_top - 1.0, base_top - 0.18, w.y) * covered(q, w.x * count / length, 0.97);
      let half = length / count * 0.5;
      let text = tokyo_script(vec2f(side + half * 0.62, y - base_top + 0.9), vec2f(half * 1.24, 0.6), 0.6, seed + shop * 7u, w);
      let pale = step(0.5, city_hash(shop, seed, 33u));
      let face = mix(mix(ink, vec3f(1.0, 0.97, 0.9), text), mix(vec3f(0.95, 0.94, 0.9), ink * 0.8, text), pale);
      out.base = mix(out.base, face * 0.55, board);
      out.rough = mix(out.rough, 0.35, board);
      glow = mix(glow, face * 1.35 * step(0.15, own) * night, board);
    } else {
      // A hall with a lit door, bicycles' shelter, letter boxes.
      let door = band(abs(u - length * (0.25 + 0.5 * pick)), -1.0, 1.4, w.x) * band(y, 0.05, 2.5, w.y);
      out.base = mix(out.base, vec3f(0.03), door);
      out.rough = mix(out.rough, 0.1, door);
      glow += vec3f(1.0, 0.86, 0.66) * 1.1 * door * night * (0.6 + 0.4 * covered(u / 0.7, w.x / 0.7, 0.9));
      let from_door = max(abs(u - length * (0.25 + 0.5 * pick)) - 1.4, 0.0);
      glow += out.base * vec3f(1.0, 0.85, 0.65) * 0.35 * exp(-from_door * 0.8) * night;
    }
    out.f0 = vec3f(0.045);
    material.emissive = glow + out.base * bounce * night;
    return out;
  }
  if crown {
    out.base = mix(out.base, paint * 1.1, 0.5);
    out.base *= 1.0 - 0.5 * band(y, crown_from, crown_from + 0.08, w.y);
    material.emissive = out.base * bounce * night;
    return out;
  }

  if kind == TOKYO {
    // The staircase and the lift at one end, lit all night, with the tenants' boards beside it.
    let steps_wide = select(0.0, min(1.9, length * 0.26), length > 4.6);
    let flip = pick > 0.5;
    let e = select(u, length - u, flip);
    if e < steps_wide {
      let hole = band(e, 0.22, steps_wide - 0.12, w.x) * band(above, 1.05, storey - 0.35, w.y);
      let rail = lines(e, 0.14, 0.03, w.x) * band(above, 0.25, 1.05, w.y);
      let lamp = vec3f(0.80, 1.0, 0.88) * (0.45 + 0.75 * smoothstep(1.0, storey - 0.3, above));
      let zig = abs(above - 1.05 - (storey - 1.4) * fract(e / steps_wide));
      out.base = mix(out.base, vec3f(0.32, 0.33, 0.32), max(hole, rail * 0.4));
      glow += lamp * 0.62 * hole * (1.0 - 0.55 * band(zig, -1.0, 0.16, w.y)) * step(0.12, city_hash(seed, u32(level + 64), 8u)) * night;
      material.emissive = glow + out.base * bounce * night;
      return out;
    }
    let tenant = tokyo_tenant(seed, level, key & 1u);
    // Ribbons, whole walls of glass, or windows one by one.
    let sill = select(select(0.95, 0.12, pick < 0.35), 0.8, taste < 0.3);
    let top = storey - select(0.45, 0.3, pick < 0.35);
    let cell = floor(u / bay);
    let x = fract(u / bay);
    let single = taste < 0.3;
    let share = select(0.965, 0.72, single);
    let across = covered(x, w.x / bay, share);
    let glazed = across * band(above, sill, top, w.y) * band(u, 0.25, length - 0.25, w.x);
    let near = 1.0 - smoothstep(0.25, 0.8, w.x / bay);
    let own = city_hash(u32(cell + 512.0) + key * 131u, u32(level + 64), seed + 1u);
    let blind = step(0.45, city_hash(seed, u32(level + 64), 12u)) * (0.2 + 0.7 * own) * (top - sill);
    let hangs = step(top - above, blind);
    var inside = tenant * 0.42;
    if near > 0.0 && glazed > 0.0 {
      let lamp = RoomLamp(tenant, night);
      let behind = room(TOWER, seed, key, vec2i(i32(cell), level), vec2f((x - 0.5) * bay, above) + ray.xy / ray.z * 0.15, ray, vec2f(max(bay, 3.2), storey), lamp, vec3f(0.02));
      inside = mix(inside * night, mix(behind, tenant * 0.5 * night * (0.9 + 0.1 * covered(above / 0.05, w.y / 0.05, 0.5)), hangs), near);
    } else {
      inside *= night;
    }
    // Some paste their window full of offers.
    let poster = step(0.72, city_hash(seed + u32(level + 9), 17u, 3u)) * step(0.4, own) * step(0.01, tenant.r);
    let field = TOKYO_INKS[u32(own * 97.0) % 10u];
    let words = tokyo_script(vec2f(x * bay - 0.15, above - sill - 0.15), vec2f(bay - 0.3, top - sill - 0.3), 0.5, seed + u32(level * 5 + 77) + u32(cell + 9.0), w);
    inside = mix(inside, mix(field, vec3f(1.0), words) * 0.55 * night, poster * select(1.0, 0.0, single));
    out.base = mix(out.base, vec3f(0.02), glazed);
    out.rough = mix(out.rough, 0.09, glazed);
    out.f0 = mix(out.f0, vec3f(0.06), glazed);
    glow += inside * glazed;
    // A lit board along the slab, for every second tenant or so.
    let named = step(0.38, city_hash(seed, u32(level + 64), 15u)) * select(0.0, 1.0, street);
    let ink = TOKYO_INKS[u32(city_hash(seed, u32(level + 64), 16u) * 9.99)];
    let low = select(sill - 0.80, storey - 0.29, pick < 0.35);
    let high = select(sill - 0.10, storey - 0.02, pick < 0.35);
    let start = steps_wide * select(1.0, 0.0, flip) + 0.35;
    let to = length - steps_wide * select(0.0, 1.0, flip) - 0.35;
    let reach = start + (to - start) * (0.55 + 0.45 * city_hash(seed, u32(level + 64), 18u));
    let board = named * band(above, low, high, w.y) * band(u, start, reach, w.x);
    let text = tokyo_script(vec2f(u - start - 0.2, above - low - 0.06), vec2f(reach - start - 0.4, high - low - 0.12), max(high - low - 0.12, 0.2), seed + u32(level + 31) * 3u, w);
    let pale = step(0.45, city_hash(seed, u32(level + 64), 19u));
    let face = mix(mix(ink, vec3f(1.0, 0.98, 0.92), text), mix(vec3f(0.95, 0.95, 0.92), ink * 0.7, text), pale);
    out.base = mix(out.base, face * 0.5, board);
    out.rough = mix(out.rough, 0.35, board);
    glow = mix(glow, face * 1.0 * night, board);
    out.base *= 1.0 - 0.35 * band(above, -0.02, 0.05, w.y);
    material.emissive = glow + out.base * bounce * night;
    return out;
  }

  // --- flats ---
  let corridor = !street && city_hash(seed, key, 27u) > 0.45;
  let cell = vec2i(i32(floor(u / bay)), level);
  let x = (fract(u / bay) - 0.5) * bay;
  let rail_top = 1.12;
  let edge = band(above, -0.01, rail_top, w.y);
  let glass_rail = select(0.0, 1.0, pick < 0.4 && !corridor);
  let deep = 1.35;
  if above < rail_top {
    // Slab and parapet: tiles, bars, or milky glass.
    let pane = glass_rail * band(above, 0.24, rail_top - 0.06, w.y) * covered(u / 1.1, w.x / 1.1, 0.96);
    let bars = select(0.0, 1.0, pick > 0.8) * band(above, 0.24, rail_top - 0.05, w.y);
    let bar = covered(u / 0.12, w.x / 0.12, 0.35);
    out.base = mix(out.base * mix(1.0, 1.25, band(above, 0.0, 0.2, w.y)), vec3f(0.16, 0.20, 0.21), pane);
    out.base = mix(out.base, mix(vec3f(0.03), vec3f(0.25), bar), bars);
    out.rough = mix(out.rough, 0.2, pane);
    let lit = lamp_in(HOUSE, seed, key, cell);
    glow += lit.colour * lit.on * 0.10 * night * pane;
    // Each parapet's shadow line.
    out.base *= 1.0 - 0.45 * band(above, 0.18, 0.24, w.y);
    material.emissive = glow + out.base * bounce * night;
    return out;
  }
  // What is behind: the wall a balcony's depth away, its doors, the slab above.
  let to_slab = (storey - 0.12 - above) / max(ray.y, 1e-4);
  let reach = deep / ray.z;
  let party = (sign(ray.x) * bay * 0.5 - x) / select(ray.x, 1e-4, abs(ray.x) < 1e-4);
  let soft = max(w.x, w.y) * 1.5;
  var back = paint * 0.8;
  if ray.y > 0.0 && to_slab < min(reach, party) {
    back = vec3f(0.42, 0.42, 0.40);
    let hit = vec2f(x + ray.x * to_slab, ray.z * to_slab);
    let round = length2(hit - vec2f(0.0, deep * 0.6));
    if corridor {
      glow += vec3f(0.86, 1.0, 0.93) * night * (0.20 + 2.6 * smoothstep(0.22 + soft, 0.12, round));
    } else {
      glow += vec3f(1.0, 0.75, 0.5) * night * 0.04;
    }
  } else if party < reach {
    back = paint * 0.7;
    glow += select(vec3f(0.02, 0.016, 0.012), vec3f(0.17, 0.2, 0.185), corridor) * night;
  } else {
    let p = vec2f(x, above) + ray.xy * reach;
    if corridor {
      // Doors of steel, a little window beside each, a white lamp over every one.
      let door = band(abs(p.x + 0.9), -1.0, 0.45, soft) * band(p.y, 0.0, 2.05, soft);
      let window = band(abs(p.x - 1.1), -1.0, 0.6, soft) * band(p.y, 1.1, 2.1, soft);
      let own = city_hash(u32(cell.x + 512) + key * 131u, u32(cell.y + 64), seed + 1u);
      back = mix(back, vec3f(0.10, 0.13, 0.15), door);
      glow += back * vec3f(0.86, 1.0, 0.93) * 0.62 * night * (0.55 + 0.45 * p.y / storey);
      glow = mix(glow, vec3f(1.0, 0.74, 0.42) * 0.5 * night * step(0.55, own), window);
    } else {
      let lit = lamp_in(HOUSE, seed, key, cell);
      // Two sliding doors, their curtains drawn or not.
      let open = band(abs(p.x), -1.0, bay * 0.40, soft) * band(p.y, 0.05, 2.1, soft);
      let half = step(0.0, p.x);
      let frame = max(lines(p.x + bay * 0.4, bay * 0.4, 0.07, soft), 1.0 - band(abs(p.y - 1.07), -1.0, 0.98, soft));
      let cloth = 0.75 + 0.25 * sin(p.x * 38.0);
      let drawn = step(0.35, city_hash(u32(cell.x + 512), u32(cell.y + 64) + u32(half) * 77u, seed + 4u));
      let warm = mix(lit.colour, vec3f(0.86, 0.95, 1.0), step(0.7, city_hash(u32(cell.x + 512), u32(cell.y + 64), seed + 6u)));
      back = mix(back, mix(vec3f(0.02), vec3f(0.3), frame), open);
      out.rough = mix(out.rough, 0.12, open * (1.0 - frame));
      glow += warm * lit.on * open * (1.0 - frame) * mix(0.85, 0.5 * cloth, drawn) * night;
      glow += back * warm * lit.on * 0.10 * night * (1.0 - open);
      // The machine of the air conditioning, on the floor in a corner.
      let box = band(abs(p.x - bay * 0.45), -1.0, 0.4, soft) * band(p.y, 0.0, 0.65, soft);
      back = mix(back, vec3f(0.5), box * 0.6);
    }
  }
  // Far away single flats are finer than a pixel: the mean.
  let far = smoothstep(0.35, 0.9, max(w.x / bay, w.y / storey));
  let mean = select(lamps_far(HOUSE, seed, key, vec2f(u / bay, (y - base_top) / storey), w / vec2f(bay, storey)) * 0.6, vec3f(0.86, 1.0, 0.93) * 0.22, corridor);
  out.base = back * 0.75;
  own_sun = 0.35;
  let party_wall = covered(u / bay + 0.5, w.x / bay, 1.0 - 0.14 / bay);
  out.base = mix(paint * 0.9, out.base, party_wall);
  material.emissive = mix(glow, mean * night, far) * party_wall + out.base * bounce * 0.6 * night;
  return out;
}
