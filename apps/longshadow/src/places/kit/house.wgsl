// Walls, roofs, floors and fittings of the valley's cottages. Tints are multiplied by the material's colour:
// hue and tone vary around it, and 1 is the palest a thing gets.

/** Lower end of strip k of n, moved by up to jit/2 strips; wraps. */
fn h_edge(k: i32, n: i32, jit: f32, seed: u32) -> f32 {
  let r = rand4(wrap(vec2i(k, 0), vec2i(n, 1)), seed).x;
  return (f32(k) + jit * (r - 0.5)) / f32(n);
}

/** The strip that t lies in: x = index (wrapped), y = lower end, z = upper end. */
fn h_strip(t: f32, n: i32, jit: f32, seed: u32) -> vec3f {
  var k = i32(floor(t * f32(n)));
  if (t < h_edge(k, n, jit, seed)) {
    k -= 1;
  } else if (t >= h_edge(k + 1, n, jit, seed)) {
    k += 1;
  }
  return vec3f(f32(((k % n) + n) % n), h_edge(k, n, jit, seed), h_edge(k + 1, n, jit, seed));
}

/** Distance to a rounded box, negative inside. */
fn h_box(p: vec2f, half: vec2f, r: f32) -> f32 {
  let q = abs(p) - half + r;
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

/** Crust lichen: x = coverage, y = which kind, z = rim. */
fn h_lichen(uv: vec2f, per: i32, share: f32, seed: u32) -> vec3f {
  let rag = vec2f(fbm(uv, vec2i(per * 5), 3u, seed + 1u), fbm(uv, vec2i(per * 5), 3u, seed + 7u));
  let c = worley(uv + 0.6 * rag / f32(per), vec2i(per), seed);
  if (c.rand.z >= share) {
    return vec3f(0.0);
  }
  let r = 0.12 + 0.33 * c.rand.w;
  let crumb = 0.3 * noise(uv, vec2i(per * 17), seed + 13u);
  let l = c.f1 / r + crumb;
  return vec3f(1.0 - smoothstep(0.8, 1.05, l), c.rand.x, smoothstep(0.55, 0.85, l) * (1.0 - smoothstep(0.85, 1.05, l)));
}

/** A laid wall of fieldstone in lime mortar; `size` is the metres of one repeat. */
fn h_wall(uv: vec2f, px: f32, size: f32) -> Surf {
  let mm = size * 1000.0;
  // Beds are not level and no stone has straight sides.
  let w = uv + vec2f(
    0.009 * noise(uv, vec2i(11, 13), 500u) + 0.003 * noise(uv, vec2i(37), 501u),
    0.01 * noise(uv, vec2i(5, 4), 502u) + 0.005 * noise(uv, vec2i(17), 503u) + 0.002 * noise(uv, vec2i(53), 504u));
  let row = h_strip(w.y, 15, 0.62, 505u);
  let ri = i32(row.x);
  let shift = rand4(vec2i(ri, 3), 506u).x;
  let col = h_strip(w.x + shift, 9, 0.85, 507u + u32(ri));
  var lo = vec2f(col.y, row.y);
  var hi = vec2f(col.z, row.z);
  var key = vec2i(i32(col.x), ri);
  var p = vec2f(w.x + shift, w.y);
  // Some places in a course take two or three smaller stones.
  let split = rand4(key, 508u);
  if (split.x < 0.3) {
    let at = mix(lo.y, hi.y, 0.35 + 0.3 * split.y) + (p.x - 0.5 * (lo.x + hi.x)) * (split.z - 0.5) * 0.25;
    if (p.y < at) {
      hi.y = at;
      key += vec2i(31, 0);
    } else {
      lo.y = at;
      if (split.w < 0.5) {
        let mid = mix(lo.x, hi.x, 0.35 + 0.6 * split.w);
        if (p.x < mid) {
          hi.x = mid;
          key += vec2i(62, 0);
        } else {
          lo.x = mid;
          key += vec2i(93, 0);
        }
      }
    }
  }
  let a = rand4(key, 509u);
  let b = rand4(key, 510u);
  let c = rand4(key, 511u);
  let half = 0.5 * (hi - lo) * mm;
  let q = (p - 0.5 * (lo + hi)) * mm;
  let gap = 5.0 + 9.0 * a.x;
  let small = min(half.x, half.y);
  var d = h_box(q, half - gap, min(small * (0.35 + 0.55 * a.y), 75.0));
  // Knocked-off corners.
  let n1 = normalize(vec2f(select(-1.0, 1.0, b.x > 0.5), 0.6 + b.y));
  let n2 = normalize(vec2f(select(-1.0, 1.0, b.x <= 0.5), -0.6 - b.z));
  d = max(d, dot(q, n1) - dot(half, abs(n1)) * (0.74 + 0.25 * b.w));
  d = max(d, dot(q, n2) - dot(half, abs(n2)) * (0.76 + 0.3 * c.x));
  let rag = fbm(uv, vec2i(48), 3u, 512u);
  d += 17.0 * rag + 7.0 * noise(uv, vec2i(70), 513u);

  let grain = noise(uv, vec2i(420), 516u);
  let mid = fbm(uv, vec2i(26), 4u, 517u);
  let big = fbm(uv, vec2i(4), 3u, 521u);

  // Lime mortar, sandy, crumbled back further in places.
  let sand = worley(uv, vec2i(230), 524u);
  let crumb = fbm(uv, vec2i(34), 3u, 525u);
  var mortar = vec3f(0.96, 0.95, 0.9) * (0.84 + 0.2 * big + 0.16 * crumb + 0.1 * grain);
  mortar = mix(mortar, mortar * mix(vec3f(0.45, 0.4, 0.34), vec3f(1.2), sand.rand.x), step(sand.f1, 0.3) * 0.7);
  var relief = 9.0 * crumb + 1.8 * grain - 7.0 * smoothstep(0.05, 0.4, noise(uv, vec2i(13), 527u));
  var rough = 0.95;
  var occ = 0.9;
  var tint = mortar;

  // Small stones pushed into the wide joints.
  let pin = worley(uv + 0.004 * vec2f(mid, rag), vec2i(58), 528u);
  let pinR = 0.24 + 0.3 * pin.rand.w;
  let pinned = smoothstep(pinR, pinR - 0.12, pin.f1) * smoothstep(3.0, 10.0, d) * step(pin.rand.z, 0.85);
  if (pinned > 0.0) {
    tint = mix(tint, vec3f(0.74, 0.69, 0.6) * (0.6 + 0.6 * pin.rand.x + 0.3 * mid), pinned);
    relief += pinned * 13.0 * sqrt(max(1.0 - pin.f1 / pinR, 0.0) + 0.1);
  }

  let inside = cover(d, max(px, 4.0));
  if (inside > 0.0) {
    // Grey limestone, honey sandstone, now and then a rusty one.
    var hue = mix(vec3f(0.66, 0.68, 0.69), vec3f(0.78, 0.74, 0.66), c.y);
    if (c.z > 0.6) {
      hue = mix(vec3f(0.86, 0.7, 0.47), vec3f(0.74, 0.63, 0.47), c.y);
    }
    if (c.z > 0.91) {
      hue = vec3f(0.7, 0.46, 0.3);
    }
    let own = 0.66 + 0.55 * c.w * (0.5 + 0.5 * a.w) + 0.12 * a.z;
    // Bedding and patches inside the stone.
    let bed = noise(w + vec2f(0.0, (p.x - lo.x) * (b.y - 0.5) * 0.2), vec2i(9, 90), 529u);
    let patchy = fbm(uv + a.xy, vec2i(14), 4u, 530u);
    var stone = hue * own * (1.0 + 0.42 * patchy + 0.22 * mid + 0.1 * bed + 0.14 * grain);
    stone = mix(stone, stone * vec3f(1.12, 0.92, 0.7), smoothstep(0.05, 0.35, fbm(uv + b.xy, vec2i(9), 3u, 534u)) * 0.7);
    let pit = worley(uv + a.zw, vec2i(150), 537u);
    let holes = (1.0 - smoothstep(0.1, 0.32, pit.f1)) * step(pit.rand.z, 1.4 * max(patchy + 0.3 * mid, 0.0));
    stone *= 1.0 - 0.4 * holes;
    // The face: bulging, tilted, broken in flat planes.
    let edge = max(-d, 0.0);
    let dome = sqrt(clamp(edge / min(34.0, small), 0.0, 1.0));
    let face = q / half;
    let f1 = dot(face, vec2f(b.z - 0.5, b.w - 0.5)) * 22.0;
    let f2 = dot(face, vec2f(c.x - 0.5, a.z - 0.5)) * 30.0 + 5.0 * (c.y - 0.5);
    let broken = min(f1, f2 + 4.0);
    let ridge = abs(noise(uv + b.zw, vec2i(19, 27), 540u));
    // Flat breaks across the face.
    let facet = worley(uv + b.yz + 0.006 * vec2f(mid, rag), vec2i(24, 30), 541u);
    let plane = dot(facet.d, facet.rand.xy - 0.5) * 9.0;
    let h = dome * (22.0 + 12.0 * a.w + broken + plane) + 9.0 * patchy + 6.0 * mid + 1.6 * grain - 6.0 * ridge - 3.0 * holes;
    stone *= 1.0 + 0.1 * (facet.rand.z - 0.5);
    tint = mix(tint, stone, inside);
    relief = mix(relief, max(h, 2.0), inside);
    rough = mix(rough, 0.82 + 0.1 * patchy, inside);
    occ = mix(occ, 1.0 - 0.25 * holes, inside);
  }
  // Shade and dirt where stone meets mortar.
  let seam = 1.0 - smoothstep(0.0, 9.0, abs(d - 2.0));
  tint *= 1.0 - 0.22 * seam;
  occ -= 0.15 * seam;

  let moss = h_lichen(uv, 13, 0.4, 543u);
  var crust = vec3f(0.95, 0.96, 0.88);
  if (moss.y > 0.6) {
    crust = vec3f(0.9, 0.67, 0.22);
  } else if (moss.y < 0.25) {
    crust = vec3f(0.3, 0.32, 0.27);
  }
  tint = mix(tint, crust * (0.85 + 0.5 * grain + 0.3 * moss.z), moss.x * (0.55 + 0.25 * mid));
  rough = mix(rough, 0.95, moss.x);
  // Weather streaks.
  tint *= 1.0 - 0.14 * smoothstep(0.0, 0.5, noise(uv, vec2i(23, 3), 560u) + 0.5 * big);
  return Surf(tint, clamp(0.3 + relief / 60.0, 0.0, 1.0), relief, rough, occ);
}

fn paint_rubble(uv: vec2f, px: f32) -> Surf {
  return h_wall(uv, px, 2.4);
}

/** Old lime plaster; where it has fallen the wall shows. */
fn paint_plaster(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3), 5u, 600u);
  let mid = fbm(uv, vec2i(14), 4u, 606u);
  let grain = noise(uv, vec2i(440), 611u);
  let sand = worley(uv, vec2i(300), 612u);
  // Sweeps of the trowel, each at its own slant.
  let bend = vec2f(noise(uv, vec2i(4), 613u), noise(uv, vec2i(4), 614u));
  let sweep = noise(uv + 0.07 * bend, vec2i(7, 19), 615u) + 0.6 * noise(uv + 0.05 * bend.yx, vec2i(21, 8), 616u);
  let ridge = 1.0 - smoothstep(0.0, 0.18, abs(noise(uv + 0.09 * bend, vec2i(9, 13), 617u)));

  var tint = vec3f(0.9) * (1.0 + 0.1 * big + 0.09 * mid + 0.05 * grain + 0.03 * sweep);
  tint *= mix(vec3f(1.04, 0.98, 0.89), vec3f(0.95, 0.99, 1.02), clamp(0.5 + 2.2 * fbm(uv, vec2i(5), 4u, 618u), 0.0, 1.0));
  // Damp blotches with a browner rim.
  let damp = fbm(uv, vec2i(6), 5u, 624u);
  tint *= mix(vec3f(1.0), vec3f(0.86, 0.82, 0.74), smoothstep(0.08, 0.26, damp));
  tint *= 1.0 - 0.1 * (1.0 - smoothstep(0.0, 0.035, abs(damp - 0.1)));
  // Water that ran down.
  let x = vec2f(uv.x + 0.006 * noise(uv, vec2i(9, 30), 630u), uv.y);
  let streak = noise(x, vec2i(55, 3), 631u) + 0.7 * noise(x, vec2i(130, 5), 632u);
  let where_ = smoothstep(0.02, 0.45, fbm(uv, vec2i(5, 3), 3u, 633u));
  tint *= mix(vec3f(1.0), vec3f(0.7, 0.66, 0.57), smoothstep(-0.1, 1.0, streak) * where_);
  var relief = 2.6 * sweep + 0.35 * ridge + 5.0 * big + 1.4 * mid + 0.35 * grain + 0.5 * step(sand.f1, 0.25);
  var rough = 0.9;
  var occ = 1.0;

  // Hairline cracks that wander.
  let j = vec2f(fbm(uv, vec2i(19), 4u, 640u), fbm(uv, vec2i(19), 4u, 645u));
  let c = worley(uv + 0.05 * j, vec2i(5), 650u);
  let crack = cover((c.f2 - c.f1) * 300.0 - 1.6, px) * smoothstep(-0.02, 0.22, noise(uv, vec2i(8), 651u));
  tint *= 1.0 - 0.45 * crack;
  relief -= 2.0 * crack;
  occ -= 0.3 * crack;
  // Pinholes.
  let hole = (1.0 - smoothstep(0.1, 0.35, sand.f1)) * step(sand.rand.z, 0.04);
  tint *= 1.0 - 0.35 * hole;

  // Fallen patches, ragged edged.
  let jag = fbm(uv, vec2i(24), 4u, 660u);
  let lost = fbm(uv, vec2i(3), 4u, 665u) + 0.16 * jag - 0.23;
  let gone = smoothstep(0.0, 0.008, lost);
  // The lip of the coat is pale where it broke, and loose round about.
  let lip = smoothstep(-0.03, -0.004, lost) * (1.0 - gone);
  tint *= 1.0 + 0.09 * lip;
  relief += lip * (2.0 * jag * 4.0);
  var height = 0.85 + 0.1 * big;
  relief += 22.0;
  if (gone > 0.0) {
    let wall = h_wall(uv, px * 0.8, 3.0);
    // Old bedding mortar still clings to the stones.
    let cling = smoothstep(-0.1, 0.3, fbm(uv, vec2i(11), 4u, 670u) + 0.4 * (1.0 - smoothstep(0.0, 0.08, lost)));
    let under = mix(wall.tint * 0.93, vec3f(0.8, 0.74, 0.62) * (0.92 + 0.3 * mid + 0.2 * grain), 0.6 * cling);
    tint = mix(tint, under, gone);
    relief = mix(relief, 0.5 * wall.relief * (1.0 - 0.4 * cling) + 2.0 * grain, gone);
    rough = mix(rough, wall.rough, gone);
    occ = mix(occ, wall.occ * (0.72 + 0.28 * smoothstep(0.0, 0.04, lost)), gone);
    height = mix(height, 0.15 + 0.3 * wall.height, gone);
  }
  return Surf(tint, height, relief, rough, occ);
}

