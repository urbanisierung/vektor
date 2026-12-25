// Roofs and what stands on them, at a pixel. After city_shade.wgsl.

// How much of the lines every `size` metres, `thick` wide, covers a pixel of width `w`.
fn lines(x: f32, size: f32, thick: f32, w: f32) -> f32 {
  return 1.0 - covered(x / size, w / size, 1.0 - thick / size);
}
// Sheets and slabs of slightly different brightness, even where they get finer than a pixel.
fn sheets(p: vec2f, size: vec2f, seed: u32, w: vec2f) -> f32 {
  let q = vec2i(floor(p / size));
  let fine = 1.0 - smoothstep(0.3, 0.8, max(w.x / size.x, w.y / size.y));
  return (city_hash(u32(q.x + 262144), u32(q.y + 262144), seed) - 0.5) * fine;
}

// `p`: metres along and across the roof's longest side.
fn flat_roof(in: Varying, kind: u32, seed: u32, p: vec2f, w: vec2f) -> Surface {
  let n = in.normal;
  let pick = city_hash(seed, 31u, 7u);
  let tone = city_hash(seed, 32u, 7u);
  let wide = max(w.x, w.y);
  // What decades of rain, soot and repairs leave.
  let broad = noise(p * 0.13 + f32(seed & 255u));
  let fine = noise(p * 0.9 + f32(seed & 127u));
  let grit = mix(noise(p * 17.0), 0.5, smoothstep(0.03, 0.09, wide));
  let puddle = smoothstep(0.66, 0.74, broad * 0.8 + 0.2 * fine) * step(0.35, tone);
  let age = city_hash(seed, 33u, 7u);
  var base = vec3f(0.0);
  var rough = 0.92;
  let modern = kind == TOWER || kind == GLASS;
  if kind == GARAGE {
    // The top deck: concrete with bays on both sides of the lanes.
    base = vec3f(0.33, 0.32, 0.30) * (0.8 + 0.3 * fine) * (1.0 + 0.1 * sheets(p, vec2f(8.2), seed, w));
    let lane = abs(fract(p.y / 16.5) - 0.5) * 16.5;
    base = mix(base, vec3f(0.62), lines(p.x, 2.6, 0.12, w.x) * step(3.2, lane));
    base *= 1.0 - 0.45 * smoothstep(0.55, 0.8, noise(p * vec2f(0.8, 0.35))) * step(3.2, lane);
  } else if kind == SHED && pick < 0.45 {
    let ribs = lines(p.x, 0.5, 0.09, w.x);
    base = mix(vec3f(0.44, 0.45, 0.45), vec3f(0.30, 0.34, 0.36), tone) * (1.0 - 0.35 * ribs);
    base = mix(base, vec3f(0.24, 0.12, 0.06), 0.6 * age * smoothstep(0.5, 0.85, noise(p * vec2f(0.6, 0.07))));
    rough = 0.55;
  } else if modern && pick < 0.35 {
    // Pavers.
    base = vec3f(0.36, 0.35, 0.33) * (0.75 + 0.4 * tone) * (1.0 + 0.3 * sheets(p, vec2f(0.61), seed, w));
    base *= 1.0 - 0.45 * max(lines(p.x, 0.61, 0.015, w.x), lines(p.y, 0.61, 0.015, w.y));
    base *= 0.85 + 0.25 * fine;
  } else if pick > 0.955 && kind != HOUSE && kind != ROW {
    // Sedum in beds, with gravel around them.
    let beds = min(covered(p.x / 9.0, w.x / 9.0, 0.84), covered(p.y / 6.0, w.y / 6.0, 0.8));
    let leaves = mix(vec3f(0.065, 0.10, 0.03), vec3f(0.17, 0.12, 0.05), smoothstep(0.35, 0.75, fine)) * (0.6 + 0.8 * grit);
    base = mix(vec3f(0.34, 0.33, 0.30) * (0.7 + 0.6 * grit), leaves, beds);
    rough = 0.95;
  } else if pick < select(0.40, 0.55, modern) {
    // Tar with gravel in it, bare where the wind has blown it away.
    base = mix(vec3f(0.13, 0.125, 0.12), vec3f(0.30, 0.28, 0.25), tone) * (0.45 + 1.1 * grit);
    base = mix(base, vec3f(0.035), 0.45 * smoothstep(0.55, 0.85, fine * 0.4 + broad * 0.6));
  } else if pick < 0.72 {
    // Black felt in strips, painted silver on many; the paint wears off along the seams and where water stands.
    let seam = lines(p.y, 0.95, 0.05, w.y);
    base = vec3f(0.045, 0.045, 0.05) * (0.8 + 0.8 * tone) * (1.0 + 0.5 * sheets(p, vec2f(9.0, 0.95), seed, w));
    base += 0.03 * seam;
    if tone > 0.4 {
      let worn = smoothstep(0.45, 1.05, fine * 0.35 + broad * 0.65 + 0.25 * age + 0.12 * seam);
      let silver = vec3f(0.44, 0.45, 0.46) * (0.82 + 0.25 * noise(p * vec2f(0.3, 2.2))) * (1.0 - 0.25 * seam);
      base = mix(silver, base, 0.85 * worn);
      rough = mix(0.5, 0.9, worn);
    }
  } else {
    // White or tan membrane, grey from soot.
    let seam = max(lines(p.y, 1.9, 0.05, w.y), lines(p.x, 15.0, 0.06, w.x));
    base = mix(vec3f(0.60, 0.60, 0.58), vec3f(0.40, 0.37, 0.31), tone) * (1.0 - 0.22 * seam);
    base *= 1.0 - (0.2 + 0.4 * age) * smoothstep(0.3, 0.8, broad * 0.6 + fine * 0.4);
    rough = 0.7;
  }
  if (in.key & TOLD) != 0u && kind != GARAGE {
    base = mix(base, in.wall.rgb, 0.5);
  }
  // Squares of newer felt.
  let patches = floor(p / vec2f(3.1, 2.3));
  let mended = city_hash(u32(i32(patches.x) + 262144), u32(i32(patches.y) + 262144), seed + 3u);
  if kind != GARAGE && !modern {
    base = mix(base, vec3f(0.06), 0.6 * step(0.965, mended) * (1.0 - smoothstep(0.8, 2.0, wide)));
  }
  // Water that dried or still stands.
  base *= 1.0 - 0.35 * puddle;
  rough = mix(rough, 0.35, puddle * 0.7);
  return Surface(base, 0.0, n, rough, vec3f(0.04), 1.0, 0.05, 0.0);
}

