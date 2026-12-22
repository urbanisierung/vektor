// Accumulation, reprojected where the reflected image moves: behind a mirror, on the surface when rough.
@group(1) @binding(0) var surface_map: texture_2d<u32>;
@group(1) @binding(1) var velocity_map: texture_2d<f32>;
@group(1) @binding(2) var current_map: texture_2d<f32>;
@group(1) @binding(3) var hit_map: texture_2d<f32>;
@group(1) @binding(4) var old_color: texture_2d<f32>;
@group(1) @binding(5) var old_distance: texture_2d<f32>;
@group(1) @binding(6) var new_color: texture_storage_2d<rgba16float, write>;
@group(1) @binding(7) var new_distance: texture_storage_2d<r32float, write>;
@group(1) @binding(8) var out: texture_storage_2d<rgba16float, write>;

const BLEND = 0.1;
const CLIP = 1.25;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let q = id.xy;
  if any(q >= textureDimensions(out)) {
    return;
  }
  let size = vec2i(textureDimensions(out));
  let s = unpack_surface(textureLoad(surface_map, q, 0), q, vec2u(g.resolution));
  var mean = vec4f(0.0);
  var square = vec4f(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let c = textureLoad(current_map, clamp(vec2i(q) + vec2i(x, y), vec2i(0), size - 1), 0);
      mean += c / 9.0;
      square += c * c / 9.0;
    }
  }
  var result = textureLoad(current_map, q, 0);
  if s.distance > 0.0 {
    let p = world_position_of(s);
    let uv = (vec2f(s.pixel) + 0.5) / g.resolution - g.jitter;
    let surface_motion = -textureLoad(velocity_map, s.pixel, 0).xy;
    var motion = surface_motion;
    let before = g.prev_view_proj * vec4f(p, 1.0);
    // What the surface moved by itself, on top of the camera's motion. Its reflection moves along.
    let own_motion = surface_motion - (before.xy / max(before.w, 1e-3) * vec2f(0.5, -0.5) + 0.5 - uv);
    let moves = length(own_motion * g.resolution) > 0.5;
    let hit = textureLoad(hit_map, q, 0).r;
    if hit > 0.0 {
      let virtual_point = p + normalize(p - g.camera) * hit;
      let clip = g.prev_view_proj * vec4f(virtual_point, 1.0);
      if clip.w > 0.0 {
        let virtual_motion = clip.xy / clip.w * vec2f(0.5, -0.5) + 0.5 - uv + own_motion;
        motion = mix(virtual_motion, surface_motion, smoothstep(0.15, 0.45, s.roughness));
      }
    }
    let center = (vec2f(q) + 0.5) / vec2f(size);
    let previous = center + motion;
    // Was this surface visible there a frame ago?
    let tolerance = 0.05 * s.distance + 0.05;
    let corner = vec2i(floor((center + surface_motion) * vec2f(size) - 0.5));
    var seen = false;
    for (var i = 0; i < 4; i++) {
      let at = clamp(corner + vec2i(i & 1, i >> 1), vec2i(0), size - 1);
      let distance = textureLoad(old_distance, at, 0).r;
      // A car ahead keeps its distance although the world behind it does not.
      seen = seen || abs(distance - before.w) < tolerance
        || (moves && abs(distance - s.distance) < tolerance);
    }
    if seen && all(previous >= vec2f(0.0)) && all(previous <= vec2f(1.0)) {
      let sigma = sqrt(max(square - mean * mean, vec4f(0.0)));
      var old = textureSampleLevel(old_color, linear_clamp, previous, 0.0);
      old = clamp(old, mean - CLIP * sigma, mean + CLIP * sigma);
      result = mix(old, result, BLEND);
    }
  }
  result = vec4f(finite(result.rgb), saturate(result.a));
  textureStore(new_color, q, result);
  textureStore(new_distance, q, vec4f(s.distance, 0.0, 0.0, 0.0));
  textureStore(out, q, result);
}