struct H_Wood {
  tone: f32,
  late: f32,   // the hard dark rings
  relief: f32,
  knot: f32,
}

/** Wood with the grain along u. `q` may be shifted freely by whole repeats. */
fn h_grain(uv: vec2f, rings: i32, seed: u32) -> H_Wood {
  var v = uv.y + 0.022 * noise(uv, vec2i(3, 4), seed) + 0.006 * noise(uv, vec2i(9, 13), seed + 1u);
  // Knots, which the grain flows around.
  let k = worley(uv, vec2i(3, 6), seed + 2u);
  var knot = 0.0;
  var halo = 0.0;
  if (k.rand.z < 0.3) {
    let d = k.d * vec2f(1.0 / 3.0, 1.0 / 6.0);
    let r = 0.012 + 0.018 * k.rand.w;
    let l = length(d * vec2f(0.55, 1.0));
    knot = 1.0 - smoothstep(0.7 * r, r, l + 0.004 * noise(uv, vec2i(60), seed + 3u));
    halo = exp(-l * l / (6.0 * r * r));
    v -= sign(d.y) * r * 1.1 * exp(-d.x * d.x / (10.0 * r * r)) * exp(-d.y * d.y / (8.0 * r * r));
  }
  let q = vec2f(uv.x, v);
  let wave = noise(q, vec2i(2, rings), seed + 4u) + 0.5 * noise(q, vec2i(4, rings * 2), seed + 5u);
  let ring = fract(v * f32(rings) + 1.4 * wave);
  let late = smoothstep(0.45, 0.8, ring) * (1.0 - smoothstep(0.88, 1.0, ring));
  let fibre = noise(q, vec2i(9, 190), seed + 6u) + 0.7 * noise(q, vec2i(23, 370), seed + 7u);
  let streak = noise(q, vec2i(3, 46), seed + 8u);
  let turn = sin(length(k.d * vec2f(1.0 / 3.0, 1.0 / 6.0) * vec2f(0.55, 1.0)) * 900.0);
  var tone = 1.0 - 0.24 * late + 0.17 * fibre + 0.17 * streak - 0.12 * halo;
  tone = mix(tone, 0.42 + 0.08 * turn, knot);
  return H_Wood(tone, late, 1.3 * late + 0.8 * fibre + 0.6 * streak + 1.5 * knot, knot);
}

