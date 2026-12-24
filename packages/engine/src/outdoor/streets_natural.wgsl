// The land itself, where a world is no New York (`Terrain.streets.natural`): meadows, fields, woods, rock and shores by cover,
// slope and height, with water that gets deep slowly. After streets_paint.wgsl; takes the place of `fs_page`.
@group(0) @binding(3) var bed_map: texture_2d<f32>; // metres over the water, below 0 under it

// Height and its slopes along x and z, along curves through all samples.
fn bed_at(p: vec2f) -> vec3f {
  let side = i32(textureDimensions(bed_map).x);
  let step = 2.0 * HALF / f32(side - 1);
  let q = (p + HALF) / step;
  let i = vec2i(floor(q));
  let f = fract(q);
  let a = 0.5 * f * (f * (2.0 - f) - 1.0);
  let b = 0.5 * (f * f * (3.0 * f - 5.0) + 2.0);
  let c = 0.5 * f * (f * (4.0 - 3.0 * f) + 1.0);
  let d = 0.5 * f * f * (f - 1.0);
  let da = 0.5 * (f * (4.0 - 3.0 * f) - 1.0);
  let db = 0.5 * f * (9.0 * f - 10.0);
  let dc = 0.5 * (f * (8.0 - 9.0 * f) + 1.0);
  let dd = 0.5 * f * (3.0 * f - 2.0);
  let wx = vec4f(a.x, b.x, c.x, d.x);
  let wy = vec4f(a.y, b.y, c.y, d.y);
  let sx = vec4f(da.x, db.x, dc.x, dd.x);
  let sy = vec4f(da.y, db.y, dc.y, dd.y);
  var out = vec3f(0.0);
  for (var y = 0; y < 4; y++) {
    var row = vec4f(0.0);
    for (var x = 0; x < 4; x++) {
      row[x] = textureLoad(bed_map, clamp(i + vec2i(x, y) - 1, vec2i(0), vec2i(side - 1)), 0).r;
    }
    let along = dot(row, wx);
    out += vec3f(along * wy[y], dot(row, sx) * wy[y] / step, along * sy[y] / step);
  }
  return out;
}

struct Site {
  p: vec2f,
  height: f32,
  slope: f32,
  damp: f32, // 0..1: low and near the water
}

fn meadow(s: Site) -> vec3f {
  let p = s.p;
  // Dry and lush in patches of several sizes, stretched the way the grass was mown or grazed.
  let wide = 0.6 * noise(p / 460.0 + 3.0) + 0.4 * noise(p / 173.0 + 8.0);
  let mid = grain(p * vec2f(1.0, 0.55), 58.0);
  let small = grains(p, 9.0);
  let tufts = grains(p + 31.0, 1.3);
  let dry = smoothstep(0.38, 0.72, 0.55 * wide + 0.3 * mid + 0.15 * small - 0.35 * s.damp + 0.25 * s.slope);
  var c = mix(vec3f(0.05, 0.088, 0.02), vec3f(0.125, 0.125, 0.045), dry);
  c = mix(c, vec3f(0.042, 0.09, 0.028), 0.5 * smoothstep(0.55, 0.8, noise(p / 91.0 + 40.0)));
  // Flowers: white and yellow in some meadows, seen as a breath of colour.
  let bloom = smoothstep(0.6, 0.85, noise(p / 137.0 + 77.0)) * smoothstep(0.4, 0.75, grains(p + 90.0, 4.0));
  c = mix(c, vec3f(0.19, 0.17, 0.07), 0.3 * bloom);
  if spot.texel < 0.2 {
    let dot_ = step(0.975, hash2(vec2i(floor(p * 9.0)))) * bloom;
    c = mix(c, vec3f(0.6, 0.57, 0.4), 0.7 * dot_);
  }
  // Paths that feet and hooves have made.
  if spot.texel < 2.5 {
    let bent = p + 26.0 * vec2f(noise(p / 60.0), noise(p / 60.0 + 9.0));
    let trail = 1.0 - smoothstep(0.35, 0.8 + 0.6 * spot.texel, abs(noise(bent / 260.0 + 5.0) - 0.5) * 260.0 / 1.9);
    c = mix(c, earth(p) * 1.15, trail * 0.55 * (1.0 - smoothstep(1.0, 2.5, spot.texel)));
  }
  return c * (0.72 + 0.34 * small + 0.3 * tufts);
}

