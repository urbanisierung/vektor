// Stone, metal, wood, frost and rubble of the eastern places. Tints are linear albedo.

/** 1 inside a line of half width `w` around d = 0. */
fn ru_line(d: f32, w: f32) -> f32 {
  return 1.0 - smoothstep(0.4 * w, w, abs(d));
}

fn ru_warp(uv: vec2f, per: i32, amount: f32, seed: u32) -> vec2f {
  return uv + amount * vec2f(fbm(uv, vec2i(per), 2u, seed), fbm(uv, vec2i(per), 2u, seed + 7u));
}

/** Weathered alpine limestone: beds, fractured blocks, water streaks, lichen. */
fn paint_r_crag(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3), 4u, 1000u);
  let mid = fbm(uv, vec2i(13), 4u, 1004u);
  let fine = fbm(uv, vec2i(60), 2u, 1008u);
  let q = ru_warp(uv, 4, 0.05, 1010u);

  // Beds of uneven thickness; each stands out or back and has an undercut lower edge.
  let by = q.y * 9.0 + 0.9 * noise(vec2f(q.x, q.y), vec2i(2, 5), 1020u);
  let bed = i32(floor(by));
  let f = fract(by);
  let own = rand4(wrap(vec2i(bed, 0), vec2i(9, 1)), 1021u);
  let under = (rand4(wrap(vec2i(bed, 1), vec2i(9, 1)), 1021u).x - own.x);
  let seam = (1.0 - smoothstep(0.0, 0.07, min(f, 1.0 - f))) * smoothstep(-0.1, 0.3, noise(q, vec2i(5, 9), 1022u));

  // Blocks broken along joints: each face tilted its own way.
  let k = ru_warp(uv, 9, 0.022, 1024u);
  let block = worley(k, vec2i(8, 4), 1030u);
  let face = dot(block.d, block.rand.zw - 0.5);
  let crack = (1.0 - smoothstep(0.0, 0.02 + 0.09 * max(mid + 0.2, 0.0), block.f2 - block.f1)) *
    smoothstep(0.14, 0.45, noise(uv, vec2i(6), 1032u));
  // Sharp little ridges where rain has etched the lime.
  let karren = abs(noise(q, vec2i(37, 17), 1033u)) + 0.5 * abs(noise(q, vec2i(79, 43), 1035u));
  let chipped = worley(ru_warp(uv, 23, 0.012, 1034u), vec2i(23, 19), 1036u);
  let chip = step(chipped.rand.z, 0.22) * (1.0 - smoothstep(0.15, 0.6, chipped.f1));
  let chipFace = dot(chipped.d, chipped.rand.xy - 0.5);
  let hair = ru_line(noise(k, vec2i(17, 9), 1040u), 0.035) * smoothstep(0.05, 0.4, noise(uv, vec2i(8), 1041u));

  let relief = 38.0 * (own.x - 0.5) + 16.0 * (f - 0.5) * under + 100.0 * face + 50.0 * big + 16.0 * mid + 20.0 * karren + 2.5 * fine
    - 22.0 * seam - 18.0 * crack - 8.0 * hair - 14.0 * chip * (0.5 + chipFace);

  var c = mix(vec3f(0.37, 0.355, 0.325), vec3f(0.43, 0.425, 0.405), clamp(0.5 + 1.6 * big, 0.0, 1.0));
  c = mix(c, vec3f(0.44, 0.38, 0.29), 0.7 * smoothstep(0.55, 0.9, own.y));
  c *= 0.9 + 0.2 * own.z + 0.14 * (block.rand.x - 0.5) + 0.3 * mid + 0.18 * fine;
  c = mix(c, vec3f(0.47, 0.45, 0.41), 0.4 * chip);
  c *= 0.82 + 0.5 * karren;

  // Water: long dark tongues with pale lime beside them, starting below the ledges.
  let w = vec2f(uv.x + 0.012 * noise(uv, vec2i(7, 11), 1050u) + 0.004 * mid, uv.y);
  let thin = noise(w, vec2i(46, 2), 1051u) + 0.6 * noise(w, vec2i(110, 5), 1052u);
  let wide = noise(w, vec2i(13, 2), 1053u) + 0.5 * noise(w, vec2i(29, 3), 1054u);
  let reach = smoothstep(-0.45, 0.35, noise(uv, vec2i(5, 3), 1055u) + 0.35 * (f - 0.5));
  let dark = smoothstep(0.02, 0.5, wide + 0.35 * thin) * reach;
  let pale = smoothstep(0.12, 0.6, -wide + 0.3 * thin) * reach;
  c = mix(c, c * vec3f(0.27, 0.27, 0.29), 0.9 * dark);
  c = mix(c, vec3f(0.56, 0.54, 0.49), 0.7 * pale);

  let ragged = 0.3 * noise(uv, vec2i(48), 1060u) + 0.2 * noise(uv, vec2i(120), 1061u);
  let green = smoothstep(0.24, 0.34, fbm(uv, vec2i(8), 4u, 1062u) + ragged);
  let orange = smoothstep(0.34, 0.42, fbm(uv, vec2i(10), 4u, 1070u) + ragged);
  let crust = 0.5 + noise(uv, vec2i(170), 1063u);
  c = mix(c, mix(vec3f(0.17, 0.19, 0.135), vec3f(0.33, 0.35, 0.28), crust), 0.85 * green);
  c = mix(c, mix(vec3f(0.36, 0.13, 0.02), vec3f(0.55, 0.28, 0.045), crust), 0.92 * orange);

  // Shade and dirt gather under the ledge above.
  c *= 1.0 - 0.22 * smoothstep(0.55, 1.0, f) * smoothstep(-0.2, 0.3, mid + big);
  c *= 1.0 - 0.45 * max(crack, seam) - 0.18 * hair;
  return Surf(c, 0.5 + 0.5 * big, relief, 0.82 - 0.15 * dark, 1.0 - 0.35 * max(crack, seam));
}

