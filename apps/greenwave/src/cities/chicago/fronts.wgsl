// House fronts of Chicago, after the engine's city_town.wgsl. Which house gets which kind: packages/newyork/src/fronts/chicago.ts.
const CHI_SCHOOL = 80u; // around 1900: terracotta, the wide window with a narrow sash on both sides, a deep cornice
const CHI_STEEL = 81u;  // black steel and glass over a tall lit lobby
const CHI_DECO = 82u;   // limestone piers from the street to the sky
const CHI_LOFT = 83u;   // brick between frames of concrete, windows of many panes
const CHI_FLATS = 84u;  // concrete slabs, glass from floor to ceiling
const CHI_BRICK = 1u;
const CHI_CROWNED = 8u; // floodlights on its top

// Bay, storey, height of the ground floor and of the crown.
fn own_grid(kind: u32) -> vec4f {
  switch kind {
    case 81u: { return vec4f(4.8, 3.9, 7.6, 2.4); }
    case 82u: { return vec4f(1.9, 3.65, 6.4, 1.2); }
    case 83u: { return vec4f(4.6, 3.8, 4.6, 1.0); }
    case 84u: { return vec4f(3.4, 3.0, 5.2, 0.9); }
    default: { return vec4f(5.4, 3.75, 5.2, 1.9); }
  }
}
fn own_pane(kind: u32) -> vec4f {
  return vec4f(0.8, 0.7, 0.6, 0.2);
}

// Light of offices late: whole parts of a floor, cool or warm by the tenant.
fn chi_office(seed: u32, key: u32, cell: vec2i, share: f32) -> vec3f {
  let floor_own = city_hash(seed + 5u, u32(cell.y + 64), 9u);
  let part = city_hash(u32((cell.x + 4096) >> 2u) + key * 131u, u32(cell.y + 64), seed + 17u);
  let on = step(1.0 - share, 0.55 * floor_own + 0.45 * part);
  let tone = mix(vec3f(1.0, 0.80, 0.54), vec3f(0.93, 0.98, 1.0), step(0.45, floor_own * 0.5 + part * 0.5));
  return tone * on * (0.7 + 0.4 * part);
}