fn canopy(s: Site) -> vec3f {
  let p = s.p;
  let kinds = 0.5 * noise(p / 240.0 + 11.0) + 0.5 * grain(p, 39.0);
  let leaf = mix(vec3f(0.026, 0.047, 0.013), vec3f(0.05, 0.068, 0.018), smoothstep(0.35, 0.7, kinds));
  let dark = mix(leaf, vec3f(0.014, 0.03, 0.015), smoothstep(0.5, 0.75, noise(p / 330.0 + 60.0) + 0.0009 * s.height));
  let crown = grain(p, 8.5);
  let far = dark * (0.35 + 0.95 * crown + 0.4 * grain(p, 3.1));
  // Up close one looks through the crowns: needles, moss and brown leaves.
  let floor_ = mix(vec3f(0.062, 0.043, 0.025), vec3f(0.035, 0.052, 0.018), smoothstep(0.4, 0.65, grains(p, 6.0)))
    * (0.55 + 0.6 * grains(p, 0.9));
  return mix(floor_, far, smoothstep(0.12, 0.8, spot.texel));
}

fn stone(s: Site) -> vec3f {
  let p = s.p;
  // Beds of rock run level around a hill; cracks cross them.
  let bed = s.height / 5.5 + 1.1 * noise(p / 70.0) + 0.3 * grains(p, 9.0);
  let band = mix(0.5, noise(vec2f(bed, p.x * 0.004)), 1.0 - smoothstep(0.5, 3.0, spot.texel * max(s.slope, 0.1)));
  let warm = noise(p / 210.0 + 20.0);
  var c = mix(vec3f(0.15, 0.145, 0.14), vec3f(0.215, 0.185, 0.145), warm);
  c *= 0.55 + 0.5 * band + 0.45 * grains(p, 4.0);
  let crack = abs(grain(p + 5.0 * vec2f(grain(p, 7.0), grain(p + 9.0, 7.0)), 6.0) - 0.5);
  c *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.07, crack)) * (1.0 - smoothstep(0.4, 1.6, spot.texel));
  // Lichen and grass hold on where it is not too steep.
  let green = smoothstep(0.55, 0.75, grains(p + 60.0, 13.0) + 0.35 * (0.75 - s.slope));
  return mix(c, vec3f(0.07, 0.083, 0.032), 0.7 * green);
}

fn heath(s: Site) -> vec3f {
  let p = s.p;
  let bush = smoothstep(0.42, 0.62, grains(p, 21.0));
  let blooming = smoothstep(0.55, 0.8, noise(p / 190.0 + 14.0));
  let shrub = mix(vec3f(0.055, 0.052, 0.024), vec3f(0.1, 0.055, 0.062), 0.65 * blooming);
  var c = mix(vec3f(0.12, 0.11, 0.05), shrub, bush) * (0.62 + 0.45 * grains(p, 2.7) + 0.35 * grains(p, 60.0));
  let boulder = smoothstep(0.76, 0.8, grain(p, 5.0)) * (1.0 - smoothstep(1.0, 2.5, spot.texel));
  return mix(c, vec3f(0.2, 0.19, 0.175) * (0.6 + 0.6 * grains(p, 1.1)), boulder);
}