/** Old hand-dressed blocks in eight courses with thin eroded joints. */
fn paint_r_ashlar(uv: vec2f, px: f32) -> Surf {
  let wob = vec2f(fbm(uv, vec2i(21), 3u, 1100u), fbm(uv, vec2i(21), 3u, 1104u));
  let m = uv * 4000.0 + wob * 16.0; // mm
  let row = i32(floor(m.y / 500.0));
  let course = ((row % 8) + 8) % 8;
  let y = m.y - f32(row) * 500.0;
  let cr = rand4(vec2i(course, 7), 1110u);
  let n = 3 + i32(cr.x * 2.99);
  let len = 4000.0 / f32(n);
  let p = m.x / len + cr.y;
  var i = i32(floor(p));
  let cut = (rand4(vec2i(((i % n) + n) % n, course), 1111u).x - 0.5) * 0.55;
  let next = (rand4(vec2i((((i + 1) % n) + n) % n, course), 1111u).x - 0.5) * 0.55;
  if (p - f32(i) < cut) {
    i -= 1;
  } else if (p - f32(i) - 1.0 >= next) {
    i += 1;
  }
  let id = vec2i(((i % n) + n) % n, course);
  let left = f32(i) + (rand4(id, 1111u).x - 0.5) * 0.55;
  let right = f32(i + 1) + (rand4(vec2i((id.x + 1) % n, course), 1111u).x - 0.5) * 0.55;
  let e = min(min(p - left, right - p) * len, min(y, 500.0 - y));

  let own = rand4(id, 1112u);
  let more = rand4(id, 1113u);
  let big = fbm(uv, vec2i(3), 4u, 1120u);
  let mid = fbm(uv, vec2i(15), 4u, 1124u);
  let grain = noise(uv, vec2i(190), 1128u);

  let half = 5.0 + 4.0 * max(noise(uv, vec2i(31), 1129u) + 0.3, 0.0);
  let joint = cover(e - half, px);
  let arris = smoothstep(half, half + 18.0 + 45.0 * clamp(0.5 + 1.5 * mid, 0.0, 1.0), e);
  let knock = smoothstep(0.2, 0.45, noise(uv, vec2i(44), 1130u)) * (1.0 - smoothstep(10.0, 70.0, e));

  // Punched by a pick, in slanting rows.
  let dent = worley(uv + 0.002 * wob, vec2i(95, 85), 1140u);
  let pick = (1.0 - smoothstep(0.1, 0.55, dent.f1)) * step(dent.rand.z, 0.55) * arris;

  let tilt = (more.x - 0.5) * ((p - left) / (right - left) - 0.5) + (more.y - 0.5) * (y / 500.0 - 0.5);
  var relief = 7.0 * arris + 8.0 * tilt + 5.0 * mid + 7.0 * big + 1.2 * grain - 3.0 * pick - 4.0 * knock;
  relief = mix(relief, -1.0 + 2.0 * grain, joint);

  var c = mix(vec3f(0.33, 0.315, 0.285), vec3f(0.45, 0.43, 0.38), own.x);
  c = mix(c, vec3f(0.42, 0.34, 0.23), 0.7 * smoothstep(0.6, 0.95, own.y));
  c = mix(c, vec3f(0.29, 0.305, 0.31), 0.7 * smoothstep(0.65, 0.95, own.z));
  c *= 1.0 + 0.3 * big + 0.28 * mid + 0.16 * grain;
  c *= 1.0 - 0.14 * pick;
  c = mix(c, vec3f(0.46, 0.43, 0.37), 0.5 * knock);

  // Dirt washed out of the joint above.
  let w = vec2f(uv.x + 0.004 * mid, uv.y);
  let drip = noise(w, vec2i(70, 3), 1150u) + 0.6 * noise(w, vec2i(160, 8), 1151u);
  let fall = 1.0 - smoothstep(20.0, 110.0 + 330.0 * max(noise(w, vec2i(23, 2), 1152u) + 0.3, 0.0), 500.0 - y);
  let stain = smoothstep(-0.1, 0.55, drip) * fall;
  c *= mix(vec3f(1.0), vec3f(0.56, 0.54, 0.5), stain * smoothstep(-0.15, 0.3, big + own.w - 0.5));
  let lichen = smoothstep(0.3, 0.42, fbm(uv, vec2i(11), 4u, 1160u) + 0.3 * grain);
  c = mix(c, vec3f(0.24, 0.26, 0.2), 0.7 * lichen);

  let mortar = vec3f(0.3, 0.27, 0.22) * (0.8 + 0.5 * grain + 0.6 * mid);
  c = mix(c, mortar * (0.55 + 0.45 * smoothstep(0.0, half, e)), joint);
  return Surf(c, 0.6 - 0.4 * joint, relief, 0.8 + 0.12 * joint, 1.0 - 0.3 * joint);
}

