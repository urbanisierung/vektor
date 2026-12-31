// Every surface of the islands, painted: three sheets of sixteen tiles. surfaces.wgsl of the engine is prepended.
// A tile is a disc: what lies further out than 0.42 of its side is the worn edge of a cell, a little lighter.

struct Tile {
  id: i32,
  p: vec2f,   // -0.5..0.5 within it
  edge: f32,  // 1 on the worn edge
}
fn tile_at(uv: vec2f) -> Tile {
  let q = fract(uv) * 4.0;
  let c = vec2i(floor(q));
  let p = fract(q) - 0.5;
  return Tile(c.x + 4 * c.y, p, smoothstep(0.41, 0.455, length(p)));
}
fn hue(hex: u32) -> vec3f {
  return linear(vec3f(f32((hex >> 16u) & 255u), f32((hex >> 8u) & 255u), f32(hex & 255u)) / 255.0);
}
fn warp(uv: vec2f, per: i32, seed: u32) -> vec2f {
  return vec2f(fbm(uv, vec2i(per), 4u, seed), fbm(uv, vec2i(per), 4u, seed + 71u));
}
// Strokes of a dry brush.
fn brush(uv: vec2f, seed: u32) -> f32 {
  let q = uv + 0.012 * warp(uv, 14, seed);
  return 0.6 * noise(q, vec2i(38, 150), seed + 1u) + 0.4 * noise(q, vec2i(80, 260), seed + 2u);
}
fn worn(c: vec3f, edge: f32, by: f32) -> vec3f {
  return mix(c, mix(c, vec3f(1.0, 0.97, 0.88), 0.35) * 1.18, edge * by);
}