fn pitched_roof(in: Varying, kind: u32, seed: u32) -> Surface {
  let n = normalize(in.normal);
  let along = normalize(vec3f(-n.z, 0.0, n.x) + vec3f(1e-5, 0.0, 0.0));
  let p = vec2f(dot(in.world, along), in.world.y / max(length(n.xz), 0.05));
  let w = vec2f(dot(footprint, abs(along)), footprint.y / max(length(n.xz), 0.05));
  let pick = city_hash(seed, 34u, 7u);
  let shape = (in.look >> 8u) & 15u;
  var base = mix(vec3f(0.075, 0.07, 0.07), vec3f(0.20, 0.18, 0.16), city_hash(seed, 35u, 7u));
  var rough = 0.9;
  var metal = 0.0;
  if kind == HOUSE || kind == ROW || kind == GARAGE {
    base = mix(base, vec3f(0.17, 0.09, 0.065), step(0.72, pick));
    base = mix(base, vec3f(0.09, 0.11, 0.085), step(0.9, pick));
  } else if shape >= 3u && shape <= 5u && pick > 0.35 {
    // Old copper on spires and domes.
    base = mix(vec3f(0.17, 0.33, 0.27), vec3f(0.26, 0.40, 0.33), noise(p * vec2f(1.3, 0.2)));
    base *= 1.0 - 0.4 * lines(p.x, 0.6, 0.05, w.x);
    rough = 0.62;
    return Surface(base, 0.0, n, rough, vec3f(0.04), 1.0, 0.05, 0.0);
  } else if kind == SHED {
    base = vec3f(0.38, 0.39, 0.39) * (1.0 - 0.35 * lines(p.x, 0.5, 0.09, w.x));
    return Surface(base, 0.0, n, 0.55, vec3f(0.05), 1.0, 0.05, 0.0);
  }
  if (in.key & TOLD) != 0u {
    base = mix(base, in.wall.rgb, 0.7);
  }
  // Courses of shingles.
  let row = floor(p.y / 0.15);
  let q = vec2f(p.x + 0.17 * (row - 2.0 * floor(row * 0.5)), p.y);
  base *= 1.0 + 0.45 * sheets(q, vec2f(0.33, 0.15), seed, w);
  base *= 1.0 - 0.4 * max(lines(p.y, 0.15, 0.018, w.y), 0.5 * lines(q.x, 0.33, 0.01, w.x));
  base *= 0.75 + 0.45 * noise(p * vec2f(0.8, 0.25));
  return Surface(base, metal, n, rough, vec3f(0.04), 1.0, 0.05, 0.0);
}

