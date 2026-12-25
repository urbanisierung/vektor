// Blades of the pitch near the camera: squares from turfplan.ts, everything about a blade out of its number. The same
// positions in the prepass and the opaque pass. After turf.wgsl.
@group(1) @binding(3) var<storage, read> tiles: array<u32>;
override CORNERS: u32 = 7u;

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f, // the pitch's, for shadows
  @location(2) object: vec3f, // x across the blade, y along it
  @location(3) @interpolate(flat) material: u32,
  @location(4) color: vec3f,
  @location(5) water: f32,
  @location(6) face: vec3f, // the blade's own
  @location(7) previous_clip: vec4f, // prepass only
}

fn scramble(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn unit4(h: u32) -> vec4f {
  return vec4f(vec4u(h, h >> 8u, h >> 16u, h >> 24u) & vec4u(255u)) / 255.0;
}

fn blade_at(vertex: u32, instance: u32) -> Varying {
  let tile = tiles[instance];
  let corner = vec2f(f32(i32(tile << 16u) >> 16u), f32(i32(tile) >> 16u));
  let blade = vertex / CORNERS;
  let v = vertex % CORNERS;
  let seed = scramble(blade ^ scramble(tile));
  let a = unit4(seed);
  let b = unit4(scramble(seed));
  let place = scramble(seed ^ 0x5bd1e995u);
  let p = corner + vec2f(f32(place & 0xffffu), f32(place >> 16u)) / 65536.0;

  var out: Varying;
  let d = distance(vec3f(p.x, 0.0, p.y), g.camera);
  let far = d / turf.zoom;
  // Fewer with the distance: the last ones shrink before they go.
  let kept = turf.most * min(1.0, pow(turf.full / far, 1.6));
  let grow = saturate((kept - f32(blade)) / (0.25 * kept)) * smoothstep(0.0, 0.5, blades_at(vec3f(p.x, 0.0, p.y)));
  if grow <= 0.0 || any(abs(p) > turf.grass) {
    out.clip = vec4f(0.0, 0.0, -1.0, 1.0);
    return out;
  }
  let look = look_at(p, vec2f(0.004));
  // Tufts: neighbours share a height.
  let tuft = hash2(vec2i(floor(p / 0.06)) + 7);
  let torn = smoothstep(0.3, 0.6, look.torn + 0.3 * (a.w - 0.5));
  let height = 0.029 * look.tall * (0.6 + 0.4 * tuft + 0.45 * a.x) * grow * (1.0 - 0.85 * torn);
  let width = 0.0042 * (0.7 + 0.6 * a.y) * max(1.0, pow(far / turf.full, 0.7));

  let t = f32(v / 2u) / f32((CORNERS - 1u) / 2u);
  let across = select(select(-1.0, 1.0, (v & 1u) == 1u), 0.0, v == CORNERS - 1u);
  let turned = 6.2832 * b.x;
  let own = vec2f(cos(turned), sin(turned));
  // Laid by the mower, each a little its own way, flat where it was trodden on.
  let bow = own * (0.45 + 0.75 * b.y) + look.lean * 0.75 + own.yx * look.pressed * 1.6;
  let over = bow * height * (0.35 + 0.65 * t) * t;
  let rise = height * t * (1.0 - 0.28 * min(dot(bow, bow), 1.6) * t);
  let middle = vec3f(p.x + over.x, rise, p.y + over.y);
  let tangent = normalize(vec3f(bow.x * (0.35 + 1.3 * t), 1.0 - 0.56 * min(dot(bow, bow), 1.6) * t, bow.y * (0.35 + 1.3 * t)));
  // The broad side turns partly to the eye: edge on a blade is nothing.
  let to_eye = g.camera - middle;
  let flat_side = normalize(vec2f(to_eye.z, -to_eye.x) + vec2f(1e-4, 0.0));
  var side = vec2f(-own.y, own.x);
  side = normalize(mix(side, flat_side * select(-1.0, 1.0, dot(flat_side, side) >= 0.0), 0.55));
  let wing = vec3f(side.x, 0.0, side.y);
  let taper = 1.0 - pow(t, 2.2);
  out.world = middle + wing * across * 0.5 * width * taper;
  out.clip = g.view_proj * vec4f(out.world, 1.0);
  var n = normalize(cross(wing, tangent));
  n *= select(-1.0, 1.0, dot(n, to_eye) >= 0.0);
  out.normal = vec3f(0.0, 1.0, 0.0);
  out.face = n + wing * across * 0.6;
  out.object = vec3f(across, t, d);

  let from_eye = normalize(-to_eye);
  var color = look.color * (0.7 + 0.36 * a.z);
  // Fresh green, some gone yellow at the tip, cut straight by the mower.
  color *= mix(vec3f(0.9, 1.0, 1.0), vec3f(1.25, 1.08, 0.8), b.z);
  color = mix(color, vec3f(0.22, 0.19, 0.07), step(0.9, b.w) * 0.6 * smoothstep(0.5, 1.0, t));
  color *= mix(0.5, 1.12, smoothstep(0.0, 0.8, t)) * mix(sheen(look.lean, from_eye), 1.0, 0.35);
  // Paint is sprayed from above: tips take most of it.
  color = mix(color, CHALK, look.paint * smoothstep(0.1, 0.55, t + 0.35 * (a.w - 0.5)));
  color = mix(color, SOIL * 1.3, torn * 0.7);
  if turf.snow > 0.0 {
    let lying = turf.snow * (1.0 - 0.92 * max(look.clear, look.swept));
    color = mix(color, SNOW, smoothstep(0.35, 0.8, lying + 0.3 * (b.y - 0.5)) * smoothstep(0.35, 0.8, t));
  }
  out.water = wetness_at(look);
  color *= 1.0 - 0.26 * out.water;
  out.color = color;
  return out;
}
@vertex
fn vs_blade(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  return blade_at(vertex, instance);
}
@vertex
fn vs_blade_prepass(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  var out = blade_at(vertex, instance);
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}

const MATERIAL = 0u;
var<private> material: MaterialData;
// Leaves: light comes through them.
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.55, 0.0),
);
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}
fn surface(in: Varying) -> Surface {
  material = materials[0];
  let n = normalize(mix(normalize(in.face), vec3f(0.0, 1.0, 0.0), 0.55));
  shine = mix(0.55, 0.24, in.water) * (0.2 + 0.8 * in.object.y) * max(low_down(normalize(in.world - g.camera)), g.rain);
  var out: Surface;
  out.base = in.color;
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = mix(0.6, 0.34, sqrt(in.water));
  out.f0 = vec3f(0.04);
  out.occlusion = mix(0.35, 1.0, in.object.y);
  out.coat_roughness = 0.05;
  out.puddle = 0.0;
  return out;
}