fn grass(uv: vec2f, t: Tile, dark: u32, light: u32, seed: u32) -> Surf {
  let blade = noise(uv + 0.02 * warp(uv, 9, seed), vec2i(210, 90), seed) + noise(uv + 0.02 * warp(uv, 11, seed + 3u), vec2i(110, 240), seed + 1u);
  let cloud = fbm(uv, vec2i(18), 4u, seed + 2u);
  let c = mix(hue(dark), hue(light), saturate(0.5 + 0.8 * cloud + 0.35 * blade));
  return Surf(worn(c, t.edge, 0.55), 0.5, 5.0 * blade + 4.0 * cloud, 0.86, 1.0 - 0.18 * saturate(-blade));
}
fn grains(uv: vec2f, t: Tile, dark: u32, light: u32, seed: u32) -> Surf {
  let ripple = sin((uv.y * 4.0 + 0.6 * fbm(uv, vec2i(10), 3u, seed)) * 44.0) * 0.5 + 0.5;
  let grain = noise(uv, vec2i(420), seed + 1u);
  let cloud = fbm(uv, vec2i(14), 4u, seed + 2u);
  let c = mix(hue(dark), hue(light), saturate(0.55 + 0.7 * cloud + 0.25 * grain + 0.14 * ripple));
  return Surf(worn(c, t.edge, 0.4), 0.5, 2.2 * ripple + 1.2 * grain, 0.9, 1.0);
}
fn earth(uv: vec2f, t: Tile, dark: u32, light: u32, seed: u32) -> Surf {
  let crumb = worley(uv + 0.01 * warp(uv, 20, seed), vec2i(70), seed);
  let cloud = fbm(uv, vec2i(16), 4u, seed + 1u);
  let b = brush(uv, seed + 2u);
  let c = mix(hue(dark), hue(light), saturate(0.5 + 0.8 * cloud + 0.4 * b));
  let root = smoothstep(0.43, 0.5, noise(uv + 0.03 * warp(uv, 8, seed + 5u), vec2i(26, 70), seed + 6u));
  return Surf(worn(mix(c, hue(light) * 1.25, 0.5 * root), t.edge, 0.4), 0.5, 5.0 * smoothstep(0.0, 0.6, crumb.f1) + 3.0 * cloud, 0.92, 0.85 + 0.15 * smoothstep(0.05, 0.3, crumb.f1));
}
// Soil in the bands in which the sea once laid it down.
fn bands(uv: vec2f, t: Tile, dark: u32, light: u32, seed: u32) -> Surf {
  let y = t.p.y + 0.018 * noise(uv, vec2i(24, 8), seed) + 0.012 * sin(t.p.x * 7.0);
  let band = floor(y * 9.0);
  let r = rand4(vec2i(i32(band), 7), seed);
  let f = fract(y * 9.0);
  let seam = smoothstep(0.0, 0.1, min(f, 1.0 - f));
  let cloud = fbm(uv, vec2i(16), 4u, seed + 1u);
  let b = brush(uv, seed + 2u);
  let c = mix(hue(dark), hue(light), saturate(0.15 + 0.7 * r.x + 0.45 * cloud + 0.25 * b));
  let grit = worley(uv, vec2i(58), seed + 3u);
  let is = step(0.86, grit.rand.x) * (1.0 - smoothstep(0.18, 0.26, grit.f1));
  return Surf(worn(mix(c * (0.86 + 0.14 * seam), hue(0xdcc9a4u), 0.75 * is), t.edge, 0.4), 0.5, 3.0 * seam + 3.0 * cloud + 6.0 * is, 0.92, 0.9 + 0.1 * seam);
}
fn stone(uv: vec2f, t: Tile, dark: u32, light: u32, seed: u32) -> Surf {
  let q = uv + 0.016 * warp(uv, 10, seed);
  let facet = worley(q, vec2i(26), seed + 1u);
  let cloud = fbm(q, vec2i(12), 5u, seed + 2u);
  let b = brush(uv.yx, seed + 3u);
  let crack = smoothstep(0.0, 0.045, facet.f2 - facet.f1);
  let tone = 0.5 + 0.75 * cloud + 0.3 * b + 0.22 * (facet.rand.x - 0.5);
  let c = mix(hue(dark), hue(light), saturate(tone)) * (0.78 + 0.22 * crack);
  return Surf(worn(c, t.edge, 0.6), 0.5, 7.0 * crack + 5.0 * cloud + 6.0 * facet.rand.y, 0.78 - 0.1 * b, 0.75 + 0.25 * crack);
}
// Courses of stones or bricks: seams darker, each stone a tone of its own. `n`: how many across a tile and up.
fn courses(uv: vec2f, t: Tile, n: vec2f, a: u32, b: u32, seam: u32, wide: f32, seed: u32) -> Surf {
  let q = (t.p + 0.5) * n;
  let row = floor(q.y);
  let x = q.x + 0.5 * f32(i32(row) & 1);
  let cell = vec2i(i32(floor(x)), i32(row) + t.id * 40);
  let r = rand4(cell, seed);
  let f = vec2f(fract(x), fract(q.y));
  let d = min(min(f.x, 1.0 - f.x) / n.x, min(f.y, 1.0 - f.y) / n.y) + 0.0035 * noise(uv, vec2i(90), seed + 1u);
  let in_stone = smoothstep(wide * 0.6, wide * 1.6, d);
  let cloud = fbm(uv, vec2i(20), 4u, seed + 2u);
  let c = mix(hue(a), hue(b), saturate(r.x + 0.4 * cloud)) * (0.92 + 0.14 * brush(uv, seed + 3u));
  return Surf(worn(mix(hue(seam), c, in_stone), t.edge, 0.5), 0.5, 9.0 * in_stone + 2.0 * cloud + 2.0 * r.y * in_stone, mix(0.95, 0.72, in_stone), 0.72 + 0.28 * in_stone);
}
fn planks(uv: vec2f, t: Tile, a: u32, b: u32, seed: u32) -> Surf {
  let q = (t.p + 0.5) * vec2f(1.0, 7.0);
  let board = floor(q.y);
  let r = rand4(vec2i(i32(board), t.id), seed);
  let gap = min(fract(q.y), 1.0 - fract(q.y));
  let in_board = smoothstep(0.02, 0.09, gap);
  let g = uv + 0.008 * warp(uv, 8, seed + 1u) + vec2f(r.y, 0.0);
  let grain = noise(g, vec2i(16, 330), seed + 2u) + 0.6 * noise(g, vec2i(30, 600), seed + 3u);
  let c = mix(hue(a), hue(b), saturate(0.45 * r.x + 0.35 + 0.45 * grain));
  return Surf(worn(c * (0.4 + 0.6 * in_board), t.edge, 0.5), 0.5, 6.0 * in_board + 1.4 * grain, 0.7 + 0.1 * grain, 0.65 + 0.35 * in_board);
}

