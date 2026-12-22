// Ground truth ambient occlusion (Jimenez et al. 2016) at half resolution. A half-res texel stands for
// the full-res pixel 2p. Output: visibility, view distance (0 for sky).
override ANIMATE: bool;
@group(1) @binding(0) var depth_map: texture_depth_2d;
@group(1) @binding(1) var normal_map: texture_2d<f32>;
@group(1) @binding(2) var out: texture_storage_2d<rg32float, write>;

const RADIUS = 1.2;
const SLICES = 3;
const STEPS = 4;
// Longest march, as a part of the screen height.
const MAX_SCREEN = 0.18;
// Stretches distances along the view axis, so thin things occlude less.
const THICKNESS = 0.6;
const POWER = 1.6;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(out)) {
    return;
  }
  let size = vec2i(textureDimensions(depth_map));
  let pixel = min(vec2i(id.xy) * 2, size - 1);
  let depth = textureLoad(depth_map, pixel, 0);
  if depth <= 0.0 {
    textureStore(out, id.xy, vec4f(1.0, 0.0, 0.0, 0.0));
    return;
  }
  let distance = view_distance(depth);
  let center = view_position((vec2f(pixel) + 0.5) / g.resolution, depth) * 0.9995;
  let v = normalize(-center);
  let n = normalize((g.view * vec4f(textureLoad(normal_map, pixel, 0).xyz, 0.0)).xyz);
  let radius = min(RADIUS * g.proj[1].y * 0.5 * g.resolution.y / distance, MAX_SCREEN * g.resolution.y);
  var visibility = 1.0;
  if radius > 3.0 {
    var turn = gradient_noise(vec2f(id.xy));
    var shift = gradient_noise(vec2f(id.yx) + vec2f(17.0, 43.0));
    if ANIMATE {
      turn = fract(turn + f32(g.frame % 8u) * 0.618034);
      shift = fract(shift + f32(g.frame % 8u) * 0.754878);
    }
    var sum = 0.0;
    var open = 0.0;
    for (var s = 0; s < SLICES; s++) {
      let angle = (f32(s) + turn) * PI / f32(SLICES);
      let screen = vec2f(cos(angle), sin(angle));
      // The same direction in view space (y up), made orthogonal to the view ray.
      let direction = vec3f(screen.x, -screen.y, 0.0);
      let ortho = normalize(direction - v * dot(direction, v));
      let axis = normalize(cross(ortho, v));
      let projected = n - axis * dot(n, axis);
      let weight = length(projected);
      if weight < 1e-4 {
        continue;
      }
      let cos_n = clamp(dot(projected, v) / weight, -1.0, 1.0);
      let gamma = sign(dot(ortho, projected)) * acos(cos_n);
      var arc = 0.0;
      var unoccluded = 0.0;
      for (var side = -1.0; side <= 1.0; side += 2.0) {
        let low = cos(gamma + side * PI * 0.5);
        var horizon = low;
        for (var i = 0; i < STEPS; i++) {
          let t = (f32(i) + shift) / f32(STEPS);
          let at = vec2i(floor(vec2f(pixel) + 0.5 + side * screen * (t * t * radius + 1.5)));
          if any(at < vec2i(0)) || any(at >= size) {
            break;
          }
          let other = textureLoad(depth_map, at, 0);
          if other <= 0.0 {
            continue;
          }
          let delta = view_position((vec2f(at) + 0.5) / g.resolution, other) - center;
          let along = dot(delta, v);
          let reach = length(delta + v * along * THICKNESS);
          let falloff = saturate((1.0 - reach / RADIUS) * 2.0);
          horizon = max(horizon, mix(low, along / max(length(delta), 1e-4), falloff));
        }
        let h = gamma + clamp(side * acos(clamp(horizon, -1.0, 1.0)) - gamma, -PI * 0.5, PI * 0.5);
        let full = gamma + side * PI * 0.5;
        arc += -cos(2.0 * h - gamma) + cos_n + 2.0 * h * sin(gamma);
        unoccluded += -cos(2.0 * full - gamma) + cos_n + 2.0 * full * sin(gamma);
      }
      sum += weight * arc;
      open += weight * unoccluded;
    }
    if open > 0.0 {
      visibility = pow(saturate(sum / open), POWER);
    }
  }
  textureStore(out, id.xy, vec4f(visibility, distance, 0.0, 0.0));
}
