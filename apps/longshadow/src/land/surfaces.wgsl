// Ground layers come from ground.wgsl, plant layers from plants/plants.wgsl.
const PLANT_LAYERS = 10u; // first of them

fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  if (layer < PLANT_LAYERS) {
    return paint_ground(layer, uv, px);
  }
  return paint_plants(layer - PLANT_LAYERS, uv, px);
}