// The inner side of a parapet and its coping.
fn parapet(in: Varying, kind: u32, seed: u32, part: u32, w: vec2f) -> Surface {
  let u = in.object.x;
  if part == COPING {
    let stone = mix(vec3f(0.42, 0.38, 0.32), vec3f(0.40, 0.42, 0.43), step(0.5, city_hash(seed, 36u, 7u)));
    var base = stone * (0.8 + 0.3 * noise(in.world.xz * 1.1)) * (1.0 - 0.4 * lines(u, 1.2, 0.02, w.x));
    if kind == GLASS {
      base = vec3f(0.30, 0.31, 0.32);
    }
    return Surface(base, 0.0, in.normal, 0.75, vec3f(0.04), 1.0, 0.05, 0.0);
  }
  // Felt goes up the wall a bit, and paint further than that.
  var base = mix(in.wall.rgb * 0.85, vec3f(0.42, 0.43, 0.43), step(0.45, city_hash(seed, 37u, 7u)));
  base = mix(vec3f(0.06), base, smoothstep(-0.03, 0.03, in.object.y - 0.32 - 0.06 * noise(vec2f(u * 1.3, 0.5))));
  base *= 0.75 + 0.35 * noise(vec2f(u * 0.7, in.object.y * 2.0));
  return Surface(base, 0.0, in.normal, 0.88, vec3f(0.04), 1.0, 0.05, 0.0);
}

// Strokes of a capital H, 3 by 4 metres, and the ring around it.
fn landing_mark(p: vec2f, w: f32) -> f32 {
  let a = abs(p);
  let posts = max(abs(a.x - 1.35) - 0.25, a.y - 2.1);
  let middle = max(a.x - 1.35, a.y - 0.25);
  let ring = abs(length(p) - 5.2) - 0.2;
  let frame = abs(max(a.x, a.y) - 6.6) - 0.12;
  return saturate(0.5 - min(min(posts, middle), min(ring, frame)) / max(w, 1e-3));
}

