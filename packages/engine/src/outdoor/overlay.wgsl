// Marks laid over the finished picture by their place in the world: shapes, and a map of values. Drawn on the canvas after
// the grade, so that colours are what was asked for by day and by night, and edges are sharp at any render scale.
@group(1) @binding(0) var depth_map: texture_depth_2d;

struct Place {
  world: vec3f,
  distance: f32, // along the view; 0: sky
}
// What the picture shows at a place of the canvas. Reversed depth is linear over the screen for a plane, so blending four
// texels is exact there and takes the jitter out; at an edge the nearest texel counts.
fn seen_at(uv: vec2f) -> Place {
  let size = vec2f(textureDimensions(depth_map));
  let jittered = uv + g.jitter;
  let q = clamp(jittered * size - 0.5, vec2f(0.0), size - 1.001);
  let i = vec2u(q);
  let f = q - vec2f(i);
  let most = vec2u(size) - 1u;
  let a = textureLoad(depth_map, i, 0);
  let b = textureLoad(depth_map, min(i + vec2u(1u, 0u), most), 0);
  let c = textureLoad(depth_map, min(i + vec2u(0u, 1u), most), 0);
  let d = textureLoad(depth_map, min(i + vec2u(1u, 1u), most), 0);
  let low = min(min(a, b), min(c, d));
  let high = max(max(a, b), max(c, d));
  var depth = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  if high > low * 1.3 {
    depth = textureLoad(depth_map, vec2u(clamp(round(q), vec2f(0.0), size - 1.0)), 0);
  }
  if depth <= 0.0 {
    return Place(vec3f(0.0, -1e6, 0.0), 0.0);
  }
  return Place(world_from_depth(jittered, depth), view_distance(depth));
}
// Metres of a pixel of the canvas at view distance 1.
fn pixel() -> f32 {
  return 2.0 / (g.proj[1][1] * layer.canvas.y);
}

struct Layer {
  canvas: vec2f,
  shown: f32,
  time: f32,
}
@group(1) @binding(1) var<uniform> layer: Layer;

// --- Shapes ---
struct Shape {
  a: vec2f,
  b: vec2f,
  c: vec2f,
  size: vec2f,
  low: f32,
  high: f32,
  kind: f32,
  style: f32,
  fill: vec4f,
  line: vec4f,
}
@group(1) @binding(2) var<storage, read> shapes: array<Shape>;

const DISC = 0u; // a: middle, size.x: radius
const PLATE = 1u; // a: middle, b: unit vector along, c.x: radius of the corners, size: halves along and across
const WAY = 2u; // a, b, c: quadratic curve, size.x: half width
const THREAD = 3u; // the same, size.x: half width, at least size.y pixels
const BODY = 4u; // a plate and what stands on it from low to high, outlined as it is seen

const STRIPES = 1u;
const DASHES = 2u;
const ARROWS = 3u;

struct Mark {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) shape: u32,
}