/** Worn flagstones with moss in the joints. */
fn paint_r_paving(uv: vec2f, px: f32) -> Surf {
  let q = ru_warp(uv, 11, 0.018, 1200u);
  let st = worley(q, vec2i(5), 1210u);
  let big = fbm(uv, vec2i(3), 4u, 1220u);
  let mid = fbm(uv, vec2i(14), 4u, 1224u);
  let grain = noise(uv, vec2i(200), 1228u);
  let e = (st.f2 - st.f1) * 300.0 + 9.0 * noise(uv, vec2i(48), 1230u) + 4.0 * grain; // mm from the middle of the joint
  let half = 9.0 + 14.0 * max(noise(uv, vec2i(8), 1231u) + 0.25, 0.0);
  let joint = cover(e - half, px);
  let round = smoothstep(half, half + 55.0, e);
  let split = worley(q + 0.02 * vec2f(mid, -mid), vec2i(4), 1240u);
  let crack = cover((split.f2 - split.f1) * 375.0 - 3.0, px) * smoothstep(0.05, 0.3, noise(uv, vec2i(5), 1241u));
  let worn = smoothstep(-0.2, 0.4, big + 0.3 - st.f1);

  var c = mix(vec3f(0.27, 0.262, 0.245), vec3f(0.42, 0.4, 0.36), st.rand.z);
  c = mix(c, vec3f(0.37, 0.31, 0.23), 0.6 * smoothstep(0.6, 1.0, st.rand.w));
  c *= 1.0 + 0.3 * big + 0.34 * mid + 0.2 * grain + 0.12 * worn;
  c *= mix(0.72, 1.0, round) * (1.0 - 0.5 * crack);
  let speck = smoothstep(0.3, 0.55, noise(uv, vec2i(90), 1250u) + fbm(uv, vec2i(9), 3u, 1251u));
  c = mix(c, vec3f(0.47, 0.47, 0.4), 0.3 * speck);

  let clump = noise(uv, vec2i(110), 1260u) * 0.6 + noise(uv, vec2i(220), 1261u) * 0.4;
  let patchy = fbm(uv, vec2i(6), 4u, 1262u);
  let moss = smoothstep(-0.05, 0.15, patchy + 0.5 * clump) * cover(e - half - 34.0 * max(patchy + 0.1, 0.0) - 14.0 * clump, px);
  let soil = vec3f(0.11, 0.088, 0.062) * (1.0 + 0.9 * grain + 0.8 * clump);
  c = mix(c, soil, joint);
  let green = mix(vec3f(0.035, 0.065, 0.012), vec3f(0.17, 0.21, 0.045), clamp(0.5 + clump + mid, 0.0, 1.0));
  c = mix(c, green, moss);

  let stone = round * 9.0 + dot(st.d, st.rand.xy - 0.5) * 7.0 + 3.0 * mid + 4.0 * big + 0.8 * grain * (1.0 - 0.6 * worn)
    - 3.0 * crack;
  let relief = mix(stone, -1.0 + 1.5 * grain, joint) + moss * (4.0 + 4.0 * clump);
  return Surf(c, 0.7 * round, relief, mix(0.78 - 0.22 * worn, 0.95, max(joint, moss)), 1.0 - 0.25 * joint * (1.0 - moss));
}