fn own_front(in: Varying, kind: u32, seed: u32, w: vec2f) -> Front {
  let n = normalize(in.normal);
  let t = vec3f(-n.z, 0.0, n.x);
  let u = in.object.x;
  let y = in.object.y;
  let height = in.object.z;
  let length = in.wall.w;
  let storey = in.grid.y;
  let low = in.grid.z;
  let crown_from = height - in.grid.w;
  let key = in.key & 0x7ffu;
  let bits = in.key >> 16u;
  let brick = (bits & 7u) == CHI_BRICK;
  // A tower beside something low has windows on that side, too.
  let bald = (in.pane.x == 0.0 && height < 45.0) || length < 2.0;
  let street = (in.look & SHOPS) != 0u;
  let night = g.lamps * LAMP_LIGHT;
  let d = normalize(in.world - g.camera);
  let ray = vec3f(dot(d, t), d.y, max(-dot(d, n), 0.03));
  let pick = city_hash(seed, 21u, 7u);
  let taste = city_hash(seed, 22u, 7u);
  let paint = in.wall.rgb;
  let trim = min(paint * 1.14 + 0.03, vec3f(0.8));
  let steel = kind == CHI_STEEL;
  let deco = kind == CHI_DECO;
  let school = kind == CHI_SCHOOL;
  let loft = kind == CHI_LOFT;
  let flats = kind == CHI_FLATS;
  let soft = max(w.x, w.y);

  // Bays that end at the corners of the house.
  let count = max(1.0, floor(length / in.grid.x + 0.5));
  let bay = length / count;
  let q = u / bay;
  let on_ground = y < low && low > 0.0;
  let level = select(i32(floor((y - low) / storey)) + 1, 0, on_ground);
  let above = select(y - low - f32(level - 1) * storey, y, on_ground);
  let tall = select(storey, low, on_ground);
  let cell = vec2i(i32(floor(q)), level);
  let x = (fract(q) - 0.5) * bay;
  let ax = abs(x);
  let in_crown = y > crown_from;
  let own = city_hash(u32(cell.x + 512) + key * 131u, u32(level + 64), seed + 1u);

  var out = Front(paint, 0.82, n, vec3f(0.04));
  own_sun = 1.0;
  var glow = vec3f(0.0);

  // --- the wall ---
  let broad = noise(vec2f(u * 0.31 + f32(seed & 63u), y * 0.23));
  let runs = noise(vec2f(u * 4.3 + f32(key & 127u) * 3.1, y * 0.17));
  if brick {
    out.base = paint * bricks(vec2f(u, y), w, seed) * (0.82 + 0.3 * broad);
  } else if steel {
    out.rough = 0.42;
    out.f0 = vec3f(0.06);
  } else {
    // Blocks with fine joints.
    let row = floor(y / 0.62);
    let joint = max(lines(y, 0.62, 0.014, w.y), lines(u + 0.55 * row, 1.1, 0.012, w.x));
    out.base = paint * (0.88 + 0.16 * broad) * (1.0 - 0.28 * joint);
    out.rough = select(0.85, 0.45, school);
  }
  if !steel {
    out.base *= 1.0 - 0.28 * smoothstep(0.5, 0.9, runs) * (0.4 + 0.6 * taste);
  }
  // Lamps and shops of the street shine up at the fronts, less the higher.
  let bounce = vec3f(1.0, 0.70, 0.42) * select(0.03, 0.15, street) * exp(-max(y, 0.0) / 13.0) + vec3f(0.010, 0.009, 0.011);

  if bald || y < 0.0 {
    // The wall to the neighbour's plot: common brick, a ghost of old paint on some.
    if !steel && !flats {
      let common_brick = vec3f(0.30, 0.215, 0.155) * bricks(vec2f(u, y), w, seed + 3u) * (0.75 + 0.4 * broad);
      let ghost = step(0.55, taste) * band(u, length * 0.15, length * 0.85, w.x) * band(y, height * 0.55, height * 0.82, w.y);
      out.base = mix(common_brick, mix(common_brick, vec3f(0.5, 0.46, 0.38), 0.4 + 0.3 * runs), ghost);
      out.rough = 0.9;
    }
    material.emissive = out.base * bounce * night;
    return out;
  }

  // --- what is open in it ---
  var half_wide = bay * 0.5 - 0.42;
  var sill = 0.75;
  var head = tall - 0.62;
  var reveal = 0.28;
  if steel {
    half_wide = bay * 0.5 - 0.11;
    sill = 0.42;
    head = tall - 0.12;
    reveal = 0.1;
  } else if deco {
    half_wide = bay * 0.5 - 0.42;
    sill = 0.95;
    head = tall - 0.45;
    reveal = 0.34;
  } else if loft {
    half_wide = bay * 0.5 - 0.38;
    sill = 0.9;
    head = tall - 0.55;
  } else if flats {
    half_wide = bay * 0.5 - select(0.12, 0.3, taste > 0.5);
    sill = 0.24;
    head = tall - 0.1;
    reveal = 0.16;
  }
  if on_ground {
    half_wide = bay * 0.5 - select(0.3, 0.16, steel || flats);
    if deco {
      half_wide = bay * 0.5 - 0.22;
    }
    sill = select(0.45, 0.06, steel || flats);
    head = low - select(1.35, 0.4, steel || flats);
    reveal = 0.2;
  }
  let glazed_y = band(above, sill, head, w.y);
  let glazed_x = covered(q, w.x / bay, 2.0 * half_wide / bay);
  var glazed = glazed_x * mix(glazed_y, (head - sill) / tall, smoothstep(0.35, 0.9, w.y / tall)) * select(1.0, 0.0, in_crown);

  // Bars before the panes.
  var bar = 0.0;
  if on_ground {
    bar = max(lines(x + half_wide, max(half_wide, 1.2), 0.07, w.x), band(abs(above - head + 0.7), -1.0, 0.04, w.y) * select(1.0, 0.0, steel));
  } else if school {
    // Chicago's window: one great pane that does not open, a narrow sash at each side.
    let side = half_wide * 0.52;
    let sash = step(side, ax) * band(abs(above - mix(sill, head, 0.5)), -1.0, 0.045, w.y);
    bar = max(band(abs(ax - side), -1.0, 0.075, w.x), sash);
  } else if steel {
    bar = lines(x + bay * 0.5, bay / 3.0, 0.16, w.x);
  } else if loft {
    bar = max(lines(x + half_wide, half_wide * 0.5, 0.07, w.x), lines(above - sill, (head - sill) / 3.0, 0.05, w.y));
  } else if deco {
    bar = band(abs(above - mix(sill, head, 0.52)), -1.0, 0.045, w.y);
  } else {
    bar = max(band(abs(x), -1.0, 0.04, w.x), band(abs(above - 0.95), -1.0, 0.03, w.y) * step(0.4, pick));
  }

  // --- stone and steel around it ---
  if steel {
    // Beams that stand out from the panes, a dark band of machines under the roof.
    let beam = lines(x + bay * 0.5, bay / 3.0, 0.16, w.x);
    out.base = paint * (1.0 + 0.8 * beam);
    if in_crown {
      out.base = paint * (0.55 + 0.5 * covered(y / 0.22, w.y / 0.22, 0.5));
    }
    out.normal = normalize(mix(n, normalize(n + t * sign(x) * 0.25), beam));
  } else if in_crown {
    if school {
      // A cornice that hangs out: brackets, their shadow, a lip.
      let h = y - crown_from;
      let teeth = covered(u / 0.72, w.x / 0.72, 0.45);
      out.base = trim * mix(1.0, mix(0.32, 0.95, teeth), band(h, 0.35, 1.05, w.y));
      out.base *= 1.0 - 0.5 * band(h, 1.05, 1.14, max(w.y, 0.03));
    } else {
      out.base = mix(out.base, trim, band(y, height - 0.35, height + 9.0, w.y));
    }
  } else if on_ground {
    out.base = select(trim, vec3f(0.16, 0.15, 0.145), pick > 0.6 && !flats) * (0.85 + 0.2 * broad);
    out.base *= 1.0 - 0.3 * lines(y, 0.9, 0.03, w.y);
    // The course over the shops.
    out.base = mix(out.base, trim, band(y, low - 0.32, low + 0.1, w.y));
    out.base *= 1.0 - 0.45 * band(y, low - 0.40, low - 0.32, max(w.y, 0.03));
  } else if school || deco {
    let pier = band(ax, half_wide, 99.0, w.x);
    let spandrel = (1.0 - pier) * (1.0 - glazed_y);
    if deco {
      // Dark panels between the windows, so that only the piers go up.
      let metal = select(paint * 0.42, vec3f(0.10, 0.12, 0.105), pick > 0.5);
      let zig = 0.7 + 0.45 * covered(ax / 0.24 + abs(fract(above / 0.5) - 0.5), soft / 0.24, 0.5);
      out.base = mix(out.base * (0.8 + 0.28 * sqrt(max(1.0 - pow(saturate((bay * 0.5 - ax) / 0.42), 2.0), 0.0))), metal * zig, spandrel);
    } else {
      // Leaves pressed into clay.
      let p = vec2f(x, above - select(0.0, tall, above > head));
      let leaf = noise(p * 5.0 + f32(seed & 31u)) * (1.0 - smoothstep(0.05, 0.2, soft)) + 0.5 * smoothstep(0.05, 0.2, soft);
      let field = spandrel * band(p.y, -0.42, 0.55, w.y) * band(ax, -1.0, half_wide - 0.15, w.x);
      out.base = mix(out.base, trim * (0.62 + 0.55 * leaf), field * 0.85);
      out.base *= 1.0 - 0.35 * pier * band(abs(ax - half_wide - 0.06), -1.0, 0.03, w.x);
      out.base = mix(out.base, trim, band(above, sill - 0.14, sill, w.y) * (1.0 - pier));
    }
  } else if loft {
    // Lintels and floors of concrete in the brick.
    let frame = max(band(above, head, head + 0.3, w.y), band(above, sill - 0.16, sill, w.y)) * band(ax, -1.0, half_wide + 0.15, w.x);
    out.base = mix(out.base, vec3f(0.44, 0.42, 0.38) * (0.8 + 0.25 * broad), frame);
  } else {
    // Edges of the slabs.
    out.base = mix(paint * 0.55, paint, band(above, -0.1, 0.24, w.y));
  }
  // Crowns under floodlights.
  if (bits & CHI_CROWNED) != 0u && deco {
    let from_top = height - y;
    let tone = mix(vec3f(1.0, 0.72, 0.42), vec3f(0.92, 0.95, 1.0), step(0.6, taste));
    let ledge = min(height * 0.2, 26.0);
    let wash = step(from_top, ledge) * (0.35 + 0.9 * exp(-max(ledge - from_top, 0.0) / 8.0));
    glow += out.base * tone * wash * 0.9 * night * (0.6 + 0.4 * band(ax, half_wide, 99.0, w.x));
  }

  if glazed <= 0.0 {
    material.emissive = glow + out.base * bounce * night;
    return out;
  }

  // --- behind the glass ---
  let near = 1.0 - smoothstep(0.2, 0.7, max(w.x / bay, w.y / tall));
  let home = flats || (loft && pick > 0.5) || (school && pick > 0.82);
  let shut = step(0.88, own);
  var light: vec3f;
  if on_ground {
    let white = mix(vec3f(1.0, 0.62, 0.32), vec3f(1.0, 0.86, 0.68), step(0.6, city_hash(seed, u32(cell.x / 2), 32u)));
    light = white * select(select(0.3, 0.8, street), 0.75, steel || flats) * (1.0 - shut * select(1.0, 0.0, steel || flats));
  } else if home {
    let lit = lamp_in(HOUSE, seed, key, cell);
    light = lit.colour * lit.on * 0.8;
  } else {
    light = chi_office(seed, key, cell, select(0.33, 0.36, steel) + 0.14 * taste) * select(0.6, 0.62, steel);
  }
  // Finer than a pixel: the mean of its neighbours.
  let mean = select(lamps_far(TOWER, seed, key, vec2f(q, y / storey), w / vec2f(bay, storey)) * 1.5, lamps_far(HOUSE, seed, key, vec2f(q, y / storey), w / vec2f(bay, storey)) * 0.8, home);
  var shown = mix(select(mean, light * 0.5, on_ground), light * 0.5, near) * night;
  if near > 0.0 {
    let size = vec2f(max(bay, 3.4), tall);
    let behind = vec2f(x, above) + ray.xy / ray.z * reveal;
    let into = room(select(select(TOWER, HOUSE, home), HOUSE, on_ground && !steel), seed, key, cell, behind, ray, size, RoomLamp(light, night), vec3f(0.01));
    // The reveal: what one sees of the wall's depth beside and over the pane.
    let hidden = max(step(half_wide, abs(behind.x)), step(head, behind.y));
    // Blinds, some half way down.
    let drop = step(0.35, own) * (head - sill) * select(0.15 + 0.7 * fract(own * 7.0), 0.0, on_ground || steel);
    let cloth = step(head - drop, above) * (0.75 + 0.25 * covered(above / 0.06, w.y / 0.06, 0.6));
    let view = mix(into, light * 0.42 * night, cloth);
    shown = mix(shown, mix(view, light * 0.10 * night, hidden), near);
    if on_ground && !steel {
      // What a shop shows: things on boards behind the pane, bright spots over them.
      let p = vec2f(behind.x + ray.x / ray.z * 0.7, behind.y + ray.y / ray.z * 0.7);
      let thing = vec2i(floor(p / vec2f(0.42, 0.62)));
      let f = fract(p / vec2f(0.42, 0.62));
      let kind_of = city_hash(u32(thing.x + 512) + u32(cell.x + 64) * 41u, u32(thing.y + 64), seed + 71u);
      let hue = 0.5 + 0.5 * cos(6.283 * (kind_of * 3.0 + vec3f(0.0, 0.3, 0.55)));
      let tone = mix(vec3f(0.15 + 0.6 * fract(kind_of * 17.0)), hue, 0.22);
      let there = step(0.3, kind_of) * step(p.y, 0.62 * floor(2.0 + 3.0 * own)) * band(f.x, 0.05 + 0.3 * fract(kind_of * 31.0), 0.95 - 0.3 * fract(kind_of * 53.0), w.x / 0.42) * band(f.y, 0.06, 0.35 + 0.55 * kind_of, w.y / 0.62);
      let spots = pow(saturate(1.0 - length2(vec2f(fract(p.x / 1.1) - 0.5, (head - 0.25 - p.y) * 0.55))), 3.0);
      // The boards themselves.
      let board_line = band(f.y, 0.0, 0.06, w.y / 0.62) * step(p.y, 0.62 * floor(3.0 + 3.0 * own));
      shown *= 1.0 - 0.6 * board_line * near;
      shown = mix(shown, mix(shown * (0.6 + 1.1 * spots), light * night * (0.05 + 0.3 * tone), there), near * (1.0 - hidden));
    }
  }
  if on_ground && street && !steel {
    // The board over the shop: a plain lit field, colour by the shop.
    let shop = city_hash(seed, u32(cell.x / 2 + 9), 33u);
    let ink = 0.5 + 0.5 * cos(6.283 * (shop + vec3f(0.0, 0.33, 0.62)));
    let board = band(above, head + 0.15, low - 0.5, w.y) * band(ax, -1.0, half_wide, w.x) * step(0.35, shop);
    out.base = mix(out.base, ink * 0.2, board);
    glow += ink * vec3f(1.0, 0.85, 0.7) * 0.5 * board * night;
    // Cloth over some.
    let awning = band(above, head - 0.85, head + 0.05, w.y) * band(ax, -1.0, half_wide + 0.1, w.x) * step(0.66, shop);
    let dye = mix(vec3f(0.16, 0.02, 0.02), vec3f(0.02, 0.05, 0.035), step(0.83, shop));
    out.base = mix(out.base, dye, awning);
    glow += dye * light * 0.8 * awning * night;
    glazed *= 1.0 - awning;
  }
  let frame = bar * near;
  let glass_there = glazed * (1.0 - frame);
  out.base = mix(out.base, select(trim * 0.25, paint * 1.4, steel), glazed * frame);
  out.base = mix(out.base, vec3f(0.018, 0.02, 0.022), glass_there);
  out.rough = mix(out.rough, 0.07, glass_there);
  out.f0 = mix(out.f0, vec3f(select(0.05, 0.085, steel || flats)), glass_there);
  // Panes hang a little askew, each its own way.
  let tilt = (vec2f(own, fract(own * 13.0)) - 0.5) * 0.012;
  out.normal = normalize(out.normal + (t * tilt.x + vec3f(0.0, tilt.y, 0.0)) * glass_there);
  glow += shown * glass_there;
  material.emissive = glow + out.base * bounce * night * (1.0 - glass_there);
  return out;
}