fn paint_ground(uv: vec2f, px: f32) -> Surf {
  let t = tile_at(uv);
  switch t.id {
    case 0: { return grass(uv, t, 0x5f8450u, 0xa6b76eu, 1u); }
    case 1: { return grass(uv, t, 0x8b9450u, 0xcabf78u, 5u); }
    case 2: { return grass(uv, t, 0x4e7f5cu, 0x8fb381u, 9u); }
    case 3: { return grass(uv, t, 0x46694au, 0x809c66u, 13u); }
    case 4: { return bands(uv, t, 0x85543bu, 0xc28d62u, 17u); }
    case 5: { return bands(uv, t, 0x74493au, 0xab7857u, 21u); }
    case 6: { return grains(uv, t, 0xd8b67cu, 0xf5dfb0u, 25u); }
    case 7: { return grains(uv, t, 0xcfa870u, 0xecd09cu, 29u); }
    case 8: {
      let q = uv + 0.004 * warp(uv, 30, 33u);
      let pebble = worley(q, vec2i(52), 34u);
      let round = 1.0 - smoothstep(0.1, 0.62, pebble.f1);
      let c = mix(mix(hue(0x7d7a78u), hue(0xc9beb0u), pebble.rand.x), hue(0xa8805fu), step(0.8, pebble.rand.y)) * (0.45 + 0.6 * smoothstep(0.0, 0.5, round));
      return Surf(worn(c, t.edge, 0.3), 0.5, 14.0 * round, 0.62, 0.6 + 0.4 * round);
    }
    case 9: {
      var s = earth(uv, t, 0x9c4f35u, 0xcf8560u, 37u);
      s.rough = 0.6;
      s.relief *= 0.5;
      return s;
    }
    case 10, 11: {
      var s = grass(uv, t, 0x5a9a52u, 0xb4d27cu, u32(41 + t.id));
      let head = worley(uv, vec2i(40), u32(45 + t.id));
      let is = step(0.72, head.rand.x) * (1.0 - smoothstep(0.10, 0.17, head.f1));
      s.tint = mix(s.tint, select(hue(0xfffbe8u), hue(0xffd75eu), t.id == 11), is);
      return s;
    }
    case 12, 13: {
      let pink = t.id == 12;
      let pore = worley(uv + 0.01 * warp(uv, 16, 50u), vec2i(60), u32(51 + t.id));
      let cloud = fbm(uv, vec2i(12), 4u, 53u);
      let c = mix(select(hue(0xb8704au), hue(0xb4506au), pink), select(hue(0xf3c27cu), hue(0xf2a090u), pink), saturate(0.5 + 0.9 * cloud));
      return Surf(worn(c * (0.55 + 0.45 * smoothstep(0.05, 0.35, pore.f1)), t.edge, 0.7), 0.5, 9.0 * smoothstep(0.0, 0.5, pore.f1), 0.7, 0.6 + 0.4 * smoothstep(0.0, 0.35, pore.f1));
    }
    // The side of a turf: a mossy brim, a pale seam of roots, then the bands of the soil. v grows upwards.
    case 14: {
      let brim = 0.225 + 0.022 * sin(t.p.x * 9.0 + 4.0 * noise(uv, vec2i(9, 1), 60u));
      let g = grass(uv, t, 0x567a4bu, 0x93a964u, 1u);
      var e = bands(uv, t, 0x85543bu, 0xc28d62u, 17u);
      let root = 1.0 - smoothstep(0.012, 0.03, abs(t.p.y - brim + 0.03));
      e.tint = mix(e.tint, hue(0xe3cfa0u), 0.7 * root);
      let k = smoothstep(-0.006, 0.006, t.p.y - brim);
      return Surf(mix(e.tint, g.tint, k), 0.5, mix(e.relief, g.relief + 9.0, k), 0.9, 1.0);
    }
    default: { return grains(uv, t, 0x9c8560u, 0xcbb487u, 65u); }
  }
}