// `CityThing` in api.ts. Tops: `p` in metres from the thing's middle; sides: along it and above the roof.
fn thing(in: Varying, kind: u32, seed: u32, top: bool, p: vec2f, w: vec2f) -> Surface {
  let n = normalize(in.normal);
  let own = in.key >> 16u;
  let tone = city_hash(seed, own, 38u);
  let worn = noise(in.world.xz * 0.9 + in.world.y * 0.7 + f32(seed & 255u));
  let height = in.object.z;
  var base = vec3f(0.3);
  var rough = 0.8;
  var metal = 0.0;
  switch kind {
    case 9u: {
      if top {
        base = vec3f(0.10, 0.10, 0.105) + vec3f(0.3) * step(0.5, tone);
      } else {
        // Brick, stucco or sheets, with a door.
        let pick = city_hash(seed, 39u, 7u);
        base = select(in.wall.rgb * bricks(p, w, seed), vec3f(0.40, 0.38, 0.34), pick > 0.6);
        if pick > 0.82 {
          base = vec3f(0.34, 0.36, 0.37) * (1.0 - 0.3 * lines(p.x, 0.3, 0.05, w.x));
        }
        if (in.key & 0x7ffu) == 0u {
          let door = band(p.x, 1.2, 2.15, w.x) * band(p.y, -0.1, 2.05, w.y);
          base = mix(base, mix(vec3f(0.10, 0.11, 0.12), vec3f(0.22, 0.06, 0.04), step(0.7, tone)), door);
          // Its lamp, and the light it throws down the wall.
          let from_lamp = length(vec2f(p.x - 1.68, (p.y - 2.3) * select(1.0, 0.55, p.y < 2.3)));
          let on = step(0.45, city_hash(seed, 40u, 7u)) * g.lamps * LAMP_LIGHT;
          material.emissive = vec3f(1.0, 0.74, 0.42) * on
            * (base * 0.9 * exp(-from_lamp * 1.5) + 2.5 * saturate((0.11 - from_lamp) / max(w.y, 0.02) + 0.5));
        } else if height > 3.4 {
          // Louvres of a machine room.
          let grille = covered(p.x / 5.0 + 0.5, w.x / 5.0, 0.55) * band(p.y, height * 0.35, height * 0.8, w.y);
          base = mix(base, vec3f(0.12) * (0.6 + 0.8 * covered(p.y / 0.2, w.y / 0.2, 0.5)), grille);
        }
      }
      base *= 0.7 + 0.45 * worn;
    }
    case 10u: {
      // Boards of cedar gone grey, held by iron hoops that lie closer further down.
      let grey = mix(vec3f(0.19, 0.115, 0.07), vec3f(0.24, 0.21, 0.18), tone);
      if top {
        base = grey * 0.55 * (0.8 + 0.4 * worn);
      } else {
        base = grey * (1.0 + 0.5 * sheets(p, vec2f(0.14, 50.0), seed, w)) * (1.0 - 0.5 * lines(p.x, 0.14, 0.012, w.x));
        base *= 0.65 + 0.6 * noise(vec2f(p.x * 2.2, p.y * 0.3));
        let hoop = lines(pow(max(p.y / height, 0.0), 0.7) * 8.0, 1.0, 0.13, w.y * 8.0 / height);
        base = mix(base, vec3f(0.05, 0.045, 0.04), hoop);
      }
      rough = 0.88;
    }
    case 11u: {
      base = mix(vec3f(0.46, 0.47, 0.46), vec3f(0.28, 0.30, 0.30), tone);
      if top {
        // A fan under its grille in the middle of every square metre or so.
        let q = (fract(p / 1.25 + 0.5) - 0.5) * 1.25;
        let r = length(q);
        let soft = max(w.x, w.y);
        let fades = 1.0 - smoothstep(0.25, 0.7, soft);
        let hole = saturate((0.46 - r) / max(soft, 0.01) + 0.5);
        let wires = lines(r, 0.075, 0.02, soft);
        base = mix(base * 0.75, mix(base, mix(vec3f(0.03), base * 0.8, wires * 0.6 + step(r, 0.1)), hole), fades);
      } else {
        let grille = covered(p.x / 1.1 + 0.5, w.x / 1.1, 0.84) * band(p.y, 0.2, height - 0.18, w.y);
        base = mix(base, base * (0.25 + 0.6 * covered(p.y / 0.07, w.y / 0.07, 0.5)), grille);
      }
      base = mix(base, vec3f(0.22, 0.11, 0.06), 0.45 * smoothstep(0.62, 0.9, worn) * tone);
      rough = 0.55;
    }
    case 12u: {
      base = vec3f(0.50, 0.52, 0.53) * (1.0 - 0.4 * lines(p.x, 1.2, 0.05, w.x)) * (0.8 + 0.3 * worn);
      rough = 0.42;
      metal = 0.7;
    }
    case 13u: {
      if top {
        // Wired glass, lit from below at night.
        let bars = lines(p.x, 0.6, 0.05, w.x);
        base = mix(vec3f(0.05, 0.06, 0.065), vec3f(0.25), bars);
        rough = mix(0.12, 0.6, bars);
        material.emissive = vec3f(1.0, 0.72, 0.42) * 0.5 * g.lamps * LAMP_LIGHT * step(0.55, tone) * (1.0 - bars);
        return Surface(base, 0.0, n, rough, vec3f(0.06), 1.0, 0.05, 0.0);
      }
      base = vec3f(0.24, 0.25, 0.25) * (0.8 + 0.3 * worn);
    }
    case 14u: {
      base = select(COLOURS[seed % 3u] * bricks(p, w, seed), vec3f(0.02), top && max(abs(p.x), abs(p.y)) < 0.24);
      base *= select(1.0, 0.45, !top && p.y > height - 0.22);
    }
    case 15u: {
      base = mix(vec3f(0.06, 0.055, 0.05), vec3f(0.15, 0.075, 0.045), smoothstep(0.45, 0.8, worn));
      rough = 0.7;
    }
    case 16u: {
      if top {
        base = mix(vec3f(0.04, 0.075, 0.02), vec3f(0.12, 0.14, 0.04), noise(p * 7.0)) * (0.5 + noise(p * 23.0));
        return Surface(base, 0.0, normalize(n + vec3f(noise(p * 9.0) - 0.5, 0.0, noise(p.yx * 9.0) - 0.5) * 1.2), 0.9, vec3f(0.04), 1.0, 0.05, 0.0);
      }
      base = mix(vec3f(0.24, 0.14, 0.08), vec3f(0.35, 0.34, 0.32), step(0.5, tone)) * (1.0 - 0.4 * lines(p.y, 0.15, 0.015, w.y));
    }
    default: {
      base = vec3f(0.17, 0.18, 0.18) * (0.8 + 0.3 * worn);
      if top {
        let mark = landing_mark(p, max(w.x, w.y));
        base = mix(base, vec3f(0.72, 0.70, 0.62), mark * (0.75 + 0.25 * worn));
        // Green lamps along its edge.
        let edge = vec2f(abs(p.x) - 6.85, abs(p.y) - 6.85);
        let spot = vec2f(max(edge.x, edge.y), (fract(select(p.y, p.x, edge.y > edge.x) / 2.28 + 0.5) - 0.5) * 2.28);
        material.emissive = vec3f(0.1, 1.0, 0.35) * 3.0 * g.lamps * saturate((0.10 - length(spot)) / max(w.x, 0.03) + 0.5);
      }
    }
  }
  return Surface(base, metal, n, rough, vec3f(0.04), 1.0, 0.05, 0.0);
}

