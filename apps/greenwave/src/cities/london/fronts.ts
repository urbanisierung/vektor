/** London's own house fronts, for `Engine.setCityFronts`: 82 narrow houses of the Georgians and Victorians, 83 the large ones along the great streets. */
export const FRONTS = /* wgsl */ `
fn own_grid(kind: u32) -> vec4f {
  if kind == 82u {
    return vec4f(2.35, 3.05, 3.7, 0.55);
  }
  return vec4f(2.9, 3.6, 4.6, 1.0);
}
fn own_pane(kind: u32) -> vec4f {
  if kind == 82u {
    return vec4f(0.44, 0.60, 0.70, 0.14);
  }
  return vec4f(0.46, 0.62, 0.72, 0.24);
}
// No ivy in these streets: town_front grows it for some seeds.
fn plain_seed(seed: u32) -> u32 {
  if city_hash(seed, 22u, 7u) <= 0.78 {
    return seed;
  }
  let other = seed ^ 0x155u;
  return select(seed ^ 0x2a3u, other, city_hash(other, 22u, 7u) <= 0.78);
}
fn own_front(in: Varying, kind: u32, seed: u32, w: vec2f) -> Front {
  var v = in;
  let y = in.object.y;
  let stuff = (in.key >> 16u) & 7u;
  let taste = city_hash(seed, 51u, 7u);
  let shops = (in.look & SHOPS) != 0u;
  let bald = in.pane.x == 0.0;
  let plaster = in.key & 0xfff8ffffu;
  let cream = vec3f(0.66, 0.62, 0.52);
  if kind == 82u {
    if stuff == BRICK && taste < 0.6 && !shops && !bald && y < in.grid.z - 0.12 {
      // The ground floor in stucco, joints drawn into it.
      v.wall = vec4f(cream * (1.0 - 0.3 * lines(y, 0.45, 0.03, w.y)), in.wall.w);
      v.key = plaster;
    }
    return town_front(v, TERRACE, plain_seed(seed), w);
  }
  let above = y - in.grid.z;
  if stuff == BRICK && !bald {
    // Bands of Portland stone between the red courses.
    let band_high = fract(above / (in.grid.y * 0.5));
    if (taste < 0.65 && above > 0.0 && band_high < 0.2) || y < in.grid.z {
      v.wall = vec4f(cream * 0.9, in.wall.w);
      v.key = plaster | (ASHLAR << 16u);
    }
  }
  var out = town_front(v, BLOCK, seed, w);
  if !bald && y > in.grid.z && y < in.object.z - in.grid.w {
    // Pilasters over two or three storeys on every third house of stone.
    if stuff == ASHLAR && taste > 0.62 {
      let q = fract(in.object.x / in.grid.x);
      let from_edge = min(q, 1.0 - q) * in.grid.x;
      let there = saturate((0.30 - from_edge) / max(w.x, 0.02) + 0.5);
      let bend = saturate(from_edge / 0.30);
      out.base = mix(out.base, in.wall.rgb * (1.12 - 0.35 * bend * bend), there * 0.8);
    }
  }
  return out;
}
`;