/** Drying cracks along the grain, widest in the middle: coverage 0..1. */
fn h_checks(uv: vec2f, per: vec2i, widest: f32, size: f32, px: f32, seed: u32) -> f32 {
  let y = uv.y + 0.012 * noise(uv, vec2i(7, 5), seed) + 0.004 * noise(uv, vec2i(31, 17), seed + 1u);
  let p = vec2f(uv.x, y) * vec2f(per);
  let i = vec2i(floor(p));
  var k = 0.0;
  for (var oy = -1; oy <= 1; oy++) {
    for (var ox = -1; ox <= 1; ox++) {
      let n = i + vec2i(ox, oy);
      let r = rand4(wrap(n, per), seed + 2u);
      if (r.z > 0.65) {
        continue;
      }
      let d = p - vec2f(n) - r.xy;
      let t = d.x / (0.3 + 0.65 * r.w);
      if (abs(t) < 1.0) {
        let half = widest * (0.3 + r.z) * (1.0 - t * t);
        let mm = abs(d.y) * size * 1000.0 / f32(per.y);
        k = max(k, cover(mm - half, px));
      }
    }
  }
  return k;
}

/** Hewn oak, silvered where the weather reaches it. */
fn paint_timber(uv: vec2f, px: f32) -> Surf {
  let wood = h_grain(uv, 34, 700u);
  let big = fbm(uv, vec2i(3, 5), 4u, 710u);
  let mid = fbm(uv, vec2i(9, 40), 4u, 714u);
  // Strokes of the adze: shallow dishes side by side.
  let adze = worley(uv + 0.03 * vec2f(mid, big), vec2i(7, 9), 720u);
  let scoop = 4.5 * min(adze.f1 * adze.f1, 0.6) + dot(adze.d, adze.rand.xy - 0.5) * 1.5;
  let crack = max(h_checks(uv, vec2i(2, 7), 4.5, 1.2, px, 740u), h_checks(uv, vec2i(4, 19), 1.4, 1.2, px, 750u));
  let silver = smoothstep(-0.2, 0.25, big + 0.6 * mid);
  let brown = vec3f(0.82, 0.62, 0.42) * (0.7 + 0.45 * (wood.tone - 0.6));
  let grey = vec3f(0.86, 0.85, 0.82) * (0.8 + 0.7 * (wood.tone - 0.85));
  var tint = mix(brown, grey, silver) * wood.tone * (1.0 + 0.22 * mid + 0.1 * (adze.rand.z - 0.5));
  tint *= mix(vec3f(1.0), vec3f(0.55, 0.42, 0.32), wood.knot);
  tint *= 1.0 - 0.8 * crack;
  let relief = wood.relief * (1.0 + silver) + scoop + 3.0 * big - 7.0 * crack;
  return Surf(tint, 0.5, relief, 0.68 + 0.2 * silver - 0.06 * wood.late, 1.0 - 0.55 * crack);
}

