// One round of bounce light: every capture's picture is lit by the sun, the sky and the last round, and
// gathered into its two octahedral tiles.
@group(1) @binding(0) var albedo_atlas: texture_2d<f32>;
@group(1) @binding(1) var shape_atlas: texture_2d<f32>;
@group(1) @binding(2) var out: texture_storage_2d_array<rgba16float, write>;

const TEXELS = 6u * FACE_SIZE * FACE_SIZE;
// The narrowness of the lobe that distances are averaged over.
const DISTANCE_POWER = 40.0;
var<workgroup> light: array<vec4f, TEXELS>; // radiance times solid angle, distance

fn face_direction(face: u32, uv: vec2f) -> vec3f {
  let s = uv.x;
  let t = -uv.y;
  switch face {
    case 0u: { return vec3f(1.0, t, -s); }
    case 1u: { return vec3f(-1.0, t, s); }
    case 2u: { return vec3f(s, 1.0, -t); }
    case 3u: { return vec3f(s, -1.0, t); }
    case 4u: { return vec3f(s, t, 1.0); }
    default: { return vec3f(-s, t, -1.0); }
  }
}
struct Ray {
  direction: vec3f,
  solid: f32,
}
fn ray_of(i: u32) -> Ray {
  let face = i / (FACE_SIZE * FACE_SIZE);
  let k = i % (FACE_SIZE * FACE_SIZE);
  let uv = (vec2f(vec2u(k % FACE_SIZE, k / FACE_SIZE)) + 0.5) * 2.0 / f32(FACE_SIZE) - 1.0;
  let d = face_direction(face, uv);
  let l2 = dot(d, d);
  return Ray(d / sqrt(l2), 1.0 / (l2 * sqrt(l2)));
}
fn oct_decode(e: vec2f) -> vec3f {
  var n = vec3f(e, 1.0 - abs(e.x) - abs(e.y));
  if n.z < 0.0 {
    n = vec3f((1.0 - abs(n.yx)) * select(vec2f(-1.0), vec2f(1.0), n.xy >= vec2f(0.0)), n.z);
  }
  return normalize(n);
}

fn lit(capture: u32, at: vec3f, i: u32) -> vec4f {
  let face = i / (FACE_SIZE * FACE_SIZE);
  let k = i % (FACE_SIZE * FACE_SIZE);
  let tile = vec2u(capture % day.volume_columns * 3u + face % 3u, capture / day.volume_columns * 2u + face / 3u);
  let texel = tile * FACE_SIZE + vec2u(k % FACE_SIZE, k / FACE_SIZE);
  let shape = textureLoad(shape_atlas, texel, 0);
  let ray = ray_of(i);
  let farthest = 1.5 * length(day.volume_step);
  if shape.z == 0.0 {
    var sky = vec3f(0.0);
    if day.sky > 0.0 {
      sky = sky_radiance(ray.direction, 0.3);
    }
    if floods.on != 0u && ray.direction.y < 0.0 {
      // The pitch is drawn by others: here is its light.
      let hit = at.xz - ray.direction.xz * (at.y / ray.direction.y);
      if at.y > 0.0 && all(abs(hit) < floods.pitch) {
        return vec4f(pitch_radiance(), min(-at.y / ray.direction.y, farthest));
      }
    }
    return vec4f(sky, farthest);
  }
  let albedo = textureLoad(albedo_atlas, texel, 0);
  if albedo.a < 0.5 {
    // The inside of something: no answer, only counted. Single texels see it through seams.
    return vec4f(0.0, 0.0, 0.0, -1.0);
  }
  let n = oct_decode(shape.xy);
  let p = at + ray.direction * shape.z;
  var arriving = vec3f(0.0);
  let nl = dot(n, day.sun_direction);
  if day.sun_on > 0.0 && nl > 0.0 {
    // Only the last cascade is sure to cover what the camera does not see.
    let last = day.cascades - 1u;
    let off = p + n * (0.03 + 1.5 * day.scales[last].x);
    let uv = sun_uv(last, off);
    var open = vec3f(1.0);
    if sun_inside(uv) > 0.0 {
      open = sun_cascade(last, off, vec3f(0.0), uv);
    }
    arriving = day.sun_color * open * (nl / PI);
  }
  arriving += flood_diffuse(p, n);
  if day.volume_on > 0.0 {
    arriving += indirect_light(p, n);
  }
  return vec4f(albedo.rgb * (arriving + shape.w), min(shape.z, farthest));
}

fn store(tile: vec2u, at: vec2i, layer: u32, value: vec4f) {
  let origin = vec2i(tile) * 10 + 1;
  textureStore(out, origin + at, layer, value);
  // The border repeats what lies across the fold.
  let far = 7 - at;
  let on_x = at.x == 0 || at.x == 7;
  let on_y = at.y == 0 || at.y == 7;
  let past = select(vec2i(8), vec2i(-1), at == vec2i(0));
  if on_y {
    textureStore(out, origin + vec2i(far.x, past.y), layer, value);
  }
  if on_x {
    textureStore(out, origin + vec2i(past.x, far.y), layer, value);
  }
  if on_x && on_y {
    textureStore(out, origin + select(vec2i(-1), vec2i(8), at == vec2i(0)), layer, value);
  }
}

@compute @workgroup_size(64)
fn main(@builtin(workgroup_id) group: vec3u, @builtin(local_invocation_index) local: u32) {
  let count = day.volume_count;
  let capture = group.x + group.y * day.volume_columns;
  if capture >= count.x * count.y * count.z {
    return;
  }
  let cell = vec3u(capture % count.x, (capture / count.x) % count.y, capture / (count.x * count.y));
  let at = day.volume_min + vec3f(cell) * day.volume_step;
  for (var i = local; i < TEXELS; i += 64u) {
    light[i] = lit(capture, at, i);
  }
  workgroupBarrier();

  let texel = vec2u(local % 8u, local / 8u);
  let n = oct_decode((vec2f(texel) + 0.5) / 4.0 - 1.0);
  var sum = vec3f(0.0);
  var total = 0.0;
  var distances = vec2f(0.0);
  var weights = 0.0;
  var backs = 0u;
  for (var i = 0u; i < TEXELS; i++) {
    let ray = ray_of(i);
    let value = light[i];
    if value.w < 0.0 {
      backs++;
      continue;
    }
    let cosine = max(dot(ray.direction, n), 0.0);
    sum += value.rgb * cosine * ray.solid;
    total += cosine * ray.solid;
    let weight = pow(cosine, DISTANCE_POWER) * ray.solid;
    let d = value.w;
    distances += vec2f(d, d * d) * weight;
    weights += weight;
  }
  // A capture that sees many insides stands in something solid, or almost.
  let valid = f32(backs * 8u < TEXELS);
  let tile = vec2u(capture % day.volume_columns, capture / day.volume_columns);
  store(tile, vec2i(texel), 0u, vec4f(min(sum / max(total, 1e-6), vec3f(60000.0)), valid));
  store(tile, vec2i(texel), 1u, vec4f(distances / max(weights, 1e-6), 0.0, 0.0));
}
