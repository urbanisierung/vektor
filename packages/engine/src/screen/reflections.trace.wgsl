// One GGX ray per texel, marched in screen space through the depth pyramid. Level -1 is full-res depth.
override ANIMATE: bool;
@group(1) @binding(0) var depth_map: texture_depth_2d;
@group(1) @binding(1) var normal_map: texture_2d<f32>;
@group(1) @binding(2) var velocity_map: texture_2d<f32>;
@group(1) @binding(3) var history_map: texture_2d<f32>;
@group(1) @binding(4) var hiz_map: texture_2d<f32>;
@group(1) @binding(5) var surface_out: texture_storage_2d<rg32uint, write>;
@group(1) @binding(6) var radiance_out: texture_storage_2d<rgba16float, write>; // times confidence
@group(1) @binding(7) var ray_out: texture_storage_2d<rgba16float, write>; // direction, hit distance

const MAX_STEPS = 64;
const EDGE = 0.08;

// Of the four pixels under a texel, the smoothest one: thin wet edges keep their reflection.
fn choose(q: vec2u) -> vec4u {
  let size = textureDimensions(depth_map);
  var best = Surface(min(q * 2u, size - 1u), vec3f(0.0, 1.0, 0.0), 2.0, 0.0);
  var offset = 0u;
  for (var i = 0u; i < 4u; i++) {
    let pixel = min(q * 2u + vec2u(i & 1u, i >> 1u), size - 1u);
    let depth = textureLoad(depth_map, pixel, 0);
    let normal = textureLoad(normal_map, pixel, 0);
    if depth > 0.0 && normal.w < best.roughness - 0.02 {
      best = Surface(pixel, normalize(normal.xyz), normal.w, view_distance(depth));
      offset = i;
    }
  }
  return pack_surface(best, offset);
}

// Visible normal sampling (Heitz 2018), with the far tail of the lobe cut off.
fn sample_half(n: vec3f, v: vec3f, a: f32, xi: vec2f) -> vec3f {
  let t = normalize(cross(select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n.y) > 0.9), n));
  let b = cross(n, t);
  let local = vec3f(dot(v, t), dot(v, b), dot(v, n));
  let vh = normalize(vec3f(a * local.xy, max(local.z, 1e-4)));
  let len = dot(vh.xy, vh.xy);
  let t1 = select(vec3f(1.0, 0.0, 0.0), vec3f(-vh.y, vh.x, 0.0) / sqrt(len), len > 1e-7);
  let t2 = cross(vh, t1);
  let r = sqrt(xi.x * 0.8);
  let phi = 2.0 * PI * xi.y;
  let p1 = r * cos(phi);
  let s = 0.5 * (1.0 + vh.z);
  let p2 = mix(sqrt(1.0 - p1 * p1), r * sin(phi), s);
  let nh = p1 * t1 + p2 * t2 + sqrt(max(0.0, 1.0 - p1 * p1 - p2 * p2)) * vh;
  let h = normalize(vec3f(a * nh.xy, max(nh.z, 0.0)));
  return t * h.x + b * h.y + n * h.z;
}

struct Hit {
  found: bool,
  uv: vec2f, // jittered, as rasterised
  depth: f32,
}

// xy in pixels, z depth. Reversed depth is linear along a line on screen.
fn to_screen(clip: vec4f) -> vec3f {
  let ndc = clip.xyz / clip.w;
  return vec3f((ndc.xy * vec2f(0.5, -0.5) + 0.5) * g.resolution, ndc.z);
}