// Snow that lies on whatever looks up; steep roofs lose it and the wind blows edges bare.
fn snowed(made: Surface, world: vec3f) -> Surface {
  if day.lying <= 0.0 {
    return made;
  }
  let drifts = 0.6 * noise(world.xz * 0.21) + 0.4 * noise(world.xz * 0.9 + 7.0);
  let lies = smoothstep(0.35, 0.65, day.lying * 1.6 - 0.35 + 0.5 * (drifts - 0.5)) * smoothstep(0.35, 0.7, made.normal.y);
  var out = made;
  out.base = mix(made.base, vec3f(0.8, 0.83, 0.88) * (0.88 + 0.12 * drifts), lies * 0.94);
  out.roughness = mix(made.roughness, 0.75, lies);
  return out;
}

// Everything but the fronts.
fn above(in: Varying, kind: u32, seed: u32, part: u32, w: vec2f) -> Surface {
  return snowed(bare(in, kind, seed, part, w), in.world);
}
fn bare(in: Varying, kind: u32, seed: u32, part: u32, w: vec2f) -> Surface {
  if part >= INNER {
    return parapet(in, kind, seed, part, w);
  }
  let turn = in.wall.w;
  let across = vec2f(cos(turn), sin(turn));
  let turned = mat2x2f(-across.y, across.x, across.x, across.y);
  let top = part == ROOF;
  let p = select(in.object.xy, turned * in.object.xy, top);
  let wide = select(w, vec2f(max(w.x, w.y)), top);
  if kind > 17u && kind < TOWN {
    return town_thing(in, kind, seed, part, p, wide);
  }
  if kind > GARAGE {
    return thing(in, kind, seed, top, p, wide);
  }
  if ((in.look >> 8u) & 15u) == 0u {
    return flat_roof(in, kind, seed, p, wide);
  }
  return pitched_roof(in, kind, seed);
}