/** Red sandstone: thin wavy strata of different hardness, wind pits, salt. */
fn paint_r_red(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3), 4u, 1300u);
  let mid = fbm(uv, vec2i(16), 4u, 1304u);
  let grain = noise(uv, vec2i(220), 1308u);
  let q = vec2f(uv.x, uv.y + 0.05 * fbm(uv, vec2i(3), 3u, 1310u) + 0.008 * noise(uv, vec2i(14), 1313u));
  let wide = noise(q, vec2i(1, 11), 1320u) + 0.45 * noise(q, vec2i(2, 29), 1321u);
  let thin = noise(q, vec2i(3, 67), 1322u) + 0.5 * noise(q, vec2i(5, 140), 1323u);
  let hard = smoothstep(-0.12, 0.12, wide + 0.25 * thin);
  let ledge = smoothstep(-0.3, 0.3, thin);

  let holes = worley(ru_warp(uv, 30, 0.008, 1330u), vec2i(58, 80), 1340u);
  let where_ = smoothstep(-0.05, 0.35, fbm(uv, vec2i(7), 3u, 1341u) + 0.3 * (0.5 - hard));
  let r = 0.25 + 0.5 * holes.rand.z;
  let pit = (1.0 - smoothstep(0.4 * r, r, holes.f1)) * step(holes.rand.w, where_);
  let hollow = worley(ru_warp(uv, 12, 0.015, 1350u), vec2i(14, 24), 1352u);
  let cave = (1.0 - smoothstep(0.2, 0.6, hollow.f1)) * step(hollow.rand.z, 0.55 * where_);
  let crack = ru_line(noise(ru_warp(uv, 8, 0.03, 1355u), vec2i(7, 3), 1356u), 0.025) *
    smoothstep(0.15, 0.4, noise(uv, vec2i(5), 1357u));

  var c = vec3f(0.36, 0.16, 0.09);
  c = mix(c, vec3f(0.22, 0.078, 0.052), smoothstep(0.05, 0.5, -wide));
  c = mix(c, vec3f(0.5, 0.27, 0.14), smoothstep(0.1, 0.55, wide));
  c *= 1.0 + 0.38 * thin + 0.3 * mid + 0.25 * big + 0.28 * grain;
  let salt = smoothstep(0.02, 0.4, fbm(uv, vec2i(6), 4u, 1360u) + 0.25 * (0.5 - hard) + 0.12 * grain);
  c = mix(c, vec3f(0.62, 0.5, 0.41), 0.75 * salt * (0.6 + 0.4 * noise(uv, vec2i(130), 1361u)));
  c *= (1.0 - 0.3 * pit - 0.3 * cave) * (1.0 - 0.45 * crack);

  let relief = 17.0 * hard + 6.0 * ledge + 14.0 * big + 6.0 * mid + 1.2 * grain - 9.0 * pit - 22.0 * cave - 8.0 * crack;
  return Surf(c, 0.5 + 0.5 * big, relief, 0.86 - 0.06 * hard, 1.0 - 0.25 * pit - 0.3 * cave);
}