fn march(origin: vec3f, direction: vec3f, normal: vec3f, from_surface: vec3f) -> Hit {
  let miss = Hit(false, vec2f(0.0), 0.0);
  let c0 = g.view_proj * vec4f(origin, 1.0);
  var c1 = g.view_proj * vec4f(origin + direction * MAX_DISTANCE, 1.0);
  if c1.w < g.near {
    c1 = mix(c0, c1, (c0.w - g.near) / (c0.w - c1.w));
  }
  let start = to_screen(c0);
  var delta = to_screen(c1) - start;
  delta = vec3f(
    select(delta.xy, vec2f(1e-5), abs(delta.xy) < vec2f(1e-5)),
    delta.z,
  );
  // Where the ray leaves the screen.
  let bound = select(vec2f(0.0), g.resolution, delta.xy > vec2f(0.0));
  let inside = (bound - start.xy) / delta.xy;
  let end = min(1.0, min(inside.x, inside.y));
  let pixel_t = 1.0 / max(abs(delta.x), abs(delta.y));
  let forward = step(vec2f(0.0), delta.xy);
  let levels = i32(textureNumLevels(hiz_map));
  var level = 0;
  // Leave the starting pixel before testing anything.
  let own = (floor(start.xy) + forward - start.xy) / delta.xy;
  var t = min(own.x, own.y) + 0.01 * pixel_t;
  for (var i = 0; i < MAX_STEPS; i++) {
    if t >= end {
      break;
    }
    let pixel = start.xy + delta.xy * t;
    var cell: vec2f;
    var surface: f32;
    var span = 1.0;
    var next: vec2f;
    if level < 0 {
      cell = floor(pixel);
      surface = textureLoad(depth_map, vec2u(clamp(cell, vec2f(0.0), g.resolution - 1.0)), 0);
      next = cell + forward;
    } else {
      span = f32(2 << u32(level));
      let cells = vec2f(textureDimensions(hiz_map, level));
      cell = clamp(floor(pixel / span), vec2f(0.0), cells - 1.0);
      surface = textureLoad(hiz_map, vec2u(cell), level).r;
      next = (cell + forward) * span;
      // The last cell of a row or column reaches to the edge.
      next = select(next, g.resolution + 1.0, (forward > vec2f(0.5)) & (cell >= cells - 1.0));
    }
    let exits = (next - start.xy) / delta.xy;
    let exit = max(min(exits.x, exits.y), t) + 0.01 * pixel_t;
    let z0 = start.z + delta.z * t;
    let z1 = start.z + delta.z * min(exit, end);
    if min(z0, z1) > surface {
      t = exit;
      level = min(level + 1, levels - 1);
      continue;
    }
    // Where the ray reaches the cell's closest depth.
    var meet = t;
    if delta.z < 0.0 && z0 > surface {
      meet = (surface - start.z) / delta.z;
    }
    if level >= 0 {
      t = meet;
      level--;
      continue;
    }
    let surface_distance = view_distance(surface);
    let behind = view_distance(max(z0, z1)) - surface_distance;
    if surface > 0.0 {
      let hit_pixel = vec2u(clamp(cell, vec2f(0.0), g.resolution - 1.0));
      let uv = (start.xy + delta.xy * meet) / g.resolution;
      let hit_normal = textureLoad(normal_map, hit_pixel, 0).xyz;
      let point = world_from_depth(uv, surface);
      // A surface seen edge-on runs metres deep within one pixel.
      let footprint = 2.0 * surface_distance / (g.proj[1].y * g.resolution.y);
      let facing = abs(dot(hit_normal, normalize(point - g.camera)));
      let thickness = 0.3 + 0.02 * surface_distance + 2.0 * footprint / max(facing, 0.03);
      // Passing through within the pixel counts however steep it is. No back faces, and not the
      // surface the ray started on.
      if (z0 >= surface || behind < thickness)
        && dot(hit_normal, direction) < 0.05
        && dot(point - from_surface, normal) > 0.01 {
        // The exact crossing with the surface's plane; a depth per pixel would quantise the hit.
        let center = world_from_depth((vec2f(hit_pixel) + 0.5) / g.resolution, surface);
        let approach = dot(direction, hit_normal);
        if approach < -0.01 {
          let on_plane = origin + direction * (dot(center - origin, hit_normal) / approach);
          let exact = to_screen(g.view_proj * vec4f(on_plane, 1.0));
          if distance(exact.xy, uv * g.resolution) < 3.0 {
            return Hit(true, exact.xy / g.resolution, exact.z);
          }
        }
        return Hit(true, uv, surface);
      }
    }
    t = exit;
    // Behind something thick every pixel needs this test; the coarse levels only cost steps.
    level = select(0, -1, max(z0, z1) < surface);
  }
  return miss;
}

fn edge_fade(uv: vec2f) -> f32 {
  let d = min(uv, 1.0 - uv);
  return smoothstep(0.0, EDGE, d.x) * smoothstep(0.0, EDGE, d.y);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let q = id.xy;
  if any(q >= textureDimensions(radiance_out)) {
    return;
  }
  let packed = choose(q);
  textureStore(surface_out, q, packed);
  let s = unpack_surface(packed, q, textureDimensions(depth_map));
  var radiance = vec4f(0.0);
  var ray = vec4f(0.0);
  let p = world_position_of(s);
  if traced(s) && !on_mirror(p, s.normal) {
    let v = normalize(g.camera - p);
    // The second dimension uses another lattice, or the two correlate into visible ribs.
    var xi = vec2f(gradient_noise(vec2f(q)), fract(dot(vec2f(q), vec2f(0.754877666, 0.569840291))));
    if ANIMATE {
      // R2 sequence.
      xi += f32(g.frame % 64u) * vec2f(0.754877666, 0.569840291);
    }
    let half = sample_half(s.normal, v, alpha_of(s.roughness), fract(xi));
    var direction = reflect(-v, half);
    if dot(direction, s.normal) <= 0.0 {
      direction = reflect(-v, s.normal);
    }
    let origin = p + s.normal * (0.004 + 0.0008 * s.distance);
    let hit = march(origin, direction, s.normal, p);
    ray = vec4f(direction, MAX_DISTANCE);
    if hit.found {
      let point = world_from_depth(hit.uv, hit.depth);
      ray.w = max(length(point - p), 0.01);
      let pixel = vec2u(clamp(hit.uv * g.resolution, vec2f(0.0), g.resolution - 1.0));
      let previous = hit.uv - g.jitter - textureLoad(velocity_map, pixel, 0).xy;
      let last = textureSampleLevel(history_map, linear_clamp, previous, 0.0);
      var color = finite(last.rgb);
      color *= min(1.0, MAX_RADIANCE / max(luminance(color), 1e-4));
      var confidence = edge_fade(hit.uv) * edge_fade(previous);
      confidence *= 1.0 - smoothstep(0.75, 0.97, dot(direction, v));
      confidence *= 1.0 - smoothstep(0.75 * MAX_DISTANCE, MAX_DISTANCE, ray.w);
      confidence *= 1.0 - smoothstep(FADE_ROUGH, MAX_ROUGH, s.roughness);
      // All zero is a history nothing has been written to: no reflection rather than a black one.
      confidence *= f32(any(last != vec4f(0.0)));
      radiance = vec4f(color * confidence, confidence);
    }
  }
  textureStore(radiance_out, q, radiance);
  textureStore(ray_out, q, ray);
}
