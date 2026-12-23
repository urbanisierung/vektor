// The ground's layers: 0 turf, 1 forest floor, 2 limestone, 3 sand, 4 cracked red earth, 5 frosted grass,
// 6 trodden path, 7 snow, 8 chalk, 9 gravel and scree. A neutral stand-in until the ground is painted.
fn paint_ground(layer: u32, uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0);
}