/** Cast bronze gone green, rubbed brown where it is touched. */
fn paint_r_bronze(uv: vec2f, px: f32) -> Surf {
  let q = ru_warp(uv, 7, 0.035, 1400u);
  let big = fbm(q, vec2i(3), 5u, 1410u);
  let mid = fbm(q, vec2i(14), 4u, 1416u);
  let grain = noise(uv, vec2i(180), 1420u);
  let pits = worley(q, vec2i(110), 1430u);
  let pit = (1.0 - smoothstep(0.1, 0.45, pits.f1)) * step(pits.rand.z, 0.18);
  let high = big + 0.45 * mid + 0.12 * grain;
  let rubbed = smoothstep(0.0, 0.3, high);
  let powder = smoothstep(0.05, 0.4, fbm(q, vec2i(9), 4u, 1440u) - 0.6 * high);

  var c = vec3f(0.11, 0.19, 0.145) * (1.0 + 0.5 * mid + 0.15 * grain);
  c = mix(c, vec3f(0.18, 0.31, 0.25), 0.75 * powder);
  c = mix(c, vec3f(0.055, 0.075, 0.055), 0.7 * smoothstep(0.1, 0.45, fbm(uv, vec2i(6), 4u, 1446u)));
  let metal = mix(vec3f(0.12, 0.075, 0.042), vec3f(0.3, 0.19, 0.09), smoothstep(0.1, 0.45, high));
  c = mix(c, metal * (1.0 + 0.3 * noise(uv, vec2i(24), 1450u)), rubbed);
  let w = vec2f(uv.x + 0.01 * noise(uv, vec2i(8, 6), 1451u), uv.y);
  let run = smoothstep(0.2, 0.65, noise(w, vec2i(38, 2), 1452u) + 0.6 * noise(w, vec2i(90, 3), 1453u)) *
    smoothstep(-0.3, 0.3, noise(uv, vec2i(5, 3), 1454u));
  c = mix(c, vec3f(0.2, 0.33, 0.27), 0.65 * run * (1.0 - 0.5 * rubbed));
  c *= 1.0 - 0.45 * pit;
  c += vec3f(0.22, 0.15, 0.06) * scratches(uv, 24, 0.5, px, 1.5, 1460u) * rubbed * 0.5;

  let relief = 0.7 * big + 0.3 * mid + 0.12 * grain - 0.4 * pit + 0.25 * powder;
  return Surf(c, 0.5 + 0.5 * big, relief, mix(0.74 + 0.12 * powder, 0.36 + 0.12 * mid, rubbed), 1.0 - 0.2 * pit);
}

/** Bleached structural timber, grain along u. */
fn paint_r_oldwood(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3), 4u, 1500u);
  var q = vec2f(uv.x, uv.y + 0.01 * noise(uv, vec2i(2, 3), 1510u) + 0.002 * noise(uv, vec2i(7, 9), 1511u));

  // Knots push the grain aside.
  var knot = 0.0;
  var rings = 0.0;
  for (var i = 0; i < 2; i++) {
    let k = rand4(vec2i(i, 5), 1520u);
    let d = torus(uv - k.xy) * vec2f(0.55, 1.0);
    let l = length(d);
    let size = 0.012 + 0.018 * k.z;
    q.y -= d.y / (abs(d.y) + 0.4 * size) * size * 0.9 * exp(-dot(d, d) / (size * size * 7.0));
    let inside = 1.0 - smoothstep(0.8 * size, size, l);
    knot = max(knot, inside);
    rings += inside * (0.5 + 0.5 * cos(l / size * 16.0));
  }
  let ring = noise(q, vec2i(2, 42), 1530u) + 0.6 * noise(q, vec2i(3, 90), 1531u);
  let late = smoothstep(-0.05, 0.3, ring);
  let fibre = noise(q, vec2i(9, 230), 1532u) + 0.6 * noise(q, vec2i(30, 250), 1533u);

  // Long checks that open and close.
  let open = noise(q, vec2i(3, 11), 1540u) + 0.5 * noise(q, vec2i(7, 23), 1541u);
  let split = noise(q + vec2f(0.0, 0.002 * fibre), vec2i(2, 24), 1542u);
  let check = ru_line(split, 0.03 + 0.08 * max(open, 0.0)) * smoothstep(0.0, 0.18, open);
  let hairs = ru_line(noise(q, vec2i(5, 90), 1543u), 0.06) * smoothstep(0.1, 0.4, noise(q, vec2i(6, 30), 1544u));

  var c = vec3f(0.3, 0.27, 0.23);
  c = mix(c, vec3f(0.36, 0.35, 0.33), smoothstep(-0.2, 0.3, big));
  c = mix(c, vec3f(0.26, 0.17, 0.095), 0.3 * smoothstep(0.05, 0.35, fbm(q, vec2i(3, 8), 4u, 1550u)));
  c *= 1.12 - 0.42 * late + 0.34 * fibre + 0.25 * big;
  c = mix(c, vec3f(0.1, 0.066, 0.042) * (1.0 + 0.8 * rings), knot);

  // Iron nails, long gone to rust that has run down.
  var rust = 0.0;
  var head = 0.0;
  for (var i = 0; i < 1; i++) {
    let r = rand4(vec2i(i, 3), 1560u);
    let d = torus(uv - r.xy) * 1000.0 + 3.0 * vec2f(noise(uv, vec2i(60), 1561u), noise(uv, vec2i(60), 1562u));
    head = max(head, cover(length(d) - 7.0, px));
    let below = max(-d.y, 0.0);
    let tail = length(vec2f(d.x * (1.0 + below / 90.0), d.y / select(1.0, 4.5, d.y < 0.0)));
    rust = max(rust, 1.0 - smoothstep(6.0, 34.0, tail));
  }
  c = mix(c, vec3f(0.12, 0.052, 0.022), 0.5 * rust);
  c = mix(c, vec3f(0.035, 0.025, 0.02), head);
  c *= 1.0 - 0.78 * check - 0.4 * hairs;

  let relief = 0.9 * late + 0.45 * fibre + 1.2 * big - 3.5 * check - 0.8 * hairs + 0.5 * knot - 1.0 * head;
  return Surf(c, 0.5, relief, 0.82 - 0.08 * late, 1.0 - 0.45 * check - 0.2 * hairs);
}