// Fields: the land is cut into quarters of some 600 m that lie each their own way, these into strips, those into pieces.
fn tilled(s: Site) -> vec3f {
  let p = s.p + 30.0 * (vec2f(noise(s.p / 310.0), noise(s.p / 310.0 + 5.0)) - 0.5);
  let size = 620.0;
  let i = vec2i(floor(p / size));
  var near = 1e9;
  var next = 1e9;
  var own = vec2i(0);
  for (var k = 0; k < 9; k++) {
    let c = i + vec2i(k % 3, k / 3) - 1;
    let at = (vec2f(c) + 0.15 + 0.7 * vec2f(hash2(c), hash2(c + 91))) * size;
    let d = distance(p, at);
    if d < near {
      next = near;
      near = d;
      own = c;
    } else {
      next = min(next, d);
    }
  }
  let turn = 3.14159 * hash2(own + 17);
  let axis = vec2f(cos(turn), sin(turn));
  let q = vec2f(dot(p, axis), dot(p, vec2f(-axis.y, axis.x)));
  let wide = mix(58.0, 150.0, hash2(own + 33));
  let strip = floor(q.y / wide);
  let lane = vec2i(i32(strip), own.x * 31 + own.y);
  let long = mix(170.0, 420.0, hash2(lane));
  let along = q.x / long + hash2(lane + 7);
  let piece = vec2i(i32(floor(along)), lane.x * 57 + lane.y);
  let crop = hash2(piece);
  let tone = hash2(piece + 5);
  // Metres to the nearest edge, of the piece and of the quarter.
  let e = min((0.5 - abs(fract(q.y / wide) - 0.5)) * wide, (0.5 - abs(fract(along) - 0.5)) * long);
  let border = 0.5 * (next - near);

  let row = lines(q.y, 1.6, 0.7);
  let tram = max(lines(q.y - 1.0, 18.0, 0.5), lines(q.y + 1.0, 18.0, 0.5));
  let uneven = 0.75 + 0.25 * grains(p, 5.0) + 0.3 * grains(p, 47.0);
  var c: vec3f;
  if crop < 0.26 { // pasture
    c = meadow(s) * mix(0.9, 1.12, tone);
  } else if crop < 0.5 { // young corn
    c = mix(vec3f(0.055, 0.1, 0.022), vec3f(0.075, 0.115, 0.03), tone) * uneven * (0.9 + 0.2 * row);
  } else if crop < 0.72 { // ripe
    c = mix(vec3f(0.27, 0.205, 0.085), vec3f(0.33, 0.265, 0.13), tone) * uneven * (0.92 + 0.12 * row);
  } else if crop < 0.8 { // rape in bloom
    c = vec3f(0.36, 0.32, 0.03) * uneven;
  } else if crop < 0.92 { // ploughed
    c = mix(vec3f(0.095, 0.068, 0.045), vec3f(0.15, 0.115, 0.08), tone) * uneven * (0.75 + 0.5 * row);
  } else { // mown
    c = vec3f(0.115, 0.135, 0.05) * uneven * (0.85 + 0.3 * smoothstep(-0.3, 0.3, sin(q.y * 0.52)));
  }
  if crop >= 0.26 && crop < 0.92 {
    c *= 1.0 - 0.25 * tram;
  }
  let ragged = 1.5 * grain(p, 6.0);
  // A strip of grass, often a hedge, and between the quarters a track.
  let verge = 1.0 - smoothstep(1.0, 1.6 + 0.7 * spot.texel, e - ragged);
  c = mix(c, vec3f(0.06, 0.078, 0.025), verge * 0.85);
  let hedge = step(0.45, hash2(lane + 3)) * (1.0 - smoothstep(1.4, 2.0 + 0.6 * spot.texel, e - ragged));
  c = mix(c, vec3f(0.022, 0.036, 0.012) * (0.5 + grains(p, 3.0)), hedge * 0.9);
  let track = 1.0 - smoothstep(1.6, 2.2 + 0.6 * spot.texel, border);
  c = mix(c, vec3f(0.23, 0.19, 0.135) * (0.7 + 0.5 * grains(p, 3.0)), track * 0.8);
  return c;
}

fn strand(s: Site) -> vec3f {
  let ripple = 0.5 + 0.5 * sin(dot(s.p, vec2f(5.1, 2.3)) + 5.0 * noise(s.p * 0.7));
  let fine = mix(0.5, ripple, 1.0 - smoothstep(0.08, 0.3, spot.texel));
  let c = mix(vec3f(0.42, 0.345, 0.235), vec3f(0.5, 0.43, 0.315), grains(s.p, 23.0));
  // Seaweed and wood in a line that the highest waves have left.
  let wrack = (1.0 - smoothstep(0.0, 0.09, abs(s.height - 0.75 - 0.25 * noise(s.p / 13.0)))) * smoothstep(0.45, 0.7, grains(s.p, 2.0));
  return mix(c * (0.82 + 0.2 * grains(s.p, 1.1) + 0.12 * fine), vec3f(0.08, 0.06, 0.035), 0.7 * wrack);
}

fn reeds(s: Site) -> vec3f {
  let dry = smoothstep(0.35, 0.62, grains(s.p, 17.0));
  let c = mix(vec3f(0.045, 0.058, 0.02), vec3f(0.16, 0.135, 0.06), dry);
  let stalks = mix(0.5, noise(s.p * vec2f(6.0, 2.2)), 1.0 - smoothstep(0.08, 0.35, spot.texel));
  return c * (0.55 + 0.5 * stalks + 0.4 * grains(s.p, 3.0));
}

// Colour, and how rough and soft it is. 1 soft: crowns of trees, which shade each other from afar (streets.wgsl); 0.7: rock.
fn ground_of(kind: u32, s: Site) -> array<vec3f, 2> {
  switch kind {
    case 3u: { return array(canopy(s), vec3f(0.97, 1.0, 1.0)); }
    case 4u: { return array(strand(s), vec3f(0.92, 0.85, 1.0)); }
    case 8u: { return array(reeds(s), vec3f(0.9, 0.93, 1.0)); }
    case 11u: { return array(stone(s), vec3f(0.88, 0.7, 1.0)); }
    case 18u: { return array(tilled(s), vec3f(0.95, 0.93, 1.0)); }
    case 19u: { return array(heath(s), vec3f(0.95, 0.93, 1.0)); }
    case 0u, 2u: { return array(meadow(s), vec3f(0.95, 0.93, 1.0)); }
    default: {
      let one = cover_look(kind, s.p, 0u);
      return array(one.look.rgb * one.look.rgb, one.more.rgb);
    }
  }
}

