// Neighbours' rays reused for this texel's BRDF (Stachowiak 2015). The BRDF shapes the filter, which
// stretches reflections on rough floors seen at a grazing angle.
override ANIMATE: bool;
@group(1) @binding(0) var surface_map: texture_2d<u32>;
@group(1) @binding(1) var radiance_map: texture_2d<f32>;
@group(1) @binding(2) var ray_map: texture_2d<f32>;
@group(1) @binding(3) var out: texture_storage_2d<rgba16float, write>;
// Mean distance to what is reflected, 0 for nothing.
@group(1) @binding(4) var hit_out: texture_storage_2d<r32float, write>;

const SAMPLES = 12;
const MAX_RADIUS = 24.0;

struct Sum {
  color: vec3f,
  color_weight: f32,
  confidence: f32,
  hit: f32,
  weight: f32,
}

fn add(sum: ptr<function, Sum>, value: vec4f, hit: f32, w: f32) {
  // Weighted down by brightness, so single bright rays do not sparkle.
  let color = value.rgb / max(value.a, 1e-4);
  let bright = w / (1.0 + luminance(color));
  (*sum).color += value.rgb * bright;
  (*sum).color_weight += value.a * bright;
  (*sum).confidence += value.a * w;
  (*sum).hit += hit * value.a * w;
  (*sum).weight += w;
}

fn resolve(sum: Sum) -> vec4f {
  let confidence = sum.confidence / max(sum.weight, 1e-8);
  return vec4f(sum.color / max(sum.color_weight, 1e-8) * confidence, confidence);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let q = id.xy;
  if any(q >= textureDimensions(out)) {
    return;
  }
  let size = vec2u(g.resolution);
  let last = vec2i(textureDimensions(out)) - 1;
  let s = unpack_surface(textureLoad(surface_map, q, 0), q, size);
  var sum: Sum;
  if !traced(s) {
    // Grown by one texel so bilinear reads along an edge do not mix in nothing.
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let other = vec2u(clamp(vec2i(q) + vec2i(x, y), vec2i(0), last));
        let hit = textureLoad(ray_map, other, 0).w;
        if hit > 0.0 {
          add(&sum, textureLoad(radiance_map, other, 0), hit, 1.0);
        }
      }
    }
    textureStore(out, q, resolve(sum));
    textureStore(hit_out, q, vec4f(0.0));
    return;
  }
  let p = world_position_of(s);
  let v = normalize(g.camera - p);
  let nv = max(dot(s.normal, v), 1e-3);
  let a = alpha_of(s.roughness);
  let hit = textureLoad(ray_map, q, 0).w;
  // The lobe's footprint around the hit, seen through the reflector.
  let spread = a * hit / (s.distance + hit);
  let radius = min(spread * g.proj[1].y * 0.5 * g.resolution.y, MAX_RADIUS);
  var turn = gradient_noise(vec2f(q) + vec2f(11.0, 59.0));
  if ANIMATE {
    turn = fract(turn + f32(g.frame % 16u) * 0.618034);
  }
  let count = select(0, SAMPLES, radius > 0.5);
  for (var i = 0; i <= count; i++) {
    var other = q;
    var t = s;
    if i > 0 {
      let angle = (f32(i) + turn) * 2.39996323;
      let r = sqrt((f32(i) - 0.5) / f32(SAMPLES)) * max(radius, 1.0);
      let at = vec2i(round(vec2f(q) + vec2f(cos(angle), sin(angle)) * r));
      other = vec2u(clamp(at, vec2i(0), last));
      t = unpack_surface(textureLoad(surface_map, other, 0), other, size);
      if !traced(t) {
        continue;
      }
    }
    let ray = textureLoad(ray_map, other, 0);
    let p_other = world_position_of(t);
    let l = normalize(p_other + ray.xyz * ray.w - p);
    let nl = dot(s.normal, l);
    if i > 0 && nl <= 0.0 {
      continue;
    }
    // How likely the neighbour was to shoot this ray, against how much this texel wants it.
    let v_other = normalize(g.camera - p_other);
    let nv_other = max(dot(t.normal, v_other), 1e-3);
    let a_other = alpha_of(t.roughness);
    let h_other = normalize(v_other + ray.xyz);
    let pdf = ggx_d(saturate(dot(t.normal, h_other)), a_other) * smith_g1(nv_other, a_other) / (4.0 * nv_other);
    let h = normalize(v + l);
    let brdf = ggx_d(saturate(dot(s.normal, h)), a) * smith_g1(max(nl, 1e-3), a) * smith_g1(nv, a) / (4.0 * nv);
    var w = min(brdf / max(pdf, 1e-6), 4.0);
    if i > 0 {
      let plane = abs(dot(p_other - p, s.normal)) / (0.02 * s.distance + 0.02);
      w *= exp(-plane * plane) * pow(max(dot(s.normal, t.normal), 0.0), 16.0)
        * saturate(1.0 - abs(s.roughness - t.roughness) * 8.0);
    } else {
      w = max(w, 0.05);
    }
    add(&sum, textureLoad(radiance_map, other, 0), ray.w, w);
  }
  textureStore(out, q, resolve(sum));
  textureStore(hit_out, q, vec4f(sum.hit / max(sum.confidence, 1e-8), 0.0, 0.0, 0.0));
}