/** Feathers of ice, one per cell: a curved stem with barbs on both sides. 0..1. */
fn ru_fern(uv: vec2f, per: i32, seed: u32) -> f32 {
  let c = worley(uv, vec2i(per), seed);
  let a = c.rand.z * TAU;
  let x = dot(c.d, vec2f(cos(a), sin(a)));
  let y = dot(c.d, vec2f(-sin(a), cos(a))) + (c.rand.w - 0.5) * 0.9 * x * x;
  let along = clamp(1.0 - abs(x) / 0.85, 0.0, 1.0);
  let stem = (1.0 - smoothstep(0.015, 0.02 + 0.06 * along, abs(y))) * step(0.001, along);
  let t = (x - abs(y) * 0.85) * 8.0 + select(0.0, 0.5, y > 0.0);
  let reach = 0.5 * along + 0.04;
  let barb = (1.0 - smoothstep(0.1, 0.38, abs(fract(t) - 0.5))) * (1.0 - smoothstep(0.35 * reach, reach, abs(y)));
  return max(stem, 0.85 * barb);
}

/** Hoarfrost over stone; height is how thick it lies. */
fn paint_r_frost(uv: vec2f, px: f32) -> Surf {
  let q = ru_warp(uv, 9, 0.012, 1600u);
  let large = ru_fern(q, 11, 1610u);
  let small = ru_fern(q + 0.006 * vec2f(noise(uv, vec2i(40), 1611u), noise(uv, vec2i(40), 1612u)), 25, 1620u);
  let cloud = fbm(uv, vec2i(4), 5u, 1630u);
  let grain = noise(uv, vec2i(170), 1640u) * 0.6 + noise(uv, vec2i(250), 1641u) * 0.4;
  let feather = max(large, 0.8 * small);
  let thick = clamp(0.56 + 0.85 * cloud + 0.36 * feather + 0.28 * grain - 0.08, 0.0, 1.0);

  let stone = vec3f(0.17, 0.18, 0.2) * (1.0 + 0.6 * fbm(uv, vec2i(12), 4u, 1650u) + 0.3 * grain);
  let white = vec3f(0.62, 0.68, 0.75) * (0.86 + 0.28 * feather + 0.2 * grain + 0.1 * cloud);
  let film = smoothstep(0.3, 0.75, thick);
  var c = mix(stone, white * 0.82, film);
  c = mix(c, white * 1.02, feather * smoothstep(0.2, 0.55, thick));
  let spark = step(0.55, noise(uv, vec2i(200), 1660u)) * film;
  c += vec3f(0.1) * spark;
  let relief = 2.6 * thick + 1.4 * feather * film + 0.5 * grain;
  return Surf(c, thick, relief, mix(0.8, 0.5, film) - 0.25 * spark, 0.78 + 0.22 * film);
}