fn paint_rock(uv: vec2f, px: f32) -> Surf {
  let t = tile_at(uv);
  switch t.id {
    case 0: { return stone(uv, t, 0xb9a98cu, 0xeee4ccu, 101u); }
    case 1: { return stone(uv, t, 0xab9878u, 0xe0d0afu, 105u); }
    case 2: {
      var s = stone(uv, t, 0x5b5d61u, 0xa5a29cu, 109u);
      let band = sin((t.p.y + 0.02 * fbm(uv, vec2i(12), 3u, 110u)) * 90.0);
      s.tint *= 0.94 + 0.1 * band;
      s.relief += 2.0 * band;
      return s;
    }
    case 3: {
      var s = stone(uv, t, 0x2b2a33u, 0x5d5a69u, 113u);
      let glitter = step(0.93, worley(uv, vec2i(120), 114u).rand.x) * (1.0 - smoothstep(0.1, 0.25, worley(uv, vec2i(120), 114u).f1));
      s.tint = mix(s.tint, hue(0xb8b4e0u), 0.7 * glitter);
      s.rough = mix(0.6, 0.25, glitter);
      return s;
    }
    case 4: {
      var s = stone(uv, t, 0x5f7068u, 0x9cab9cu, 117u);
      let vein = abs(fbm(uv + 0.05 * warp(uv, 8, 118u), vec2i(13), 4u, 119u));
      let is = 1.0 - smoothstep(0.02, 0.05, vein);
      let c = mix(hue(0x4f9f8cu), hue(0xc97f4eu), smoothstep(0.05, 0.4, noise(uv, vec2i(22), 120u)));
      return Surf(mix(s.tint, c * 1.15, is), 0.5, s.relief + 6.0 * is, mix(s.rough, 0.34, is), s.occ);
    }
    case 5: {
      let e = earth(uv, t, 0x9c4f35u, 0xc97f5bu, 121u);
      let blob = worley(uv + 0.008 * warp(uv, 20, 122u), vec2i(22), 123u);
      let is = step(0.45, blob.rand.x) * (1.0 - smoothstep(0.2, 0.27, blob.f1));
      return Surf(mix(e.tint, mix(hue(0xe07b10u), hue(0xffc84au), smoothstep(0.25, 0.0, blob.f1)), is), 0.5, e.relief + 10.0 * is, mix(0.75, 0.16, is), e.occ);
    }
    case 6: {
      var s = courses(uv, t, vec2f(4.0, 5.0), 0x96584au, 0xc78e6fu, 0x6d5648u, 0.012, 125u);
      let moss = smoothstep(0.1, 0.4, fbm(uv, vec2i(14), 4u, 126u));
      s.tint = mix(s.tint, hue(0x6f8a5eu), 0.6 * moss);
      return s;
    }
    case 7: { return courses(uv, t, vec2f(2.5, 4.0), 0xd9c9a8u, 0xf6ecd6u, 0x8d7b60u, 0.010, 129u); }
    case 8: {
      var s = stone(uv, t, 0xb0a283u, 0xe8ddc2u, 133u);
      let lichen = smoothstep(0.08, 0.3, fbm(uv + 0.02 * warp(uv, 12, 134u), vec2i(20), 4u, 135u));
      s.tint = mix(s.tint, mix(hue(0xa7ab5au), hue(0xd9a445u), smoothstep(0.0, 0.3, noise(uv, vec2i(16), 136u))), 0.6 * lichen);
      return s;
    }
    case 9: { return stone(uv, t, 0x1d1b22u, 0x3d3a44u, 137u); }
    case 10: { return courses(uv, t, vec2f(5.0, 9.0), 0xa8402cu, 0xd97250u, 0xe0cdb0u, 0.006, 141u); }
    case 11: {
      let trowel = brush(uv, 145u);
      let cloud = fbm(uv, vec2i(14), 4u, 146u);
      return Surf(worn(hue(0xf6f1e6u) * (0.93 + 0.1 * trowel + 0.08 * cloud), t.edge, 0.4), 0.5, 3.0 * trowel + 3.0 * cloud, 0.85, 1.0);
    }
    case 12: {
      // Scales of blue glaze.
      let q = (t.p + 0.5) * vec2f(6.0, 8.0);
      let row = floor(q.y);
      let x = q.x + 0.5 * f32(i32(row) & 1);
      let f = vec2f(fract(x) - 0.5, fract(q.y));
      let r = rand4(vec2i(i32(floor(x)), i32(row)), 149u);
      let d = length(vec2f(f.x, max(0.0, 0.55 - f.y) * 0.95));
      let is = 1.0 - smoothstep(0.42, 0.5, d);
      let c = mix(hue(0x1f5f8fu), hue(0x5fb0c9u), saturate(r.x + 0.3 * f.y));
      return Surf(worn(c * (0.35 + 0.65 * is) * (0.75 + 0.4 * f.y), t.edge, 0.5), 0.5, 10.0 * is * (1.0 - 0.5 * f.y), 0.26, 0.5 + 0.5 * is);
    }
    case 13: { return planks(uv, t, 0x9a6a3cu, 0xdba768u, 153u); }
    case 14: {
      let straw = noise(uv + 0.01 * warp(uv, 10, 157u), vec2i(260, 22), 158u) + 0.7 * noise(uv, vec2i(480, 40), 159u);
      let layer = smoothstep(0.0, 0.16, fract((t.p.y + 0.5) * 4.0 + 0.1 * noise(uv, vec2i(60, 4), 160u)));
      let c = mix(hue(0x9c7a35u), hue(0xecd080u), saturate(0.5 + 0.6 * straw)) * (0.5 + 0.5 * layer);
      return Surf(worn(c, t.edge, 0.5), 0.5, 5.0 * straw + 8.0 * layer, 0.9, 0.6 + 0.4 * layer);
    }
    // Woven reed with clay in it.
    default: {
      let q = (t.p + 0.5) * vec2f(8.0, 12.0);
      let over = f32((i32(floor(q.x)) + i32(floor(q.y))) & 1);
      let f = fract(q) - 0.5;
      let round = sqrt(max(0.0, 1.0 - 3.4 * f.y * f.y)) * mix(0.62, 1.0, over * cos(f.x * 3.0) + (1.0 - over) * 0.25);
      let fibre = noise(uv, vec2i(70, 520), 161u);
      let c = mix(hue(0x7d5a34u), hue(0xd3ad69u), saturate(0.25 + 0.6 * round + 0.35 * fibre + 0.3 * (rand4(vec2i(floor(q)), 162u).x - 0.5)));
      return Surf(worn(c * (0.35 + 0.65 * round), t.edge, 0.5), 0.5, 12.0 * round + fibre, 0.82, 0.45 + 0.55 * round);
    }
  }
}

