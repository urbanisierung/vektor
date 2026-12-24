// Paints marks into the map of traces: r torn, g pressed, b swept. The larger value stays.
struct Drawn {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) ends: vec4f,
  @location(1) @interpolate(flat) mark: vec3f, // radius, strength, kind
  @location(2) p: vec2f,
}
@group(0) @binding(0) var<uniform> grass: vec4f; // half size, a texel in metres, 0

@vertex
fn vs(@builtin(vertex_index) i: u32, @location(0) ends: vec4f, @location(1) mark: vec3f) -> Drawn {
  let corner = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  let way = ends.zw - ends.xy;
  let len = length(way);
  let along = select(vec2f(1.0, 0.0), way / max(len, 1e-5), len > 1e-4);
  let margin = mark.x + 1.5 * grass.z;
  let p = 0.5 * (ends.xy + ends.zw) + along * corner.x * (0.5 * len + margin)
    + vec2f(-along.y, along.x) * corner.y * margin;
  let ndc = p / grass.xy;
  return Drawn(vec4f(ndc.x, -ndc.y, 0.0, 1.0), ends, mark, p);
}

fn hash(p: vec2f) -> f32 {
  return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453);
}
@fragment
fn fs(in: Drawn) -> @location(0) vec4f {
  let way = in.ends.zw - in.ends.xy;
  let len2 = dot(way, way);
  let t = select(0.0, saturate(dot(in.p - in.ends.xy, way) / max(len2, 1e-8)), len2 > 1e-8);
  let off = in.p - in.ends.xy - way * t;
  // A mark finer than a texel is spread over it, weaker.
  let radius = max(in.mark.x, 0.6 * grass.z);
  let thin = min(1.0, in.mark.x / radius);
  var s = in.mark.y * mix(thin, 1.0, 0.5) * (1.0 - smoothstep(0.55 * radius, radius + 0.5 * grass.z, length(off)));
  if in.mark.z == 1.0 && in.mark.x > 0.1 {
    // Studs draw furrows along the slide.
    let across = dot(off, normalize(vec2f(-way.y, way.x) + vec2f(1e-6, 0.0)));
    let furrow = hash(vec2f(floor(across / max(0.045, 1.6 * grass.z)), floor(4.0 * atan2(way.y, way.x))));
    s *= 0.1 + 1.25 * furrow;
  }
  let k = vec3f(vec3u(u32(in.mark.z)) == vec3u(1u, 0u, 2u));
  return vec4f(saturate(s) * k, 0.0);
}
// The blades rise again: a strip a time is taken a step down.
@vertex
fn vs_rise(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, 1.0 - f32(i & 2u) * 2.0, 0.0, 1.0);
}
@fragment
fn fs_rise() -> @location(0) vec4f {
  return vec4f(0.0, 6.0 / 255.0, 0.0, 0.0);
}