/** Boards of a door or a floor, eight to the repeat. */
fn paint_planks(uv: vec2f, px: f32) -> Surf {
  var ends = array<f32, 9>(0.0, 200.0, 370.0, 610.0, 755.0, 980.0, 1165.0, 1425.0, 1600.0);
  let y = fract(uv.y + 0.0015 * noise(uv, vec2i(5, 8), 800u)) * 1600.0;
  var i = 0;
  while (i < 7 && y >= ends[i + 1]) {
    i++;
  }
  let own = rand4(vec2i(i, 1), 801u);
  let more = rand4(vec2i(i, 2), 802u);
  let wide = ends[i + 1] - ends[i];
  let t = y - ends[i];
  let wood = h_grain(vec2f(uv.x + own.x, uv.y + own.y), 40, 810u);
  let big = fbm(uv, vec2i(4, 9), 4u, 820u);
  let mid = fbm(uv, vec2i(12, 45), 3u, 824u);
  let crack = h_checks(uv, vec2i(3, 19), 1.8, 1.6, px, 830u);
  let edge = min(t, wide - t) + 1.2 * noise(uv, vec2i(40, 8), 840u);
  let gap = cover(edge - 1.5 - 3.0 * more.x * more.x, px);

  let worn = clamp(0.4 + 1.8 * big + more.y - 0.5, 0.0, 1.0);
  var tint = mix(vec3f(0.9, 0.7, 0.5), vec3f(0.84, 0.82, 0.78), worn);
  tint *= (0.62 + 0.5 * own.z) * wood.tone * (1.0 + 0.22 * mid);
  tint *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 22.0, edge));
  var relief = 1.2 * wood.relief + (own.w - 0.5) * 5.0 + (more.z - 0.5) * 3.0 * (t / wide - 0.5)
    - 3.0 * (1.0 - smoothstep(0.0, 9.0, edge)) - 3.0 * crack;
  var rough = 0.72 + 0.12 * worn;
  var occ = 1.0 - 0.4 * crack;
  tint *= 1.0 - 0.65 * crack;
  // Marks of the saw across the boards.
  let saw = noise(uv + vec2f(0.012 * uv.y, 0.0), vec2i(150, 7), 845u) * smoothstep(-0.1, 0.4, mid + big);
  tint *= 1.0 + 0.09 * saw;
  relief += 0.5 * saw;

  // Nails, two to a board at each batten, with rust bled below.
  for (var k = 0; k < 4; k++) {
    let at = select(0.02, 0.5, k >= 2);
    let r = rand4(vec2i(i, k), 850u);
    let d = vec2f(torus(vec2f(uv.x - at - 0.006 * (r.x - 0.5), 0.0)).x * 1600.0,
      t - wide * select(0.24, 0.76, (k & 1) == 1) - 8.0 * (r.y - 0.5));
    let l = length(d);
    let head = cover(l - 9.0 - 2.0 * r.z, px);
    let rust = (1.0 - smoothstep(8.0, 24.0, length(d * vec2f(0.6, 1.0)) + 9.0 * mid));
    tint *= mix(vec3f(1.0), vec3f(0.7, 0.45, 0.3), 0.7 * rust);
    tint = mix(tint, vec3f(0.3, 0.24, 0.22) * (1.0 + 0.6 * noise(uv, vec2i(300), 851u)), head);
    relief += head * (2.5 - l * l / 40.0);
    rough = mix(rough, 0.5, head);
  }
  tint = mix(tint, vec3f(0.07, 0.055, 0.04), gap);
  relief -= 12.0 * gap;
  occ -= 0.55 * gap;
  return Surf(tint, 0.5 - 0.4 * gap, relief, rough, occ);
}