/** Water stopped in mid-fall: strands and folds along v, bubbles. */
fn paint_r_ice(uv: vec2f, px: f32) -> Surf {
  let sway = 0.035 * noise(uv, vec2i(3, 2), 1700u) + 0.012 * noise(uv, vec2i(7, 6), 1701u);
  let q = vec2f(uv.x + sway, uv.y);
  let a = noise(q, vec2i(9, 1), 1710u) + 0.4 * noise(q, vec2i(17, 3), 1711u);
  let b = noise(q, vec2i(26, 2), 1712u) + 0.4 * noise(q, vec2i(43, 5), 1713u);
  let fine = noise(q, vec2i(90, 6), 1714u);
  // Round-backed strands with sharp troughs.
  let strand = sqrt(abs(a) + 0.02);
  let cord = sqrt(abs(b) + 0.02);
  let swell = noise(q, vec2i(9, 13), 1720u) + 0.5 * noise(q, vec2i(19, 29), 1721u);
  let froth = smoothstep(0.05, 0.45, fbm(q, vec2i(11, 3), 4u, 1730u) + 0.25 * fine);
  let cloud = fbm(q, vec2i(5, 2), 4u, 1740u);

  let bw = worley(uv + 0.5 * vec2f(sway, 0.0), vec2i(100, 80), 1750u);
  let cluster = step(bw.rand.z, clamp(noise(q, vec2i(13, 4), 1751u) + 0.1, 0.0, 0.6));
  let r = 0.15 + 0.35 * bw.rand.w;
  let bubble = cluster * (1.0 - smoothstep(r - 0.12, r, bw.f1));
  let ring = cluster * ru_line(bw.f1 - r + 0.07, 0.1);

  var c = mix(vec3f(0.1, 0.21, 0.27), vec3f(0.34, 0.5, 0.58), clamp(0.45 + 1.4 * cloud + 0.5 * (strand - 0.5), 0.0, 1.0));
  c *= 0.75 + 0.45 * cord;
  let white = smoothstep(0.15, 0.6, noise(q, vec2i(55, 3), 1760u) + 0.6 * noise(q, vec2i(150, 9), 1761u) + 0.6 * cloud);
  c = mix(c, vec3f(0.62, 0.72, 0.78), 0.65 * white);
  c = mix(c, vec3f(0.68, 0.75, 0.8), 0.8 * froth);
  c += vec3f(0.2, 0.24, 0.26) * ring + vec3f(0.06) * bubble;

  let relief = 34.0 * strand + 12.0 * cord + 2.0 * fine + 6.0 * swell * strand + 1.0 * bubble;
  let rough = 0.06 + 0.16 * froth + 0.05 * white;
  return Surf(c, 0.5 + 0.5 * a, relief, rough, clamp(0.55 + 0.6 * strand, 0.0, 1.0));
}

/** One layer of stalks, a segment per cell: coverage, round profile, shade, distance across. */
fn ru_stalks(uv: vec2f, per: i32, size: f32, px: f32, seed: u32) -> vec4f {
  let p = uv * f32(per);
  let i = vec2i(floor(p));
  let mm = size * 1000.0 / f32(per);
  var best = vec4f(0.0);
  var top = -1.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let n = i + vec2i(x, y);
      let r = rand4(wrap(n, vec2i(per)), seed);
      let s = rand4(wrap(n, vec2i(per)), seed + 1u);
      let d = p - vec2f(n) - r.xy;
      let sheaf = noise((vec2f(n) + 0.5) / f32(per), vec2i(3), seed + 2u);
      let a = sheaf * 5.0 + (r.z - 0.5) * 1.3;
      let dir = vec2f(cos(a), sin(a));
      let len = 0.7 + 0.35 * r.w;
      let t = dot(d, dir);
      let bend = (s.z - 0.5) * 0.35 * t * t;
      let across = (dot(d, vec2f(-dir.y, dir.x)) - bend) * mm;
      let half = (1.8 + 2.4 * s.x) * (1.0 - 0.45 * smoothstep(0.6, 1.0, abs(t) / len));
      let k = cover(abs(across) - half, px) * cover((abs(t) - len) * mm, px);
      if (k > 0.3 && s.y > top) {
        top = s.y;
        best = vec4f(k, sqrt(max(1.0 - across * across / (half * half), 0.0)), s.w, across / half);
      }
    }
  }
  return best;
}