@vertex
fn vs_shape(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Mark {
  let s = shapes[instance];
  let kind = u32(s.kind);
  var middle = s.a;
  var along = vec2f(1.0, 0.0);
  var half = s.size.xx;
  if kind == PLATE || kind == BODY {
    along = s.b;
    half = s.size;
  } else if kind == WAY || kind == THREAD {
    let way = s.c - s.a;
    let long = length(way);
    if long > 0.01 {
      along = way / long;
    }
    let across = vec2f(-along.y, along.x);
    // The curve stays within its three points, and half as far out as the middle one.
    let bend = s.b - s.a;
    let u = dot(bend, along);
    let v = 0.5 * dot(bend, across);
    let least = min(0.0, u);
    let most = max(long, u);
    middle = s.a + along * 0.5 * (least + most) + across * 0.5 * v;
    half = vec2f(0.5 * (most - least), 0.5 * abs(v)) + s.size.x;
  }
  let away = distance(g.camera, vec3f(middle.x, s.low, middle.y)) + length(half);
  half += (6.0 + s.size.y * f32(kind == THREAD)) * pixel() * away + 0.2;
  // The far sides of a box, so that it is drawn with the camera inside, too.
  let face = vertex / 6u;
  let axis = face / 2u;
  let positive = (face & 1u) == 1u;
  let corner = vertex % 6u;
  var c = vec2f(f32((0x16u >> corner) & 1u), f32((0x34u >> corner) & 1u));
  if !positive {
    c = c.yx;
  }
  var t = vec3f(0.0);
  t[axis] = select(0.0, 1.0, positive);
  t[(axis + 1u) % 3u] = c.x;
  t[(axis + 2u) % 3u] = c.y;
  let across = vec2f(-along.y, along.x);
  let xz = middle + along * mix(-half.x, half.x, t.x) + across * mix(-half.y, half.y, t.z);
  let y = mix(s.low - 1.0, s.high + 1.0, t.y);
  return Mark(g.view_proj * vec4f(xz.x, y, xz.y, 1.0), instance);
}

struct Near {
  distance: f32,
  t: f32,
}
// To a quadratic curve (after Inigo Quilez).
fn curve_distance(p: vec2f, a: vec2f, b: vec2f, c: vec2f) -> Near {
  let u = b - a;
  let v = a - 2.0 * b + c;
  let d = a - p;
  let vv = dot(v, v);
  if vv < 1e-3 * max(dot(c - a, c - a), 1.0) {
    let way = c - a;
    let t = saturate(dot(p - a, way) / max(dot(way, way), 1e-6));
    return Near(length(p - a - way * t), t);
  }
  let k = 1.0 / vv;
  let kx = k * dot(u, v);
  let ky = k * (2.0 * dot(u, u) + dot(d, v)) / 3.0;
  let kz = k * dot(d, u);
  let m = ky - kx * kx;
  let n = kx * (2.0 * kx * kx - 3.0 * ky) + kz;
  let h = n * n + 4.0 * m * m * m;
  var ts: vec2f;
  if h >= 0.0 {
    let r = sqrt(h);
    let x = (vec2f(r, -r) - n) / 2.0;
    let e = sign(x) * pow(abs(x), vec2f(1.0 / 3.0));
    ts = saturate(vec2f(e.x + e.y - kx));
  } else {
    let z = sqrt(-m);
    let w = acos(clamp(n / (m * z * 2.0), -1.0, 1.0)) / 3.0;
    let q = vec2f(cos(w), sin(w) * 1.732050808);
    ts = saturate(vec2f(q.x + q.x, -q.y - q.x) * z - kx);
  }
  let one = d + (2.0 * u + v * ts.x) * ts.x;
  let two = d + (2.0 * u + v * ts.y) * ts.y;
  let l = vec2f(dot(one, one), dot(two, two));
  return Near(sqrt(min(l.x, l.y)), select(ts.y, ts.x, l.x < l.y));
}
fn plate_distance(s: Shape, p: vec2f, round: f32) -> f32 {
  let q = p - s.a;
  let own = abs(vec2f(dot(q, s.b), dot(q, vec2f(-s.b.y, s.b.x)))) - s.size + round;
  return length(max(own, vec2f(0.0))) + min(max(own.x, own.y), 0.0) - round;
}
fn in_body(s: Shape, uv: vec2f) -> f32 {
  let p = seen_at(uv).world;
  return f32(p.y > s.low && p.y < s.high && plate_distance(s, p.xz, 0.0) < 0.0);
}

@fragment
fn fs_shape(in: Mark) -> @location(0) vec4f {
  let uv = in.position.xy / layer.canvas;
  let p = seen_at(uv);
  let s = shapes[in.shape];
  let kind = u32(s.kind);
  let style = u32(s.style);
  let px = pixel() * p.distance;
  var d = 1e6; // to the edge, negative within
  var along = 0.0;
  var side = 0.0;
  var half = s.size.x;
  if kind == DISC {
    d = distance(p.world.xz, s.a) - s.size.x;
    along = p.world.x;
  } else if kind == PLATE || kind == BODY {
    d = plate_distance(s, p.world.xz, s.c.x);
    along = dot(p.world.xz - s.a, s.b);
  } else {
    let near = curve_distance(p.world.xz, s.a, s.b, s.c);
    if kind == THREAD {
      half = max(half, 0.5 * s.size.y * px);
    }
    d = near.distance - half;
    side = near.distance;
    // Even enough for dashes: the arc's length by its three points.
    along = near.t * 0.5 * (distance(s.a, s.c) + distance(s.a, s.b) + distance(s.b, s.c));
  }
  // Metres a pixel spans here, more on ground seen flat.
  let wide = clamp(fwidth(d), 0.5 * px, 12.0 * px + 1e-4);
  if p.distance <= 0.0 || p.world.y < s.low || p.world.y > s.high {
    discard;
  }
  let within = saturate(0.5 - d / wide);
  if kind == BODY {
    // The outline of what is seen of it.
    var sum = 0.0;
    let reach = 1.6 * max(layer.canvas.y / 1080.0, 1.0) / layer.canvas;
    for (var i = 0u; i < 8u; i++) {
      let turn = f32(i) * 0.785398;
      sum += in_body(s, uv + vec2f(cos(turn), sin(turn)) * reach);
    }
    let own = in_body(s, uv);
    let edge = smoothstep(0.0, 0.5, 1.0 - abs(sum / 4.0 - 1.0));
    let ink = max(s.line.a * edge, s.fill.a * own) * layer.shown;
    return vec4f(select(s.fill.rgb, s.line.rgb, s.line.a * edge > s.fill.a * own) * ink, ink);
  }
  var fill = s.fill.a * within;
  // A little stronger towards the edge, so that the shape reads over any ground.
  fill *= 0.72 + 0.45 * exp(min(d, 0.0) / max(0.12 * half, 1.5));
  let run = along - 7.0 * layer.time;
  if style == STRIPES {
    let bar = fract((p.world.x + p.world.z) / 7.0);
    let soft = clamp(wide / 7.0, 0.01, 0.5);
    fill *= mix(0.45, 1.5, smoothstep(0.25 - soft, 0.25 + soft, abs(bar - 0.5)));
  } else if style == DASHES {
    let soft = clamp(wide / 12.0, 0.01, 0.5);
    fill *= mix(0.12, 1.0, smoothstep(0.25 - soft, 0.25 + soft, abs(fract(run / 12.0) - 0.5)));
  } else if style == ARROWS {
    let soft = clamp(wide / 14.0, 0.01, 0.5);
    fill *= mix(0.3, 1.5, smoothstep(0.3 - soft, 0.3 + soft, abs(fract((run + side) / 14.0) - 0.5)));
  }
  let band = max(0.3, 1.8 * wide);
  var line = s.line.a * within * saturate((d + band) / wide + 0.5);
  if kind == PLATE {
    // Many small ones from afar become an even field, not a net.
    line *= saturate(min(s.size.x, s.size.y) / (4.0 * band) - 0.2);
  }
  let ink = saturate(line + saturate(fill) * (1.0 - line));
  let color = s.line.rgb * line + s.fill.rgb * saturate(fill) * (1.0 - line);
  return vec4f(color, ink) * layer.shown;
}

// --- Values over the land ---
struct Field {
  corner: vec2f,
  side: f32,
  pale: f32,
}
@group(1) @binding(2) var<uniform> field: Field;
@group(1) @binding(3) var values: texture_2d<f32>;
@group(1) @binding(4) var ramp: texture_2d<f32>;

@vertex
fn vs_field(@builtin(vertex_index) i: u32) -> Fullscreen {
  return fullscreen(i);
}
// Smooth over the squares, by a cubic B-spline: the value, and how much there is of any. Squares with 0 are empty, and so do not
// darken those beside them.
fn value_at(place: vec2f) -> vec2f {
  let size = vec2f(textureDimensions(values));
  let q = place * size - 0.5;
  let i = floor(q);
  let f = q - i;
  let w0 = f * (f * (3.0 - f) - 3.0) + 1.0;
  let w1 = f * f * (3.0 * f - 6.0) + 4.0;
  let w3 = f * f * f;
  let w2 = 6.0 - w0 - w1 - w3;
  let across = array(w0.x, w1.x, w2.x, w3.x);
  let along = array(w0.y, w1.y, w2.y, w3.y);
  let last = vec2i(size) - 1;
  var sum = vec2f(0.0);
  for (var k = 0; k < 16; k++) {
    let at = clamp(vec2i(i) + vec2i(k & 3, k >> 2u) - 1, vec2i(0), last);
    let v = textureLoad(values, at, 0).r;
    sum += across[k & 3] * along[k >> 2u] * vec2f(v, f32(v > 0.0));
  }
  return vec2f(sum.x / max(sum.y, 1e-4), sum.y / 36.0);
}
@fragment
fn fs_field(in: Fullscreen) -> @location(0) vec4f {
  let p = seen_at(in.uv);
  if p.distance <= 0.0 {
    return vec4f(0.0);
  }
  let pale = vec3f(0.8, 0.81, 0.82);
  let place = (p.world.xz - field.corner) / field.side;
  let inside = min(min(place.x, place.y), min(1.0 - place.x, 1.0 - place.y)) * field.side;
  let v = value_at(clamp(place, vec2f(0.0), vec2f(1.0)));
  let at = (v.x * 255.0 + 0.5) / 256.0;
  var tint = textureSampleLevel(ramp, linear_clamp, vec2f(at, 0.5), 0.0);
  tint.a *= saturate(inside / 16.0) * smoothstep(0.15, 0.6, v.y);
  let ink = tint.a + field.pale * (1.0 - tint.a);
  let color = tint.rgb * tint.a + pale * field.pale * (1.0 - tint.a);
  return vec4f(color, ink) * layer.shown;
}