/**
 * One coat of reeds, `n` columns across: x = height 0..1 (below 0 none), y = tone, z = which hue,
 * w = across the stalk.
 */
fn h_reeds(uv: vec2f, n: i32, rows: i32, halfW: f32, seed: u32) -> vec4f {
  let p = uv * vec2f(f32(n), f32(rows));
  var best = vec4f(-1.0, 0.0, 0.0, 0.0);
  let i = i32(floor(p.x));
  for (var x = -1; x <= 1; x++) {
    let col = i + x;
    let shift = rand4(wrap(vec2i(col, 0), vec2i(n, 1)), seed).x;
    let y = p.y + shift;
    let j = i32(floor(y));
    let cell = wrap(vec2i(col, j), vec2i(n, rows));
    let r = rand4(cell, seed + 1u);
    let q = rand4(cell, seed + 2u);
    let f = fract(y);
    let dx = (p.x - f32(col) - r.x - (f - 0.5) * (r.y - 0.5) * 1.6) / (halfW * (0.6 + 0.8 * r.z));
    if (abs(dx) < 1.0 - 0.7 * smoothstep(0.75, 1.0, abs(2.0 * f - 1.0))) {
      // The lower end of a stalk stands out from the coat.
      let h = sqrt(1.0 - dx * dx) * 0.35 + 0.45 * (1.0 - f) + 0.2 * q.x;
      if (h > best.x) {
        best = vec4f(h, q.y, q.z, dx);
      }
    }
  }
  return best;
}

/** Water reed, laid butts down, a new course every 30 cm. */
fn paint_thatch(uv: vec2f, px: f32) -> Surf {
  let sway = 0.012 * noise(uv, vec2i(9, 5), 900u) + 0.004 * noise(uv, vec2i(31, 11), 901u);
  let q = vec2f(uv.x + sway, uv.y);
  let tuft = noise(q, vec2i(34, 4), 902u);
  // Where the courses end, ragged from tuft to tuft.
  let ragged = 0.2 * noise(q, vec2i(26, 6), 903u) + 0.14 * noise(q, vec2i(90, 6), 904u) + 0.1 * noise(q, vec2i(230, 6), 905u);
  let step_ = fract(uv.y * 6.0 + ragged + 0.12 * noise(uv, vec2i(4, 6), 906u));

  var reed = h_reeds(q, 190, 9, 0.75, 910u);
  let second = h_reeds(q + vec2f(0.0137, 0.031), 145, 7, 0.7, 920u);
  if (second.x - 0.08 > reed.x) {
    reed = second;
  }
  let third = h_reeds(q + vec2f(0.0071, 0.093), 110, 11, 0.55, 930u);
  if (third.x - 0.14 > reed.x) {
    reed = third;
  }
  let lit = max(reed.x, 0.0);
  let big = fbm(uv, vec2i(3), 4u, 940u);
  let mid = fbm(q, vec2i(22, 9), 3u, 944u);
  let fine = noise(q, vec2i(420, 40), 947u);

  var straw = mix(vec3f(0.95, 0.83, 0.58), vec3f(0.72, 0.69, 0.62), clamp(0.5 + 2.4 * big + reed.z - 0.5, 0.0, 1.0));
  straw *= 0.55 + 0.6 * reed.y + 0.18 * fine;
  straw = mix(straw, vec3f(0.3, 0.24, 0.16), step(reed.z, 0.07));
  if (reed.x < 0.0) {
    straw = vec3f(0.24, 0.19, 0.12) * (1.0 + fine);
  }
  var tint = straw * (0.62 + 0.42 * lit) * (1.0 + 0.3 * tuft + 0.2 * mid);
  // Under the butts of the course above it is dark, the butts themselves are weathered dark too.
  let under = smoothstep(0.66, 1.0, step_);
  let butts = 1.0 - smoothstep(0.0, 0.14, step_);
  tint *= 1.0 - 0.12 * under;
  tint *= 1.0 - butts * (0.3 - 0.5 * fine - 0.3 * reed.y);
  var relief = 9.0 * lit + 13.0 * (1.0 - step_) * smoothstep(0.0, 0.05, step_) + 6.0 * tuft + 5.0 * mid;
  var occ = clamp(0.55 + 0.55 * lit + 0.2 * tuft, 0.3, 1.0) * (1.0 - 0.3 * under);

  let moss = smoothstep(0.1, 0.32, fbm(uv, vec2i(5), 4u, 950u) + 0.12 * fine + 0.2 * (under - 0.4) - 0.04);
  let cushion = 0.6 * noise(uv, vec2i(230), 955u) + 0.6 * noise(uv, vec2i(90), 956u);
  tint = mix(tint, vec3f(0.34, 0.42, 0.14) * (0.75 + 0.6 * cushion + 0.3 * lit), moss * clamp(0.35 + 1.1 * cushion, 0.0, 0.85));
  relief += 1.2 * moss * cushion;
  return Surf(tint, clamp(relief / 35.0, 0.0, 1.0), relief, 0.82 + 0.1 * moss, occ);
}

struct H_Slate {
  edge: f32,   // lower edge at this u, in rows
  id: vec2i,
  side: f32,   // to the nearest side gap, mm
  u: f32,      // across the slate, -1..1
}

