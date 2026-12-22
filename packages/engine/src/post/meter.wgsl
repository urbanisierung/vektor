// Eye adaptation: a centre-weighted log average of the smallest bloom level moves one factor that
// the grade multiplies with the exposure. Zero means not metered yet: snap.
@group(1) @binding(0) var picture: texture_2d<f32>;
@group(1) @binding(1) var<storage, read_write> adapted: f32;

// The exposed log-average that needs no correction: the night garage as lit.
const KEY = 0.034;
// Only part of the difference is made up, so dark places stay dark.
const STRENGTH = 0.6;
const RANGE = vec2f(0.6, 1.8);
// Per second: the eye takes longer to open than to close.
const BRIGHTEN = 0.8;
const DARKEN = 2.5;

@compute @workgroup_size(1)
fn main() {
  let size = textureDimensions(picture);
  var sum = 0.0;
  var total = 0.0;
  for (var y = 0u; y < size.y; y++) {
    for (var x = 0u; x < size.x; x++) {
      let color = textureLoad(picture, vec2u(x, y), 0).rgb;
      let luminance = min(max(dot(color, vec3f(0.2126, 0.7152, 0.0722)), 1e-4), 64000.0);
      let d = (vec2f(f32(x), f32(y)) + 0.5) / vec2f(size) - 0.5;
      let weight = 1.0 - 1.5 * dot(d, d);
      sum += log2(luminance) * weight;
      total += weight;
    }
  }
  let average = exp2(sum / total) * g.exposure;
  let goal = clamp(pow(KEY / max(average, 1e-5), STRENGTH), RANGE.x, RANGE.y);
  if adapted == 0.0 {
    adapted = goal;
  } else {
    let speed = select(DARKEN, BRIGHTEN, goal > adapted);
    adapted = mix(goal, adapted, exp(-g.dt * speed));
  }
}
