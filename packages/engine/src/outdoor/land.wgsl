// The ground as every shader of outdoor/ knows it (terrain.ts fills it). `ground_map` is an rgba16float
// array with mips, texel centres on the samples. Layer 0: normal x and z, metres of water over the ground (negative: the
// water lies lower, DRY: none near), index in `Terrain.layers` (load it, never filter it). Layer 1: the
// colour of the ground seen from afar, and its roughness.
struct Land {
  origin: vec2f, // x and z of the first sample
  spacing: f32,
  side: u32,
  finest: f32, // range of the first level of detail
  levels: u32,
  far: f32, // from here on only the colour of layer 1 is used
  relief: f32, // depth of the parallax, metres
  layers: array<vec4u, 4>, // material per layer
  tide: f32, // seconds that running water has run
  detail: f32, // 1: a second, larger pattern in the normals up close
  map_step: u32, // samples between two texels of `ground_map`: 1, or 2 (`Terrain.halved`)
  // `Terrain.fields`, two each: tint and layer; direction of the rows, metres between them, kind of work + strength.
  fields: array<vec4f, 480>,
}
const DRY = -100.0;
// The layer that a value of the cover stands for: from 16 on it names a field.
fn layer_of(cover: u32) -> u32 {
  if cover < 16u {
    return cover;
  }
  return u32(land.fields[(cover - 16u) * 2u].w);
}

fn ground_at(xz: vec2f) -> vec2f {
  return (xz - land.origin) / land.spacing;
}
fn ground_uv(xz: vec2f) -> vec2f {
  let side = f32((land.side - 1u) / land.map_step + 1u);
  return clamp((ground_at(xz) / f32(land.map_step) + 0.5) / side, vec2f(0.5 / side), vec2f(1.0 - 0.5 / side));
}