fn h_slate(uv: vec2f, row: i32) -> H_Slate {
  let r = ((row % 10) + 10) % 10;
  let x = uv.x + 0.055 * f32(r & 1) + 0.018 * rand4(vec2i(r, 0), 960u).x
    + 0.003 * noise(uv, vec2i(9, 30), 961u);
  let col = h_strip(x, 9, 0.5, 962u + u32(r));
  let id = vec2i(i32(col.x), r);
  let own = rand4(id, 975u);
  let u = 2.0 * (x - col.y) / (col.z - col.y) - 1.0;
  let side = min(x - col.y, col.z - x) * 2000.0;
  // Dressed with a hammer: a slanted, chipped edge with worn corners.
  let chip = 0.1 * noise(uv, vec2i(37, 10), 976u) + 0.022 * noise(uv, vec2i(130, 10), 977u);
  let corner = 0.14 * smoothstep(0.55, 1.0, abs(u)) * select(own.y, own.z, u > 0.0);
  let edge = f32(row) + 0.3 * (own.x - 0.5) + 0.12 * u * (own.w - 0.5) + chip + corner;
  return H_Slate(edge, id, side, u);
}

/** Stone slates, ten rows to the repeat, each over the one below. */
fn paint_slate(uv: vec2f, px: f32) -> Surf {
  let y = uv.y * 10.0;
  var row = i32(floor(y)) + 1;
  var s = h_slate(uv, row);
  var above = 9.0;
  if (y < s.edge) {
    above = s.edge - y;
    row -= 1;
    s = h_slate(uv, row);
    if (y < s.edge) {
      above = s.edge - y;
      row -= 1;
      s = h_slate(uv, row);
    }
  }
  let a = rand4(s.id, 980u);
  let b = rand4(s.id, 981u);
  let big = fbm(uv, vec2i(4), 4u, 982u);
  let flake = fbm(uv + a.xy, vec2i(16, 22), 4u, 986u);
  let grain = noise(uv, vec2i(380), 990u);
  let up = clamp(y - s.edge, 0.0, 1.3);

  var hue = mix(vec3f(0.62, 0.68, 0.78), vec3f(0.74, 0.72, 0.7), a.x);
  if (a.y > 0.7) {
    hue = mix(vec3f(0.8, 0.66, 0.5), vec3f(0.66, 0.68, 0.6), a.z);
  }
  var tint = hue * (0.62 + 0.55 * a.w) * (1.0 + 0.4 * flake + 0.14 * grain + 0.2 * big);
  // Layers of the stone split off in steps.
  let layer = noise(uv + b.xy, vec2i(7, 11), 991u) * 2.0;
  let split = floor(layer) + smoothstep(0.85, 1.0, fract(layer));
  tint *= 1.0 + 0.025 * split;
  // Wet dirt stays under the edge above, and the worn edge is pale.
  tint *= 1.0 - 0.18 * smoothstep(0.55, 1.0, up);
  tint *= 1.0 + 0.22 * (1.0 - smoothstep(0.02, 0.09, up));
  var relief = 12.0 * (1.0 - min(up, 1.0)) + 3.0 + (b.z - 0.5) * 5.0 + (b.w - 0.5) * 4.0 * s.u
    + 2.0 * flake + 1.4 * split + 0.4 * grain;
  var occ = 1.0;
  var rough = 0.6 + 0.2 * a.z + 0.15 * flake;

  let gap = cover(s.side - 2.0 - 3.0 * b.x, px);
  tint *= 1.0 - 0.72 * gap;
  relief -= 8.0 * gap;
  occ -= 0.45 * gap;
  // The dark line under the edge of the slate above.
  let shade = 1.0 - smoothstep(0.015, 0.14, above);
  tint *= 1.0 - 0.62 * shade;
  occ -= 0.4 * shade;

  let lichen = h_lichen(uv, 9, 0.75, 995u);
  var crust = vec3f(0.92, 0.95, 0.84);
  if (lichen.y > 0.72) {
    crust = vec3f(0.85, 0.66, 0.24);
  }
  let cover_ = lichen.x * clamp(0.45 + lichen.z + 1.4 * noise(uv, vec2i(90), 999u), 0.0, 0.9);
  tint = mix(tint, crust * (0.85 + 0.4 * grain), cover_);
  relief += 0.8 * cover_;
  rough = mix(rough, 0.95, cover_);
  return Surf(tint, clamp(relief / 22.0, 0.0, 1.0), relief, rough, occ);
}

