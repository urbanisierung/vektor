// A city's rivers and bay at height 0, on rings around the camera: only the picture moves. After common.wgsl.
struct Harbour {
  wind: vec2f, // metres per second, where it blows to
  rings: u32,
  spokes: u32,
  start: f32, // metres, of the innermost ring
  level: f32, // how high the water stands: 0 but in a flood
  flow: f32, // metres per second that 1 in `flow_map` stands for, 0: nothing flows
}
@group(1) @binding(0) var<uniform> harbour: Harbour;

const WATER_END = 60000.0;
const CHOP = 5u;
// Direction against the wind's, wave length and height in metres for a wind of 5 m/s.
const CHOPS = array<vec4f, 5>(
  vec4f(0.98, 0.17, 14.0, 0.07), vec4f(0.91, -0.42, 9.1, 0.05), vec4f(0.79, 0.61, 5.6, 0.032),
  vec4f(0.99, -0.1, 3.4, 0.018), vec4f(0.62, -0.78, 2.1, 0.01),
);

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f, // the place at rest
  @location(3) @interpolate(flat) material: u32,
  @location(4) previous_clip: vec4f, // prepass only
}

fn water_at(vertex: u32) -> Varying {
  // Outwards, so that near waves hide those behind them before these are shaded.
  let piece = vertex / 6u;
  let corner = vertex % 6u;
  let out_one = u32(corner == 2u || corner == 4u || corner == 5u);
  let round_one = u32(corner == 1u || corner == 2u || corner == 4u);
  let ring = piece / harbour.spokes + out_one;
  let turn = 6.2831853 * (f32(piece % harbour.spokes + round_one) + 0.5 * f32(ring % 2u)) / f32(harbour.spokes);
  let e = f32(ring) / f32(harbour.rings);
  let radius = select(0.0, harbour.start * pow(WATER_END / harbour.start, e), ring > 0u);
  let xz = g.camera.xz + radius * vec2f(cos(turn), sin(turn));
  let spacing = max(radius * 0.11, 0.4);
  var p = vec3f(xz.x, harbour.level, xz.y);
  var tilt = vec2f(0.0);
  if spacing < 7.0 {
    let speed = length(harbour.wind);
    let along = select(vec2f(1.0, 0.0), harbour.wind / speed, speed > 0.1);
    let strength = clamp(speed / 5.0, 0.2, 1.9);
    var list = CHOPS;
    for (var i = 0u; i < CHOP; i++) {
      let w = list[i];
      let dir = vec2f(w.x * along.x - w.y * along.y, w.x * along.y + w.y * along.x);
      let k = 6.2831853 / w.z;
      let height = w.w * strength * smoothstep(2.0 * spacing, 5.0 * spacing, w.z);
      let phase = k * dot(dir, xz) - sqrt(9.81 * k) * g.time + f32(i) * 1.7;
      p += vec3f(dir.x * cos(phase) * height * -0.7, height * sin(phase), dir.y * cos(phase) * height * -0.7);
      tilt += dir * (k * height * cos(phase));
    }
  }
  var out: Varying;
  out.clip = g.view_proj * vec4f(p, 1.0);
  out.world = p;
  out.normal = vec3f(-tilt.x, 1.0, -tilt.y);
  out.object = vec3f(xz.x, 0.0, xz.y);
  return out;
}
@vertex
fn vs_water(@builtin(vertex_index) vertex: u32) -> Varying {
  return water_at(vertex);
}
@vertex
fn vs_water_prepass(@builtin(vertex_index) vertex: u32) -> Varying {
  var out = water_at(vertex);
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}