struct Mixed {
  colour: vec3f,
  more: vec3f, // rough, soft, open
  water: f32,
}
fn natural_at(p: vec2f) -> Mixed {
  let bed = bed_at(p);
  let slope = length(bed.yz);
  // Shores fray by a hand's breadth of height.
  let level = bed.x + 0.16 * (grains(p, 5.0) - 0.5) + 0.1 * (grain(p, 21.0) - 0.5);
  let edge = 0.5 * max(slope, 0.01) * spot.texel + 0.012;
  let water = 1.0 - smoothstep(-edge, edge, level);
  var land = Mixed(vec3f(0.0), vec3f(0.0), 0.0);
  if water < 1.0 {
    var s = Site(p, bed.x, slope, 1.0 - smoothstep(0.6, 9.0, bed.x));
    // The map's squares of 4 m, looked at from a place that is off by a few metres.
    let off = (vec2f(grains(p, 13.0), grains(p + 57.0, 13.0)) - 0.5) * 13.0
      + (vec2f(grain(p, 1.7), grain(p + 23.0, 1.7)) - 0.5) * 2.4;
    let q = (p + off + HALF) / COVER_STEP;
    let i = vec2i(floor(q));
    let f = smoothstep(vec2f(0.15), vec2f(0.85), fract(q));
    var w = vec4f((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
    var kinds = vec4u(0u);
    for (var k = 0; k < 4; k++) {
      var kind = area_at(i + vec2i(k & 1, k >> 1u));
      if kind == 1u { // the map's water ends a little elsewhere
        kind = 2u;
      }
      kinds[k] = kind;
    }
    var colour = vec3f(0.0);
    var more = vec3f(0.0);
    for (var k = 0; k < 4; k++) {
      var share = w[k];
      if share <= 0.0 {
        continue;
      }
      for (var n = k + 1; n < 4; n++) {
        if kinds[n] == kinds[k] {
          share += w[n];
          w[n] = 0.0;
        }
      }
      let one = ground_of(kinds[k], s);
      colour += share * one[0];
      more += share * one[1];
    }
    // Steep land is rock and scree, whatever the map says.
    let bare = smoothstep(0.62, 0.86, slope + 0.35 * (grains(p, 15.0) - 0.5));
    if bare > 0.0 {
      colour = mix(colour, stone(s), bare);
      more = mix(more, vec3f(0.88, 0.7, 1.0), bare);
    }
    // Mud, pebbles and wet grass along the water.
    let beach = 1.0 - smoothstep(0.1, 0.55 + 0.5 * noise(p / 37.0), bed.x);
    let pebbles = mix(vec3f(0.12, 0.1, 0.072), vec3f(0.2, 0.18, 0.15), grains(p, 0.7)) * (0.55 + 0.6 * grains(p, 3.0));
    let firm = 1.0 - smoothstep(0.86, 0.9, more.y); // sand and rock stay what they are
    colour = mix(colour, pebbles, beach * 0.8 * (1.0 - firm));
    let wet = 1.0 - smoothstep(0.02, 0.4, bed.x);
    colour *= 1.0 - 0.45 * wet;
    more.x = mix(more.x, 0.45, wet);
    land = Mixed(colour, more, 0.0);
  }
  if water <= 0.0 {
    return land;
  }
  // What one sees in the water: its bed, greener and darker with every metre.
  let deep = max(-bed.x, 0.0);
  let silt = grains(p, 420.0);
  let ground = mix(vec3f(0.17, 0.15, 0.095), vec3f(0.1, 0.1, 0.05), smoothstep(0.35, 0.7, grains(p, 11.0))) * (0.7 + 0.5 * grains(p, 2.3));
  let gone = mix(vec3f(0.01, 0.028, 0.027), vec3f(0.024, 0.038, 0.026), silt);
  let seen = mix(gone, ground * exp(-deep * vec3f(0.95, 0.42, 0.6)), exp(-0.38 * deep));
  // How near the land is, 0..1 over 12 m, stands for roughness there.
  let near = saturate(1.0 - deep / max(slope, 0.02) / 12.0) * 0.8;
  land.colour = mix(land.colour, seen, water);
  land.more = mix(land.more, vec3f(near, 0.0, 1.0), water);
  land.water = water;
  return land;
}

@fragment
fn fs_natural(in: Flat) -> Paint {
  // Coarse pages look at several places in each texel.
  let n = select(2, 1, spot.texel < 3.0);
  var sum = Mixed(vec3f(0.0), vec3f(0.0), 0.0);
  for (var k = 0; k < n * n; k++) {
    let at = (vec2f(vec2i(k % n, k / n)) + 0.5) / f32(n) - 0.5;
    let one = natural_at(in.p + at * spot.texel);
    sum.colour += one.colour;
    sum.more += one.more;
    sum.water += one.water;
  }
  let part = 1.0 / f32(n * n);
  return Paint(vec4f(sqrt(max(sum.colour * part, vec3f(0.0))), sum.water * part), vec4f(sum.more * part, 0.0));
}