/** Flagstones of many sizes, worn smooth where people walk. */
fn paint_floor(uv: vec2f, px: f32) -> Surf {
  let w = uv + vec2f(
    0.006 * noise(uv, vec2i(7, 9), 1000u) + 0.0015 * noise(uv, vec2i(41), 1001u),
    0.006 * noise(uv, vec2i(9, 7), 1002u) + 0.0015 * noise(uv, vec2i(41), 1003u));
  let row = h_strip(w.y, 5, 0.55, 1004u);
  let ri = i32(row.x);
  let x = w.x + rand4(vec2i(ri, 0), 1005u).x;
  let col = h_strip(x, 4, 0.75, 1006u + u32(ri));
  var lo = vec2f(col.y, row.y);
  var hi = vec2f(col.z, row.z);
  var key = vec2i(i32(col.x), ri);
  let p = vec2f(x, w.y);
  let split = rand4(key, 1012u);
  if (split.x < 0.45) {
    let at = mix(lo.y, hi.y, 0.4 + 0.2 * split.y);
    if (p.y < at) {
      hi.y = at;
      key += vec2i(11, 0);
    } else {
      lo.y = at;
      if (split.z < 0.5) {
        let mid = mix(lo.x, hi.x, 0.35 + 0.6 * split.z);
        if (p.x < mid) {
          hi.x = mid;
          key += vec2i(22, 0);
        } else {
          lo.x = mid;
          key += vec2i(33, 0);
        }
      }
    }
  }
  let a = rand4(key, 1013u);
  let b = rand4(key, 1014u);
  let half = 0.5 * (hi - lo) * 2500.0;
  let q = (p - 0.5 * (lo + hi)) * 2500.0;
  var d = h_box(q, half - 4.0 - 4.0 * a.x, 14.0 + 30.0 * a.y);
  let n = normalize(vec2f(select(-1.0, 1.0, b.x > 0.5), select(-1.0, 1.0, b.y > 0.5)));
  d = max(d, dot(q, n) - dot(half, abs(n)) + 90.0 * b.z * b.z);
  d += 14.0 * fbm(uv, vec2i(36), 3u, 1015u);

  let big = fbm(uv, vec2i(4), 4u, 1020u);
  let patchy = fbm(uv + a.xy, vec2i(13), 4u, 1024u);
  let mid = fbm(uv, vec2i(48), 3u, 1028u);
  let grain = noise(uv, vec2i(460), 1032u);
  let inner = 1.0 - smoothstep(0.2, 1.0, length(q / half) + 0.6 * patchy);
  let polish = inner * smoothstep(-0.35, 0.3, big + 0.3 * b.w);

  var hue = mix(vec3f(0.78, 0.79, 0.8), vec3f(0.9, 0.8, 0.64), a.z);
  if (b.w > 0.85) {
    hue = vec3f(0.78, 0.62, 0.48);
  }
  var tint = hue * (0.66 + 0.44 * a.w) * (1.0 + 0.36 * patchy + 0.16 * mid + 0.12 * grain * (1.0 - polish));
  let pit = worley(uv, vec2i(120), 1033u);
  let holes = (1.0 - smoothstep(0.12, 0.4, pit.f1)) * step(pit.rand.z, 0.5 * max(patchy + 0.2 * mid, 0.0)) * (1.0 - 0.7 * polish);
  tint *= 1.0 - 0.3 * holes;
  tint *= 1.0 + 0.14 * polish;
  let split_ = worley(uv + 0.03 * vec2f(patchy, mid), vec2i(4), 1036u);
  let crack = cover((split_.f2 - split_.f1) * 312.0 - 2.0, px) * smoothstep(0.08, 0.25, noise(uv, vec2i(6), 1037u));
  tint *= 1.0 - 0.4 * crack;
  let fracture = h_lichen(uv, 7, 0.35, 1040u);
  tint *= 1.0 - 0.14 * fracture.x;
  // Grime gathers along the edges.
  tint *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 45.0 + 60.0 * max(patchy, 0.0), -d));
  let edge = smoothstep(0.0, 16.0, -d);
  var relief = 6.0 * sqrt(edge) + (b.x - 0.5) * 4.0 + dot(q / half, vec2f(b.y - 0.5, b.z - 0.5)) * 4.0
    + (1.0 - 0.75 * polish) * (4.0 * patchy + 2.0 * mid + 0.5 * grain) - 2.0 * holes - 2.0 * crack;
  var rough = mix(0.86, 0.38, polish) + 0.08 * mid;
  var occ = 1.0 - 0.15 * holes;

  let joint = cover(d, max(px, 6.0));
  let gap = 1.0 - joint;
  let soil = worley(uv, vec2i(200), 1045u);
  let dirt = vec3f(0.34, 0.27, 0.18) * (0.8 + 0.6 * big + 0.3 * grain + 0.6 * soil.rand.x * step(soil.f1, 0.4));
  tint = mix(tint, dirt, gap);
  relief = mix(relief, -2.0 + 2.0 * grain + 2.0 * mid, gap);
  rough = mix(rough, 0.97, gap);
  occ -= 0.3 * gap;
  return Surf(tint, clamp(0.2 + relief / 14.0, 0.0, 1.0), relief, rough, occ);
}

/** Forged iron: hammered flats, rust in the hollows. */
fn paint_iron(uv: vec2f, px: f32) -> Surf {
  let bend = 0.012 * vec2f(noise(uv, vec2i(13), 1100u), noise(uv, vec2i(13), 1101u));
  let c = worley(uv + bend, vec2i(11), 1102u);
  let c2 = worley(uv - bend, vec2i(19), 1103u);
  let dent = min(c.f1 * c.f1, 0.6 * c2.f1 * c2.f1 + 0.1);
  let big = fbm(uv, vec2i(4), 4u, 1104u);
  let mid = fbm(uv, vec2i(19), 4u, 1108u);
  let grain = noise(uv, vec2i(230), 1112u);
  let scale = fbm(uv, vec2i(60), 3u, 1113u);
  let pit = worley(uv, vec2i(70), 1116u);
  let hole = (1.0 - smoothstep(0.15, 0.55, pit.f1)) * step(pit.rand.z, 1.3 * max(mid + 0.3 * big, 0.0));
  let hollow = 1.0 - smoothstep(0.0, 0.3, dent);
  let rust = smoothstep(-0.05, 0.4, big + 0.6 * mid + 0.2 * scale + 0.12 * hollow - 0.12);
  let rubbed = smoothstep(0.25, 0.55, dent) * (1.0 - rust);

  var tint = vec3f(0.46, 0.47, 0.5) * (1.0 + 0.25 * scale + 0.15 * grain + 0.3 * big + 0.35 * rubbed);
  let orange = mix(vec3f(0.55, 0.27, 0.13), vec3f(1.0, 0.55, 0.23), clamp(0.5 + 1.5 * scale + 0.4 * grain, 0.0, 1.0));
  tint = mix(tint, orange, max(rust * (0.75 + 0.25 * grain), 0.7 * hole));
  let relief = 4.5 * dent + 0.35 * scale + 0.1 * grain - 0.6 * hole + rust * 0.3 * (grain + scale);
  let rough = mix(0.42 + 0.1 * mid - 0.1 * rubbed, 0.9, rust);
  return Surf(tint, 0.5, relief, rough, 1.0 - 0.3 * hole);
}

