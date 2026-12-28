// Temporal anti-aliasing and upsampling at output resolution. Colours are filtered, clipped and
// blended tonemapped (x / (1 + luma)) so that bright tubes cannot dominate and sparkle.
@group(1) @binding(0) var hdr: texture_2d<f32>;
@group(1) @binding(1) var depth: texture_depth_2d;
@group(1) @binding(2) var velocity: texture_2d<f32>;
@group(1) @binding(3) var previous: texture_2d<f32>;
@group(1) @binding(4) var out: texture_storage_2d<rgba16float, write>;
// Lens.cut: the history shows another picture.
override cut: bool = false;

fn luma(c: vec3f) -> f32 {
  return dot(c, vec3f(0.2126, 0.7152, 0.0722));
}
fn compress(c: vec3f) -> vec3f {
  return c / (1.0 + luma(c));
}
fn expand(c: vec3f) -> vec3f {
  return c / max(1.0 - luma(c), 1e-4);
}
fn to_ycocg(c: vec3f) -> vec3f {
  return vec3f(dot(c, vec3f(0.25, 0.5, 0.25)), dot(c, vec3f(0.5, 0.0, -0.5)), dot(c, vec3f(-0.25, 0.5, -0.25)));
}
fn from_ycocg(c: vec3f) -> vec3f {
  return vec3f(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z);
}

// The sky writes no velocity: reproject its direction.
fn sky_velocity(uv: vec2f) -> vec2f {
  let at = uv + g.jitter;
  let direction = (g.inv_view_proj * vec4f(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0)).xyz;
  let clip = g.prev_view_proj * vec4f(direction, 0.0);
  if clip.w <= 0.0 {
    return vec2f(0.0);
  }
  return uv - (clip.xy / clip.w * vec2f(0.5, -0.5) + 0.5);
}

// Catmull-Rom in five bilinear taps (Jimenez). Alpha is what was gathered: frames, or where the picture is enlarged
// the sum of their weights; 0 for nothing.
fn sample_previous(uv: vec2f) -> vec4f {
  let size = vec2f(textureDimensions(previous));
  let centre = floor(uv * size - 0.5) + 0.5;
  let f = uv * size - centre;
  let w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  let w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  let w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  let w3 = f * f * (-0.5 + 0.5 * f);
  let w12 = w1 + w2;
  let a = (centre - 1.0) / size;
  let b = (centre + w2 / w12) / size;
  let c = (centre + 2.0) / size;
  let middle = textureSampleLevel(previous, linear_clamp, b, 0.0);
  let weights = array<f32, 4>(w12.x * w0.y, w0.x * w12.y, w3.x * w12.y, w12.x * w3.y);
  let taps = array<vec2f, 4>(vec2f(b.x, a.y), vec2f(a.x, b.y), vec2f(c.x, b.y), vec2f(b.x, c.y));
  var sum = middle.rgb * w12.x * w12.y;
  var total = w12.x * w12.y;
  for (var i = 0; i < 4; i++) {
    sum += textureSampleLevel(previous, linear_clamp, taps[i], 0.0).rgb * weights[i];
    total += weights[i];
  }
  return vec4f(max(sum / total, vec3f(0.0)), middle.a);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(out);
  if any(id.xy >= size) {
    return;
  }
  let input = vec2i(textureDimensions(hdr));
  let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
  // The sample of internal pixel p lies at p + 0.5 - offset; `q` is this output pixel's centre.
  let q = uv * vec2f(input);
  let offset = g.jitter * vec2f(input);
  let base = vec2i(floor(q + offset));
  // Output pixels per internal pixel.
  let upscale = vec2f(size) / vec2f(input);
  let enlarged = upscale.x > 1.01;
  // A parabola through three samples along each side. It bends to no side: with the bell curve, neighbours whose
  // samples lie to the left and to the right would differ on every gradient, in a pattern of dots.
  let at = q + offset - vec2f(base) - 0.5;
  let across = array<vec2f, 3>(0.5 * at * (at - 1.0), 1.0 - at * at, 0.5 * at * (at + 1.0));
  var through = vec3f(0.0);

  var sum = vec3f(0.0);
  var total = 0.0;
  var confidence = 0.0;
  var mean = vec3f(0.0);
  var square = vec3f(0.0);
  var low = vec3f(1e9);
  var high = vec3f(-1e9);
  var closest = 0.0;
  var closest_at = clamp(base, vec2i(0), input - 1);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let p = clamp(base + vec2i(x, y), vec2i(0), input - 1);
      let color = min(max(textureLoad(hdr, p, 0).rgb, vec3f(0.0)), vec3f(64000.0));
      let d = vec2f(base + vec2i(x, y)) + 0.5 - offset - q;
      let weight = exp(-2.29 * dot(d, d)) / (1.0 + luma(color));
      sum += color * weight;
      total += weight;
      let near = d * upscale;
      confidence = max(confidence, exp(-2.29 * dot(near, near)));
      let t = to_ycocg(compress(color));
      through += t * across[x + 1].x * across[y + 1].y;
      mean += t;
      square += t * t;
      low = min(low, t);
      high = max(high, t);
      let z = textureLoad(depth, p, 0);
      if z > closest {
        closest = z;
        closest_at = p;
      }
    }
  }
  var current = compress(sum / max(total, 1e-6));
  if enlarged {
    current = from_ycocg(clamp(through, low, high));
  }

  var motion = textureLoad(velocity, closest_at, 0).xy;
  if closest == 0.0 {
    motion = sky_velocity(uv);
  }
  let from_uv = uv - motion;
  let history = sample_previous(from_uv);
  var result = current;
  // How near the closest sample lies: most of this frame's samples belong to other pixels of an enlarged picture.
  let near = select(1.0, max(confidence, 0.1), enlarged);
  var gathered = near;
  if !cut && all(from_uv >= vec2f(0.0)) && all(from_uv <= vec2f(1.0)) && history.a > 0.01 {
    let speed = length(motion * vec2f(size));
    let gamma = mix(1.0, 0.75, saturate(speed * 0.5)) * select(1.0, 1.5, enlarged);
    mean /= 9.0;
    let sigma = sqrt(max(square / 9.0 - mean * mean, vec3f(0.0)));
    let box_low = max(mean - gamma * sigma, low);
    let box_high = min(mean + gamma * sigma, high);
    let centre = 0.5 * (box_low + box_high);
    let extent = 0.5 * (box_high - box_low) + 1e-5;
    let away = to_ycocg(compress(history.rgb)) - centre;
    let outside = max(max(abs(away.x) / extent.x, abs(away.y) / extent.y), abs(away.z) / extent.z);
    var kept = from_ycocg(centre + away / max(outside, 1.0));
    // A plain average until there are enough frames for the moving one.
    let least = mix(0.08, 0.25, saturate(speed / 16.0));
    var alpha = max(least, 1.0 / (history.a + 1.0));
    gathered = min(history.a + 1.0, 32.0);
    if enlarged {
      // Where no sample is near, the box knows little of this pixel: clipping to it would take away fine lines.
      kept = mix(compress(history.rgb), kept, saturate(max(confidence, 0.2) + 0.1 * speed));
      let before = min(history.a, 0.48 / least);
      gathered = before + near;
      alpha = near / gathered;
    }
    result = mix(kept, current, alpha);
  }
  textureStore(out, id.xy, vec4f(expand(max(result, vec3f(0.0))), gathered));
}
