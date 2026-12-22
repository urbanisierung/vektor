// Specular and coat terms. Roughness is perceptual; alpha is its square.

fn fresnel(f0: vec3f, cos_angle: f32) -> vec3f {
  return f0 + (1.0 - f0) * pow(1.0 - saturate(cos_angle), 5.0);
}

// Split-sum environment BRDF, analytic fit (Karis, after Lazarov): scale and bias of f0.
fn env_terms(roughness: f32, nv: f32) -> vec2f {
  let r = roughness * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
  let a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  return vec2f(-1.04, 1.04) * a004 + r.zw;
}

// Puts back the energy a single bounce loses on rough surfaces; `terms` sum to that single bounce.
fn compensation(f0: vec3f, terms: vec2f) -> vec3f {
  return 1.0 + f0 * (1.0 / clamp(terms.x + terms.y, 0.05, 1.0) - 1.0);
}

// A lamp as the specular lobe sees it: its nearest point to the mirror ray, and how much the lamp's
// size widens (a sphere) and stretches (a tube) the highlight.
struct Lamp {
  to_light: vec3f,
  widening: f32, // added to alpha
  stretch: f32, // half length over distance
}

const LAMP_RADIUS = 0.06;

fn lamp(index: u32, p: vec3f, to_light: vec3f, r: vec3f) -> Lamp {
  let light = lights[index];
  var to = light.position - p;
  var half_length = 0.0;
  if light.kind > 1.5 {
    half_length = light.shape;
    let start = to - light.direction * half_length;
    let span = light.direction * (2.0 * half_length);
    let along = dot(r, span);
    let t = (dot(r, start) * along - dot(start, span)) / max(dot(span, span) - along * along, 1e-4);
    to = start + span * saturate(t);
  }
  let d = max(length(to), 0.1);
  let direction = select(to_light, to / d, light.kind > 1.5);
  return Lamp(direction, 0.5 * LAMP_RADIUS / d, half_length / d);
}

// GGX with height-correlated Smith visibility, times the cosine. Without Fresnel.
fn ggx(n: vec3f, v: vec3f, l: vec3f, roughness: f32, source: Lamp) -> f32 {
  let nl = dot(n, l);
  if nl <= 0.0 {
    return 0.0;
  }
  let base_alpha = max(roughness * roughness, 0.002);
  let alpha = min(base_alpha + source.widening, 1.0);
  let a2 = alpha * alpha;
  let h = normalize(v + l);
  let nh = saturate(dot(n, h));
  // 1 - nh^2 from the cross product keeps its precision at the peak of a smooth lobe.
  let off = cross(n, h);
  let q = dot(off, off) + nh * nh * a2;
  let d = a2 / (PI * q * q);
  let nv = max(dot(n, v), 1e-3);
  let vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2));
  return d * vis * nl * alpha / (alpha + source.stretch);
}

// Metallic flakes: a random tilt per cell of the object, about 0.8 mm up close.
const FLAKE_SIZE = 0.0008;
const FLAKE_TILT = 0.27;
const FLAKE_ROUGHNESS = 0.22;

fn flake_cell(p: vec3f, size: f32) -> vec3f {
  var q = vec3u(vec3i(floor(p / size))) * vec3u(1597334673u, 3812015801u, 2798796415u);
  let n = (q.x ^ q.y ^ q.z) * 1597334673u;
  q = vec3u(n, n * 16807u, n * 48271u);
  return vec3f(q >> vec3u(8u)) / 8388608.0 - 1.0;
}

struct Flakes {
  a: vec3f, // two octaves of flake normals, blended by `mix` so that neither aliases
  b: vec3f,
  mix: f32,
  strength: f32, // 0 where flakes are too small to tell apart
}

// `footprint` is the size of a pixel on the surface in metres.
fn flakes(n: vec3f, object: vec3f, footprint: f32) -> Flakes {
  let level = max(log2(footprint / FLAKE_SIZE), 0.0);
  let size = FLAKE_SIZE * exp2(floor(level));
  return Flakes(
    normalize(n + flake_cell(object, size) * FLAKE_TILT),
    normalize(n + flake_cell(object, size * 2.0) * FLAKE_TILT),
    fract(level),
    1.0 - smoothstep(2.5, 4.5, level),
  );
}