/** Willow: rods woven over and under upright stakes. */
fn paint_wicker(uv: vec2f, px: f32) -> Surf {
  const STAKES = 10.0;
  const RODS = 36.0;
  let y = uv.y * RODS + 0.3 * noise(uv, vec2i(20, 36), 1200u) + 0.12 * noise(uv, vec2i(7, 9), 1201u);
  let sx = uv.x * STAKES + 0.07 * noise(uv, vec2i(10, 14), 1202u);
  let stake = i32(floor(sx));
  let across = (fract(sx) - 0.5) / 0.19;
  let j = i32(floor(y));
  var best = -1.0;
  var tint = vec3f(0.14, 0.1, 0.06);
  // A rod bulges over its neighbours' rows where it rides on a stake.
  for (var o = -1; o <= 1; o++) {
    let k = j + o;
    let row = ((k % 36) + 36) % 36;
    let own = rand4(vec2i(row, 0), 1203u);
    let wave = cos((sx - 0.5) * 3.14159265) * select(-1.0, 1.0, (row & 1) == 0);
    let t = (y - f32(k) - 0.5 - 0.1 * wave) / (0.55 + 0.14 * own.x);
    if (abs(t) < 1.0) {
      let h = sqrt(1.0 - t * t) * 2.6 + 3.2 * (0.5 + 0.5 * wave) + own.y * 0.8;
      if (h > best) {
        best = h;
        let grain = noise(uv, vec2i(40, 290), 1204u);
        let mottle = noise(uv + own.zw, vec2i(30, 72), 1205u);
        var hue = mix(vec3f(0.94, 0.8, 0.54), vec3f(0.79, 0.58, 0.36), own.z);
        if (own.w > 0.82) {
          hue = vec3f(0.6, 0.43, 0.28);
        }
        tint = hue * (0.85 + 0.22 * grain + 0.3 * mottle) * (0.6 + 0.4 * sqrt(1.0 - t * t))
          * (0.74 + 0.26 * (0.5 + 0.5 * wave));
        // Buds left on the rod.
        let bud = worley(uv, vec2i(26, 36), 1206u);
        tint *= 1.0 - 0.45 * (1.0 - smoothstep(0.08, 0.2, bud.f1)) * step(bud.rand.z, 0.3);
      }
    }
  }
  // Stakes show where the rod passes behind them.
  if (abs(across) < 1.0) {
    let h = sqrt(1.0 - across * across) * 3.0 + 1.6;
    if (h > best) {
      let own = rand4(wrap(vec2i(stake, 1), vec2i(10, 2)), 1207u);
      best = h;
      tint = vec3f(0.78, 0.6, 0.38) * (0.75 + 0.35 * own.x + 0.25 * noise(uv, vec2i(180, 14), 1208u))
        * (0.55 + 0.45 * sqrt(1.0 - across * across));
    }
  }
  let dirt = fbm(uv, vec2i(3), 4u, 1209u);
  tint *= 1.0 + 0.35 * dirt;
  let occ = clamp(0.35 + best / 7.0, 0.3, 1.0);
  return Surf(tint, clamp(best / 7.0, 0.0, 1.0), max(best, 0.0) * 1.5, 0.55 - 0.1 * dirt, occ);
}

/** Beech bark: smooth and grey, with fine cracks that run up it and pale crusts of lichen. */
fn paint_beech(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3, 2), 4u, 1300u);
  let mid = fbm(uv, vec2i(12, 5), 4u, 1304u);
  let grain = noise(uv, vec2i(300, 200), 1308u);
  // Cracks: long upwards, narrow across, and only here and there.
  let w = uv + vec2f(0.012 * noise(uv, vec2i(9, 7), 1309u) + 0.004 * noise(uv, vec2i(31, 23), 1310u), 0.0);
  let line = 1.0 - smoothstep(0.0, 0.09, abs(noise(w, vec2i(46, 5), 1311u)));
  let crack = line * smoothstep(0.02, 0.35, noise(uv, vec2i(11, 4), 1312u));
  // Faint folds across.
  let fold = noise(w + vec2f(0.0, 0.01 * mid), vec2i(5, 70), 1313u) * smoothstep(0.0, 0.4, noise(uv, vec2i(7, 9), 1314u));
  var tint = vec3f(0.92) * (1.0 + 0.3 * big + 0.18 * mid + 0.07 * grain + 0.06 * fold);
  tint *= mix(vec3f(1.05, 1.0, 0.92), vec3f(0.92, 0.98, 1.0), clamp(0.5 + 2.0 * mid, 0.0, 1.0));
  let crust = smoothstep(0.08, 0.2, fbm(uv, vec2i(7, 6), 4u, 1315u) + 0.08 * grain);
  tint = mix(tint, vec3f(1.22, 1.25, 1.12) * (1.0 + 0.12 * grain), 0.6 * crust);
  let green = smoothstep(0.1, 0.35, fbm(uv, vec2i(4, 3), 4u, 1319u));
  tint = mix(tint, vec3f(0.62, 0.72, 0.42), 0.45 * green);
  tint *= 1.0 - 0.5 * crack;
  let relief = 7.0 * big + 2.0 * mid + 0.3 * grain + 0.9 * fold - 3.5 * crack;
  return Surf(tint, 0.5, relief, 0.82 + 0.1 * crust, 1.0 - 0.3 * crack);
}

/** Cushions of moss; in brown, crumbs of earth. */
fn paint_moss(uv: vec2f, px: f32) -> Surf {
  let c = worley(uv + 0.02 * vec2f(noise(uv, vec2i(9), 1400u), noise(uv, vec2i(9), 1401u)), vec2i(14), 1402u);
  let fine = worley(uv, vec2i(90), 1403u);
  let big = fbm(uv, vec2i(3), 4u, 1404u);
  let grain = noise(uv, vec2i(260), 1408u);
  let dome = 1.0 - clamp(c.f1 * c.f1 * 1.4, 0.0, 1.0);
  var tint = vec3f(0.95) * (0.86 + 0.18 * dome + 0.3 * big + 0.14 * grain + 0.1 * (0.5 - fine.f1));
  tint *= mix(vec3f(1.25, 1.1, 0.7), vec3f(0.85, 1.0, 0.95), clamp(0.5 + 2.0 * big + c.rand.x - 0.5, 0.0, 1.0));
  let relief = 6.0 * dome + 2.5 * (1.0 - fine.f1) + 1.2 * grain + 9.0 * big;
  return Surf(tint, clamp(0.3 + 0.5 * dome, 0.0, 1.0), relief, 0.95, 0.85 + 0.15 * dome);
}