fn paint_r_hay(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3), 4u, 1800u);
  let grain = noise(uv, vec2i(200), 1804u);
  let q = ru_warp(uv, 6, 0.012, 1806u);
  var c = vec3f(0.12, 0.08, 0.032) * (1.0 + 0.8 * grain + big);
  var relief = 0.0;
  var occ = 0.45;
  for (var l = 0u; l < 8u; l++) {
    let s = ru_stalks(q + vec2f(0.17, 0.29) * f32(l), 10 + i32(l % 3u), 0.8, px, 1810u + l * 11u);
    if (s.x > 0.0) {
      let depth = f32(l) / 7.0;
      var straw = mix(vec3f(0.4, 0.27, 0.08), vec3f(0.66, 0.51, 0.21), s.z);
      straw = mix(straw, vec3f(0.3, 0.27, 0.19), smoothstep(0.75, 0.95, fract(s.z * 7.0)));
      straw *= (0.5 + 0.55 * depth) * (0.65 + 0.4 * s.y) * (1.0 + 0.2 * grain + 0.3 * big);
      straw *= 1.0 - 0.18 * ru_line(s.w - 0.25, 0.25);
      // What lies above shades the stalks right beside it.
      c = mix(c, straw, s.x);
      relief = mix(relief, 1.0 + 3.6 * depth + 2.2 * s.y, s.x);
      occ = mix(occ, 0.55 + 0.45 * depth, s.x);
    }
  }
  return Surf(c, relief / 7.0, relief * 1.3, 0.72, occ);
}

struct RuStone {
  k: f32,    // coverage
  h: f32,    // millimetres
  tone: vec4f,
}

/** Angular stones, some of the cells: `mm` is the size of a cell. */
fn ru_stones(uv: vec2f, per: i32, mm: f32, share: f32, px: f32, seed: u32) -> RuStone {
  let c = worley(uv, vec2i(per), seed);
  if (c.rand.z > share) {
    return RuStone(0.0, 0.0, vec4f(0.0));
  }
  // Cut the cell by planes around its point: straight sides, sharp corners.
  let t = c.rand.w * TAU;
  var out = 0.0;
  for (var i = 0; i < 5; i++) {
    let a = t + f32(i) * TAU / 5.0 + (fract(c.rand.x * f32(7 + i * 3)) - 0.5);
    out = max(out, dot(c.d, vec2f(cos(a), sin(a))) / (0.25 + 0.3 * fract(c.rand.y * f32(11 + i * 5))));
  }
  let edge = min((1.0 - out) * 0.33, (c.f2 - c.f1) * 0.5) * mm;
  let k = cover(-edge, px);
  let slope = dot(c.d, vec2f(fract(c.rand.x * 37.0), fract(c.rand.y * 41.0)) - 0.5) * mm;
  let h = min(edge * 1.1, 0.17 * mm) + slope * 0.7;
  return RuStone(k, max(h, 0.0), vec4f(c.rand.x, c.rand.y, fract(c.rand.w * 13.0), fract(c.rand.z * 29.0)));
}

/** Broken stones and earth of a rock slide. */
fn paint_r_rubble(uv: vec2f, px: f32) -> Surf {
  let big = fbm(uv, vec2i(3), 4u, 1900u);
  let mid = fbm(uv, vec2i(21), 4u, 1904u);
  let grain = noise(uv, vec2i(220), 1908u);
  let q = ru_warp(uv, 24, 0.008, 1910u);
  var c = vec3f(0.17, 0.135, 0.095) * (1.0 + 0.9 * grain + 0.8 * mid + 0.5 * big);
  var h = 6.0 * mid + 3.0 * grain;
  var occ = 0.65;
  var stones = array<RuStone, 3>(
    ru_stones(q, 34, 59.0, 0.85, px, 1920u),
    ru_stones(q, 17, 118.0, 0.6, px, 1930u),
    ru_stones(q, 8, 250.0, 0.55, px, 1940u),
  );
  for (var i = 0; i < 3; i++) {
    let s = stones[i];
    if (s.k > 0.0 && s.h + 6.0 > h * 0.6) {
      var stone = mix(vec3f(0.24, 0.23, 0.215), vec3f(0.46, 0.44, 0.39), s.tone.x);
      stone = mix(stone, vec3f(0.36, 0.26, 0.17), 0.7 * smoothstep(0.65, 0.9, s.tone.y));
      stone *= 1.0 + 0.4 * mid + 0.3 * grain;
      // Dust has settled on everything.
      stone = mix(stone, vec3f(0.36, 0.3, 0.22), smoothstep(-0.1, 0.45, big + mid) * 0.55);
      c = mix(c, stone, s.k);
      h = mix(h, s.h + 6.0 + 4.0 * f32(i) + 2.0 * mid + grain, s.k);
      occ = mix(occ, 0.85 + 0.15 * clamp(s.h / 20.0, 0.0, 1.0), s.k);
    }
  }
  return Surf(c, clamp(h / 55.0, 0.0, 1.0), h, 0.9, occ);
}
