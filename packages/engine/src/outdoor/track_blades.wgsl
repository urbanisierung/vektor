// Grass beside the road near the camera, and pebbles where there is gravel: square metres from trackplan.ts, everything about a
// blade out of its number. After track.wgsl.
override CORNERS: u32 = 7u;

struct Square {
  @location(0) a: vec4f, // corners on the ground: here, outwards, ahead, both; in w: s, beyond, side, -
  @location(1) b: vec4f,
  @location(2) c: vec4f,
  @location(3) d: vec4f,
}
struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f, // the ground's, for shadows
  @location(2) object: vec3f, // x across the blade, y along it, z 1 for a pebble
  @location(3) @interpolate(flat) material: u32,
  @location(4) color: vec3f,
  @location(5) water: f32,
  @location(6) face: vec3f, // its own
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

fn blade_at(vertex: u32, q: Square) -> Varying {
  let blade = vertex / CORNERS;
  let v = vertex % CORNERS;
  let own_square = u32(q.a.w) * 128u + u32(q.b.w) * 2u + u32(q.c.w > 0.0);
  let seed = scramble(blade ^ scramble(own_square));
  let a = unit4(seed);
  let b = unit4(scramble(seed));
  let lot = scramble(seed ^ 0x5bd1e995u);
  let uv = vec2f(f32(lot & 0xffffu), f32(lot >> 16u)) / 65536.0; // outwards, ahead
  let ground = mix(mix(q.a.xyz, q.b.xyz, uv.x), mix(q.c.xyz, q.d.xyz, uv.x), uv.y);
  let s = q.a.w + uv.y;
  let beyond = q.b.w + uv.x;
  let right = q.c.w > 0.0;

  var out: Varying;
  out.clip = vec4f(0.0, 0.0, -1.0, 1.0);
  let d = distance(ground, g.camera);
  let far = d / track.zoom;
  let kept = track.most * min(1.0, pow(track.full / far, 1.6));
  let grow = saturate((kept - f32(blade)) / (0.25 * kept)) * smoothstep(0.0, 0.5, blades_at(ground));
  if grow <= 0.0 {
    return out;
  }
  let shares = cover_at(s, beyond, right);
  let hard = shares.r + shares.b + shares.a;
  let fringe = (noise(ground.xz * 1.1) - 0.5) * 0.34 + (noise(ground.xz * 6.1) - 0.5) * 0.14;
  let sown = 1.0 - hard - shares.g + 0.16 * fringe;
  let to_eye = g.camera - ground;
  let up = normalize(cross(q.c.xyz - q.a.xyz, q.b.xyz - q.a.xyz) * select(1.0, -1.0, right));
  let level = up * sign(up.y);
  out.normal = level;
  let fact_line = fact(s, 1);

  if shares.g + 0.10 * fringe > 0.5 {
    // One in twelve is a stone that lies on top.
    if (blade % 12u) != 0u || far > 14.0 {
      return out;
    }
    let size = (0.009 + 0.02 * a.x * a.x) * grow;
    let view = normalize(to_eye);
    let side = normalize(cross(vec3f(0.0, 1.0, 0.0), view));
    let top = cross(view, side);
    // A flat fan of its corners, in the order of the strip.
    let row = f32(v / 2u) / f32((CORNERS - 1u) / 2u);
    let hand = select(select(-1.0, 1.0, (v & 1u) == 1u), 0.0, v == CORNERS - 1u);
    let turn = mix(-1.1, 1.571, row);
    let rim = vec2f(hand * cos(turn), sin(turn)) * (0.85 + 0.3 * fract(a.y * 7.0 + f32(v) * 0.37));
    out.world = ground + level * size * 0.45 + (side * rim.x * (0.8 + 0.5 * b.x) + top * rim.y * 0.7) * size;
    out.clip = g.view_proj * vec4f(out.world, 1.0);
    out.face = normalize(side * rim.x * 0.8 + top * rim.y * 0.9 + view * 0.45);
    out.object = vec3f(hand, 1.0, 1.0);
    out.color = track.gravel * (0.55 + 0.8 * b.y) * mix(vec3f(0.92, 0.97, 1.05), vec3f(1.08, 1.0, 0.9), b.z);
    out.water = state_at(s).x;
    out.color *= 1.0 - 0.3 * out.water;
    return out;
  }
  if sown < 0.5 {
    return out;
  }
  let load = saturate(abs(fact_line.w) * 45.0 + 0.5 * fact_line.z);
  let torn = torn_at(ground.xz, beyond, saturate(hard + 0.5 * shares.g), load);
  let tuft = hash2(vec2i(floor(ground.xz / 0.11)) + 7);
  let rank = noise(ground.xz / 3.7 + 30.0);
  // Higher under the barriers, where no mower gets.
  let tall = 0.045 + 0.03 * rank;
  let height = tall * (0.55 + 0.5 * tuft + 0.5 * a.x) * grow * (1.0 - 0.9 * torn);
  let width = 0.0052 * (0.7 + 0.6 * a.y) * max(1.0, pow(far / track.full, 0.75));
  let t = f32(v / 2u) / f32((CORNERS - 1u) / 2u);
  let across = select(select(-1.0, 1.0, (v & 1u) == 1u), 0.0, v == CORNERS - 1u);
  let turned = 6.2832 * b.x;
  let own = vec2f(cos(turned), sin(turned));
  let breeze = 0.16 * sin(g.time * 2.3 + ground.x * 0.7 + ground.z * 0.5 + 2.0 * a.z) * smoothstep(12.0, 4.0, far);
  let bow = own * (0.3 + 0.75 * b.y) + vec2f(breeze);
  let over = bow * height * (0.35 + 0.65 * t) * t;
  let rise = height * t * (1.0 - 0.28 * min(dot(bow, bow), 1.6) * t);
  let middle = ground + vec3f(over.x, rise - dot(over, level.xz) / level.y, over.y);
  let tangent = normalize(vec3f(bow.x * (0.35 + 1.3 * t), 1.0 - 0.56 * min(dot(bow, bow), 1.6) * t, bow.y * (0.35 + 1.3 * t)));
  let flat_side = normalize(vec2f(to_eye.z, -to_eye.x) + vec2f(1e-4, 0.0));
  var side = vec2f(-own.y, own.x);
  side = normalize(mix(side, flat_side * select(-1.0, 1.0, dot(flat_side, side) >= 0.0), 0.55));
  let wing = vec3f(side.x, 0.0, side.y);
  out.world = middle + wing * across * 0.5 * width * (1.0 - pow(t, 2.2));
  out.clip = g.view_proj * vec4f(out.world, 1.0);
  var n = normalize(cross(wing, tangent));
  n *= select(-1.0, 1.0, dot(n, to_eye) >= 0.0);
  out.face = n + wing * across * 0.6;
  out.object = vec3f(across, t, 0.0);
  var color = grass_color(ground.xz, beyond) * (0.72 + 0.42 * a.z);
  color *= mix(vec3f(0.9, 1.0, 1.0), vec3f(1.25, 1.08, 0.8), b.z);
  color = mix(color, vec3f(0.25, 0.21, 0.085), step(0.86, b.w) * 0.7 * smoothstep(0.3, 1.0, t));
  color *= mix(0.5, 1.15, smoothstep(0.0, 0.8, t));
  out.water = state_at(s).x;
  out.color = color * (1.0 - 0.25 * out.water);
  return out;
}
@vertex
fn vs_blade(@builtin(vertex_index) vertex: u32, square: Square) -> Varying {
  return blade_at(vertex, square);
}
// The wind of the last frame is left out: it moves a blade by less than a pixel.
@vertex
fn vs_blade_prepass(@builtin(vertex_index) vertex: u32, square: Square) -> Varying {
  var out = blade_at(vertex, square);
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}

const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.5, 0.0),
);
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}
fn surface(in: Varying) -> Surface {
  material = materials[0];
  let stone = in.object.z > 0.5;
  if stone {
    material.translucency = 0.0;
  }
  let n = normalize(mix(normalize(in.face), normalize(in.normal), select(0.55, 0.15, stone)));
  shine = mix(0.5, 0.3, in.water) * (0.2 + 0.8 * in.object.y) * max(low_down(normalize(in.world - g.camera)), g.rain);
  var out: Surface;
  out.base = in.color;
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = mix(select(0.62, 0.85, stone), 0.36, sqrt(in.water));
  out.f0 = vec3f(0.04);
  out.occlusion = mix(0.35, 1.0, in.object.y);
  out.coat_roughness = 0.05;
  out.puddle = 0.0;
  return out;
}