fn paint_props(uv: vec2f, px: f32) -> Surf {
  let t = tile_at(uv);
  let cloud = fbm(uv, vec2i(18), 4u, 200u);
  let b = brush(uv, 201u);
  switch t.id {
    case 0: {
      let groove = noise(uv + 0.02 * warp(uv, 10, 203u), vec2i(120, 20), 204u);
      let c = mix(hue(0x5d4130u), hue(0xa27a57u), saturate(0.5 + groove + 0.3 * cloud));
      return Surf(c, 0.5, 9.0 * groove, 0.9, 0.7 + 0.3 * smoothstep(-0.3, 0.1, groove));
    }
    case 1, 2, 3: {
      let leaf = worley(uv + 0.01 * warp(uv, 20, 206u), vec2i(64), u32(207 + t.id));
      let round = 1.0 - smoothstep(0.1, 0.7, leaf.f1);
      let dark = select(select(hue(0x8a7a2cu), hue(0x5c8a34u), t.id == 2), hue(0x2f6a4au), t.id == 1);
      let light = select(select(hue(0xe0b84au), hue(0xa9cc58u), t.id == 2), hue(0x74a866u), t.id == 1);
      let c = mix(dark, light, saturate(0.15 + 0.55 * round + 0.35 * leaf.rand.x + 0.5 * cloud));
      return Surf(worn(c, t.edge, 0.6), 0.5, 9.0 * round, 0.75, 0.62 + 0.38 * round);
    }
    case 4: {
      let ring = sin(length(t.p + 0.01 * warp(uv, 10, 210u)) * 150.0) * 0.5 + 0.5;
      return Surf(mix(hue(0xc79358u), hue(0xf0cb91u), saturate(ring + 0.4 * b)), 0.5, 1.5 * ring, 0.75, 1.0);
    }
    case 5: {
      let twist = sin((t.p.x * 1.2 + t.p.y) * 130.0) * 0.5 + 0.5;
      return Surf(mix(hue(0x9c8048u), hue(0xe8d08cu), saturate(twist + 0.4 * b)), 0.5, 5.0 * twist, 0.88, 0.7 + 0.3 * twist);
    }
    case 6: { return Surf(mix(hue(0xa8552eu), hue(0xf0a068u), saturate(0.5 + 0.7 * cloud + 0.4 * b)), 0.9, 1.0 * b, 0.32 + 0.15 * cloud, 1.0); }
    case 7: { return Surf(mix(hue(0x2f7f70u), hue(0x86c9aeu), saturate(0.5 + 0.9 * cloud + 0.3 * b)), 0.4, 2.0 * b, 0.62, 1.0); }
    case 8: { let w = noise(uv, vec2i(400, 60), 212u) + noise(uv, vec2i(60, 400), 213u); return Surf(mix(hue(0xa8332cu), hue(0xe0604au), saturate(0.5 + 0.3 * w + 0.5 * cloud)), 0.5, 1.5 * w, 0.9, 1.0); }
    case 9: { let w = noise(uv, vec2i(400, 60), 214u) + noise(uv, vec2i(60, 400), 215u); return Surf(mix(hue(0xd8c8a4u), hue(0xfbf3deu), saturate(0.5 + 0.3 * w + 0.5 * cloud)), 0.5, 1.5 * w, 0.9, 1.0); }
    case 10: { let rib = sin(t.p.x * 70.0) * 0.5 + 0.5; return Surf(mix(hue(0xe9b9a0u), hue(0xfff4e4u), saturate(0.3 + 0.5 * rib + 0.6 * cloud)), 0.5, 3.0 * rib, 0.4, 0.8 + 0.2 * rib); }
    case 11: { return Surf(mix(hue(0xd8700cu), hue(0xffc650u), saturate(0.5 + 1.0 * cloud)), 0.5, 2.0 * cloud, 0.14, 1.0); }
    case 12: { let p = worley(uv, vec2i(70), 217u); return Surf(mix(hue(0xc84a6au), hue(0xffb09cu), saturate(0.4 + 0.8 * cloud + 0.4 * p.f1)), 0.5, 5.0 * p.f1, 0.65, 0.7 + 0.3 * smoothstep(0.0, 0.4, p.f1)); }
    case 13: { let rib = noise(uv, vec2i(200, 12), 218u); return Surf(mix(hue(0x4f7f38u), hue(0xb3cc66u), saturate(0.55 + 0.6 * rib + 0.5 * cloud)), 0.5, 2.0 * rib, 0.7, 1.0); }
    case 14: { return Surf(mix(hue(0x2a2c33u), hue(0x5c616cu), saturate(0.45 + 0.8 * cloud + 0.4 * b)), 0.8, 2.0 * b, 0.5, 1.0); }
    default: {
      let q = floor((t.p + 0.5) * 2.0);
      let k = i32(q.x + 2.0 * q.y);
      let c = select(select(select(hue(0xffffffu), hue(0xffcf4au), k == 1), hue(0xe86a8au), k == 2), hue(0x8a7ae0u), k == 3);
      return Surf(c * (0.9 + 0.15 * b), 0.5, 0.0, 0.7, 1.0);
    }
  }
}

// The open sea, far out.
fn paint_sea(uv: vec2f, px: f32) -> Surf {
  let q = uv + 0.03 * warp(uv, 4, 300u);
  let w = noise(q, vec2i(14, 9), 301u) + 0.6 * noise(q, vec2i(31, 22), 302u) + 0.35 * noise(q, vec2i(70, 52), 303u);
  return Surf(vec3f(0.9 + 0.2 * w), 0.5, 90.0 * w, 0.16, 1.0);
}
