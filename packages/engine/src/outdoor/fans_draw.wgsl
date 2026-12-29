// Draws the supporters: bodies, their pictures, cards of a choreography, flags and the lights of phones.
// Defines what opaque.wgsl expects of vertex.wgsl: Varying, materials, material, kept_uncut, two_sided.
override form: u32 = 0u;
const BODY = 0u;
const CARD = 1u;
const SHEET = 2u;
const FLAG = 3u;
const GLOW = 4u;
const SPAN = vec2f(1.2, 2.4); // SPAN in fans_bake.wgsl
const COLUMNS = 16.0;
const ROWS = 4.0;
const POSES = 12u;
const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.0, 0.0),
);
struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f, // on the resting body; on a card: across, up, metres above the feet
  @location(3) @interpolate(flat) material: u32, // always 0
  @location(4) @interpolate(flat) word: u32, // at.w
  @location(5) @interpolate(flat) look: vec4u,
  @location(6) @interpolate(flat) part: u32, // of a card: view | mirrored << 3
  @location(7) open: f32,
  @location(8) @interpolate(flat) right: vec3f, // of a card
}
fn linear565(c: u32) -> vec3f {
  let s = vec3f(f32((c >> 11u) & 31u) / 31.0, f32((c >> 5u) & 63u) / 63.0, f32(c & 31u) / 31.0);
  return pow(s, vec3f(2.2));
}
const SKINS = array<vec3f, 8>(
  vec3f(0.72, 0.47, 0.36), vec3f(0.62, 0.38, 0.27), vec3f(0.55, 0.32, 0.22), vec3f(0.66, 0.42, 0.31),
  vec3f(0.42, 0.23, 0.14), vec3f(0.27, 0.14, 0.08), vec3f(0.14, 0.07, 0.042), vec3f(0.59, 0.36, 0.26),
);
const HAIRS = array<vec3f, 16>(
  vec3f(0.018, 0.013, 0.01), vec3f(0.03, 0.02, 0.014), vec3f(0.055, 0.032, 0.018), vec3f(0.085, 0.048, 0.025),
  vec3f(0.013, 0.011, 0.011), vec3f(0.12, 0.07, 0.034), vec3f(0.32, 0.21, 0.1), vec3f(0.42, 0.3, 0.16),
  vec3f(0.022, 0.016, 0.013), vec3f(0.2, 0.075, 0.03), vec3f(0.3, 0.29, 0.28), vec3f(0.45, 0.44, 0.43),
  vec3f(0.04, 0.025, 0.016), vec3f(0.07, 0.04, 0.022), vec3f(0.16, 0.15, 0.145), vec3f(0.024, 0.018, 0.016),
);
fn yaw_of(look: vec4u) -> f32 {
  return f32(look.x & 0xfffu) * (6.2831853 / 4096.0);
}
fn size_of(look: vec4u) -> vec2f { // breadth, height
  let tall = mix(0.5, 1.2, f32((look.x >> 12u) & 0xffu) / 255.0);
  return vec2f(mix(0.85, 1.25, f32((look.x >> 20u) & 63u) / 63.0) * mix(1.0, tall, 0.7), tall);
}
@group(1) @binding(1) var<storage, read> vertices: array<u32>; // five words each, as `Vertex`
@group(1) @binding(2) var<storage, read> people: array<Instance>;
fn vertex_at(index: u32) -> Vertex {
  let o = index * 5u;
  let b = vertices[o + 4u];
  return Vertex(
    bitcast<vec3f>(vec3u(vertices[o], vertices[o + 1u], vertices[o + 2u])),
    unpack4x8snorm(vertices[o + 3u]),
    vec4u(b & 255u, (b >> 8u) & 255u, (b >> 16u) & 255u, b >> 24u),
  );
}
fn place(in: Instance) -> vec3f {
  return bitcast<vec3f>(in.at.xyz);
}

@vertex
fn vs_body(@builtin(vertex_index) index: u32, @builtin(instance_index) who: u32) -> Varying {
  let v = vertex_at(index);
  let i = people[who];
  let word = i.at.w;
  let pose = blend_poses(poses[word & 31u], poses[(word >> 5u) & 31u], f32((word >> 10u) & 0xffu) / 255.0);
  let size = size_of(i.look);
  let head = (f32((i.look.w >> 8u) & 0xffu) / 127.5 - 1.0) * 1.3;
  let sway = (f32((i.look.w >> 16u) & 0xffu) / 127.5 - 1.0) * 0.5;
  var b = bent(v, pose, head, sway, ((i.look.w >> 7u) & 1u) != 0u);
  // Children have large heads.
  if v.bones.x == HEAD {
    let neck = moved(NECK_AT, vec3f(0.0), HEAD, pose, head, sway).p;
    b.p = neck + (b.p - neck) * vec3f(1.0 / size.x, 1.0 / size.y, 1.0 / size.x) * mix(size.y, 1.0, 0.45);
  }
  let yaw = yaw_of(i.look);
  let world = place(i) + rot_y(b.p * size.xyx, yaw);
  var out: Varying;
  out.clip = g.view_proj * vec4f(world, 1.0);
  out.world = world;
  out.normal = rot_y(b.n, yaw);
  out.object = v.position;
  out.word = word;
  out.look = i.look;
  out.part = v.bones.w;
  // Below, others stand and sit close by.
  out.open = v.normal.w * select(mix(0.4, 1.0, smoothstep(0.1, 1.15, b.p.y)), 1.0, (i.look.x >> 29u) != 0u);
  return out;
}

@vertex
fn vs_card(@builtin(vertex_index) index: u32, @builtin(instance_index) who: u32) -> Varying {
  let i = people[who];
  // A strip of two triangles, or one triangle around them for the smallest.
  let big = (i.at.w >> 30u) != 0u;
  var corner = vec2f(f32(index & 1u), f32(index >> 1u));
  if big {
    corner = select(vec2f(f32(index) * 2.0 - 0.5, 0.0), vec2f(0.5, 2.0), index == 2u);
  }
  let at = place(i);
  let away = g.camera - at;
  let flat_away = normalize(vec3f(away.x, 0.0, away.z) + vec3f(1e-5, 0.0, 0.0));
  // To the right as the eye sees it.
  let right = normalize(cross(vec3f(0.0, 1.0, 0.0), flat_away));
  let yaw = yaw_of(i.look);
  let ahead = vec3f(-sin(yaw), 0.0, -cos(yaw));
  // How far the eye stands to the left of where the body looks, 0 before it, in eighths of a turn.
  let left = vec3f(-cos(yaw), 0.0, sin(yaw));
  let turn = atan2(dot(flat_away, left), dot(flat_away, ahead)) * 1.27323954;
  let view = u32(min(round(abs(turn)), 4.0));
  let size = size_of(i.look);
  let sway = (f32((i.look.w >> 16u) & 0xffu) / 127.5 - 1.0) * 0.5;
  let across = (corner.x - 0.5) * SPAN.x * size.x;
  let up = (corner.y - 0.02) * SPAN.y * size.y;
  // The picture stands a little before the middle of the body, clear of the seat behind it.
  let world = at + right * (across - sway * max(up - 0.9, 0.0) * dot(right, -left)) + vec3f(0.0, up, 0.0) + flat_away * 0.12;
  var out: Varying;
  out.clip = g.view_proj * vec4f(world, 1.0);
  out.world = world;
  out.normal = flat_away;
  out.object = vec3f(corner, up);
  out.word = i.at.w;
  out.look = i.look;
  out.part = view | (u32(turn < 0.0) << 3u);
  out.open = 1.0;
  out.right = right;
  return out;
}

// One card of a choreography, held overhead.
@vertex
fn vs_sheet(@builtin(vertex_index) index: u32, @builtin(instance_index) who: u32) -> Varying {
  let i = people[who];
  let corner = vec2f(f32(index & 1u) - 0.5, f32(index >> 1u) - 0.5);
  let yaw = yaw_of(i.look);
  let seed = f32(i.look.w >> 24u) / 255.0;
  let tilt = 0.35 + 0.25 * sin(g.time * (1.2 + seed) + seed * 40.0);
  let p = rot_y(rot_x(vec3f(corner.x * 0.56, corner.y * 0.62, 0.0), tilt - 0.2), yaw + 0.2 * (seed - 0.5));
  let ahead = vec3f(-sin(yaw), 0.0, -cos(yaw));
  let world = place(i) + vec3f(0.0, 1.98, 0.0) + ahead * 0.16 + p;
  var out: Varying;
  out.clip = g.view_proj * vec4f(world, 1.0);
  out.world = world;
  out.normal = rot_y(rot_x(vec3f(0.0, 0.0, -1.0), tilt - 0.2), yaw);
  out.object = vec3f(corner, 0.0);
  out.word = i.at.w;
  out.look = i.look;
  out.open = 1.0;
  return out;
}

const CLOTH = vec2u(12u, 6u);
// A pole and its cloth: CLOTH cells of two triangles after six for the pole.
@vertex
fn vs_flag(@builtin(vertex_index) index: u32, @builtin(instance_index) who: u32) -> Varying {
  let i = people[who];
  let seed = f32(i.look.w >> 24u) / 255.0;
  let large = 0.8 + 1.1 * seed * seed;
  let beat = g.time * (2.4 - large * 0.55) + seed * 50.0;
  // Swung in an eight before the body.
  let lean = vec2f(sin(beat) * 0.62, sin(beat * 2.0) * 0.12 + 0.16);
  let yaw = yaw_of(i.look);
  let pole = normalize(vec3f(lean.x, 1.0, -lean.y));
  let hand = vec3f(0.1, 1.55, -0.28);
  let long = 1.9 * large;
  var p: vec3f;
  var n = vec3f(0.0, 0.0, -1.0);
  var uv = vec2f(-1.0);
  if index < 6u {
    let q = vec2f(f32((0x32u >> index) & 1u), f32((0x2cu >> index) & 1u));
    p = hand + pole * (q.y * long - 0.35) + vec3f((q.x - 0.5) * 0.035, 0.0, 0.0);
  } else {
    let cell = (index - 6u) / 6u;
    let k = (index - 6u) % 6u;
    let q = vec2f(vec2u(cell % CLOTH.x, cell / CLOTH.x) + vec2u((0x32u >> k) & 1u, (0x2cu >> k) & 1u)) / vec2f(CLOTH);
    uv = q;
    // The cloth trails behind the way the pole goes.
    let speed = cos(beat);
    let trail = -sign(speed + 0.001) * smoothstep(0.0, 0.35, abs(speed));
    let away = normalize(vec3f(trail * 0.9 + 0.12, -0.32 - 0.5 * (1.0 - abs(speed)), 0.34 * sin(beat * 0.5)));
    let phase = q.x * 7.0 - g.time * 8.5 + seed * 20.0 + q.y * 1.4;
    let depth = 0.11 * large * q.x;
    p = hand + pole * (long - 0.35 - (1.0 - q.y) * 0.95 * large) + away * (q.x * 1.45 * large);
    p += vec3f(0.0, 0.25, -1.0) * sin(phase) * depth;
    n = normalize(vec3f(cos(phase) * 0.75 * q.x * sign(away.x), 0.15, -1.0));
  }
  let world = place(i) + rot_y(p, yaw);
  var out: Varying;
  out.clip = g.view_proj * vec4f(world, 1.0);
  out.world = world;
  out.normal = rot_y(n, yaw);
  out.object = vec3f(uv, 0.0);
  out.word = i.at.w;
  out.look = i.look;
  out.open = 1.0;
  return out;
}

@vertex
fn vs_glow(@builtin(vertex_index) index: u32, @builtin(instance_index) who: u32) -> Varying {
  let i = people[who];
  let corner = vec2f(f32(index & 1u), f32(index >> 1u)) * 2.0 - 1.0;
  let yaw = yaw_of(i.look);
  let ahead = vec3f(-sin(yaw), 0.0, -cos(yaw));
  let at = place(i) + vec3f(0.0, 1.62 * size_of(i.look).y, 0.0) + ahead * 0.34;
  let away = g.camera - at;
  let far = length(away);
  let pixel = far * 2.0 / (g.proj[1][1] * g.resolution.y);
  let size = max(0.035, 0.8 * pixel);
  let right = vec3f(g.view[0].x, g.view[1].x, g.view[2].x);
  let up = vec3f(g.view[0].y, g.view[1].y, g.view[2].y);
  let world = at + away / far * 0.15 + (right * corner.x + up * corner.y) * size;
  var out: Varying;
  out.clip = g.view_proj * vec4f(world, 1.0);
  out.world = world;
  out.normal = away / far;
  let dim = max(dot(away / far, ahead), 0.0);
  out.object = vec3f(corner, dim * pow(0.035 / size, 1.3));
  out.word = i.at.w;
  out.look = i.look;
  out.open = 1.0;
  return out;
}

fn grain(p: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}
fn turned(p: vec2f) -> vec2f {
  return p + 5.588238 * f32(g.frame % 64u);
}
// Two levels of detail cross over by the same noise.
fn faded(word: u32, pixel: vec2f) -> bool {
  let fade = (word >> 18u) & 63u;
  if fade == 0u {
    return false;
  }
  let below = grain(turned(pixel) + vec2f(31.0, 77.0)) < f32(fade) / 64.0;
  return below == (((word >> 24u) & 1u) != 0u);
}

struct Seen {
  shares: vec4f,
  more: vec4f,
  cover: f32,
  mip: f32,
}
var<private> seen: Seen;
fn gaze(in: Varying) -> Seen {
  let texels = vec2f(textureDimensions(albedo_map).xy) / vec2f(COLUMNS, ROWS);
  let step = fwidth(in.object.xy) * texels;
  let last = f32(textureNumLevels(albedo_map)) - 1.0;
  let mip = clamp(log2(max(max(step.x, step.y), 1e-3)) - 0.35, 0.0, last);
  let second = grain(turned(in.clip.yx) + vec2f(13.0, 5.0)) < f32((in.word >> 10u) & 0xffu) / 255.0;
  let pose = select(in.word & 31u, (in.word >> 5u) & 31u, second);
  let cell = (pose % POSES) * 5u + (in.part & 7u);
  var uv = vec2f(in.object.x, 1.0 - in.object.y);
  if (in.part & 8u) != 0u {
    uv.x = 1.0 - uv.x;
  }
  let inside = all(uv > vec2f(0.0)) && all(uv < vec2f(1.0));
  let edge = 0.5 * exp2(ceil(mip)) / texels;
  uv = (vec2f(f32(cell % 16u), f32(cell / 16u)) + clamp(uv, edge, 1.0 - edge)) / vec2f(COLUMNS, ROWS);
  let kind = (in.word >> 25u) & 3u;
  let shares = textureSampleLevel(albedo_map, material_sampler, uv, kind, mip);
  let more = textureSampleLevel(surface_map, material_sampler, uv, kind, mip);
  let cover = select(0.0, dot(shares, vec4f(1.0)) + more.z, inside);
  return Seen(shares, more, cover, mip);
}
fn kept_uncut(in: Varying) -> bool {
  return true; // the prepass has cut them
}
// Before `surface`: whichever side of a cloth is seen is its front.
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  var out = in;
  if (form == SHEET || form == FLAG) && dot(in.normal, g.camera - in.world) < 0.0 {
    out.normal = -in.normal;
  }
  return out;
}

// Shirts and flags in the pattern of the club; q: across the chest and up, metres.
fn patterned(kind: u32, one: vec3f, two: vec3f, q: vec2f, width: f32) -> vec3f {
  var t = 0.0;
  let soft = max(width, 1e-4);
  switch kind {
    case 1u: { t = smoothstep(-soft, soft, abs(fract(q.x * 7.0) - 0.5) / 7.0 - 0.25 / 7.0); }
    case 2u: { t = smoothstep(-soft, soft, abs(fract(q.y * 6.0) - 0.5) / 6.0 - 0.25 / 6.0); }
    case 3u: { t = smoothstep(-soft, soft, q.x); }
    case 4u: { t = 1.0 - smoothstep(0.055 - soft, 0.055 + soft, abs(q.x * 0.75 + q.y - 1.2)); }
    case 6u: { t = 1.0 - smoothstep(0.004, 0.004 + 2.0 * soft, abs(fract(q.x * 16.0) - 0.5) / 16.0); t *= saturate(0.012 / soft); }
    default: {}
  }
  return mix(one, two, t);
}
fn cloth_noise(p: vec3f, seed: f32) -> f32 {
  return noise(p.xy * vec2f(9.0, 13.0) + seed * 37.0 + p.z * 11.0);
}

fn surface(in: Varying) -> Surface {
  material = materials[0];
  let geo = normalize(in.normal);
  var n = geo;
  let seed = f32(in.look.w >> 24u) / 255.0;
  let top = linear565(in.look.y & 0xffffu);
  let second = linear565(in.look.y >> 16u);
  let legs = linear565(in.look.z & 0xffffu);
  let accent = linear565(in.look.z >> 16u);
  let skin = SKINS[in.look.w & 7u];
  let hair = HAIRS[(in.look.w >> 3u) & 15u];
  let pattern = (in.look.x >> 26u) & 7u;
  let scarf = ((in.look.w >> 7u) & 1u) != 0u;
  var base = top;
  var rough = 0.85;
  var occlusion = in.open;
  let width = length(fwidth(in.object));
  if form == CARD {
    let s = gaze(in);
    let whole = max(s.cover, 1e-3);
    // Scarves of those who have none take the colour of the collar; hats keep it.
    let around = select(select(top, accent, ((in.word >> 25u) & 3u) >= 2u), accent, scarf);
    let shirt = select(top, mix(top, second, 0.35), pattern == 1u || pattern == 2u || pattern == 3u);
    // Bars of a scarf held up high.
    var knit = around;
    if in.object.z > 1.72 * size_of(in.look).y {
      knit = mix(accent, second, step(0.5, fract(in.object.x * 5.0)));
    }
    base = (s.shares.x * skin + s.shares.y * hair + s.shares.z * shirt + s.shares.w * legs + s.more.z * knit) / whole;
    let slope = clamp((s.more.xy - 0.5) * 2.0 / whole, vec2f(-0.98), vec2f(0.98));
    let across = select(slope.x, -slope.x, (in.part & 8u) != 0u);
    n = normalize(in.right * across + vec3f(0.0, 1.0, 0.0) * slope.y + geo * sqrt(max(1.0 - dot(slope, slope), 0.04)));
    occlusion = saturate(s.more.w / whole) * mix(0.4, 1.0, smoothstep(0.1, 1.15, in.object.z));
  } else if form == SHEET {
    base = top;
    rough = 0.55;
  } else if form == FLAG {
    if in.object.x < 0.0 {
      base = vec3f(0.35);
      rough = 0.5;
    } else {
      let q = in.object.xy;
      base = patterned(select(pattern, 3u, pattern == 0u || pattern > 4u), top, second, vec2f(q.x - 0.5, q.y + 0.75), width);
      material.emissive = vec3f(0.0);
    }
    rough = 0.7;
  } else if form == GLOW {
    base = vec3f(0.0);
    material.emissive = vec3f(0.86, 0.93, 1.0) * 5.0 * in.object.z;
  } else {
    let p = in.object;
    let fine = 1.0 - smoothstep(0.004, 0.03, width);
    switch in.part {
      case 0u: {
        base = skin;
        rough = 0.55;
        if p.y > 1.5 && p.z < -0.03 {
          // The features of the face are in the body; here are their colours. Metres from the eye, x outwards.
          let q = vec2f(abs(p.x), p.y);
          let male = ((in.word >> 25u) & 3u) != 1u;
          let e = q - vec2f(0.0287, 1.63);
          let soft = max(0.0008, width);
          // Blood in cheeks and nose, a darker ring around the eyes, the shadow of a beard on some.
          base *= mix(vec3f(1.0), vec3f(1.03, 0.84, 0.82), exp(-dot(e - vec2f(0.014, -0.03), e - vec2f(0.014, -0.03)) / 0.0005) * 0.8);
          base *= mix(vec3f(1.0), vec3f(1.02, 0.86, 0.84), exp(-dot(q - vec2f(0.0, 1.593), q - vec2f(0.0, 1.593)) / 0.00016) * 0.7);
          base *= mix(vec3f(1.0), vec3f(0.74, 0.66, 0.66), exp(-dot(e * vec2f(1.0, 1.7), e * vec2f(1.0, 1.7)) / 0.0004));
          if male {
            let jaw = smoothstep(1.598, 1.568, p.y + 0.35 * max(0.03 - q.x, 0.0)) * smoothstep(0.35, 0.9, fract(seed * 7.3));
            base = mix(base, hair * 0.8 + base * 0.15, jaw * 0.6);
          }
          let lip = (1.0 - smoothstep(0.75, 1.1, length((q - vec2f(0.0, 1.5585)) / vec2f(0.0235, 0.0082))));
          base = mix(base, base * select(vec3f(0.95, 0.5, 0.5), vec3f(0.88, 0.64, 0.64), male), lip);
          let gap = (1.0 - smoothstep(0.0018, 0.003 + soft, abs(p.y - 1.5588 - 0.00012 * q.x / 0.02))) * step(q.x, 0.023);
          base *= 1.0 - 0.75 * gap;
          occlusion *= 1.0 - 0.45 * lip;
          let arch = 1.6475 + 0.0045 * sin(saturate((q.x - 0.011) / 0.04) * 2.4);
          let along = smoothstep(0.009, 0.014, q.x) * (1.0 - smoothstep(0.043, 0.054, q.x));
          let brow = (1.0 - smoothstep(0.0012, 0.0032 + soft, abs(q.y - arch) * select(1.5, 1.0, male))) * along;
          base = mix(base, hair * 0.8 + base * 0.1, brow * 0.75);
          // Under the eye lies its own shade.
          let bag = e - vec2f(0.0, -0.0085);
          base *= 1.0 - 0.3 * exp(-dot(bag / vec2f(0.012, 0.0045), bag / vec2f(0.012, 0.0045)));
          // The ball of the eye between its lids.
          let slit = length(e / vec2f(0.0118, 0.0046));
          let ball = 1.0 - smoothstep(0.88, 1.0 + soft * 60.0, slit);
          let iris = length(e);
          let tint = mix(vec3f(0.045, 0.024, 0.012), vec3f(0.1, 0.15, 0.2), step(0.72, fract(seed * 13.7)) * step(f32(in.look.w & 7u), 3.0));
          var eye = mix(tint, vec3f(0.36, 0.33, 0.31), smoothstep(0.0052, 0.0062, iris));
          eye = mix(vec3f(0.004), eye, smoothstep(0.0021, 0.0029, iris));
          eye *= 1.0 - 0.6 * smoothstep(0.0, 0.006, e.y);
          base = mix(base, eye, ball);
          let lash = smoothstep(0.72, 0.95, slit) * (1.0 - smoothstep(1.05, 1.3, slit)) * smoothstep(0.0, 0.003, e.y);
          base = mix(base, vec3f(0.02, 0.014, 0.012), lash * select(0.85, 0.6, male));
          rough = mix(0.55, 0.25, ball);
        }
      }
      case 1u: { base = hair * (0.55 + 0.9 * noise(vec2f(atan2(p.x, p.z) * 14.0, p.y * 22.0))); rough = 0.6; }
      case 2u, 4u: {
        if in.part == 4u && (((in.word >> 25u) & 1u) == 0u) && (in.look.x >> 29u) == 0u {
          base = skin;
          rough = 0.55;
        } else {
          let sleeve = in.part == 4u || abs(p.x) > 0.185;
          base = select(patterned(pattern, top, second, p.xy, width), select(top, second, pattern == 5u), sleeve);
          // A collar, a zip, the hem.
          let staff = in.look.x >> 29u;
          if staff == 1u || staff == 4u {
            let band = step(abs(p.y - 1.08), 0.022) + step(abs(p.y - 0.97), 0.022) + step(abs(abs(p.x) - 0.1), 0.018) * step(1.1, p.y);
            base = mix(base, vec3f(0.62), saturate(band));
          }
          // A coat has a zip, seams over the shoulders and pockets; a shirt has a hem.
          let zipped = ((in.word >> 25u) & 3u) == 3u || staff == 2u || staff == 3u;
          let line_ = max(0.0016, width);
          if zipped && !sleeve {
            let zip = (1.0 - smoothstep(line_, 2.0 * line_, abs(p.x))) * step(p.z, 0.0);
            base = mix(base, mix(vec3f(0.04), accent, 0.3), zip * 0.8);
            let pocket = (1.0 - smoothstep(line_, 2.0 * line_, abs(abs(p.x) - 0.105 - 0.25 * (p.y - 1.0)))) * step(abs(p.y - 1.0), 0.07) * step(p.z, 0.0);
            base *= 1.0 - 0.6 * pocket;
          }
          base *= 1.0 - 0.35 * (1.0 - smoothstep(line_, 2.0 * line_, abs(p.y - 0.862))) * f32(!sleeve);
          let wrinkle = cloth_noise(p, seed);
          base *= 1.0 - 0.32 * fine * smoothstep(0.45, 0.8, wrinkle);
          let tilt = vec3f(noise(p.yz * 17.0 + seed * 9.0), wrinkle, noise(p.xy * 15.0 + seed * 21.0)) - 0.5;
          n = normalize(geo + tilt * 0.75 * fine);
        }
      }
      case 3u: {
        base = legs * (0.8 + 0.35 * noise(p.xy * 21.0 + seed * 11.0));
        n = normalize(geo + (vec3f(noise(p.yz * 14.0 + seed), 0.5, noise(p.xy * 14.0 + seed)) - 0.5) * 0.4 * fine);
      }
      case 5u: { base = mix(vec3f(0.02), vec3f(0.6), step(0.72, seed)); rough = 0.6; }
      case 6u: { base = accent; }
      case 7u, 8u: {
        // Knitted bars.
        let along = select(p.y * 9.0, p.x * 5.0, in.part == 8u);
        base = mix(accent, second, step(0.5, fract(along)));
      }
      case 9u: {
        base = vec3f(0.015);
        rough = 0.2;
        if p.z < -0.04 && geo.y < 0.7 {
          material.emissive = vec3f(0.12, 0.15, 0.2);
        }
      }
      default: { base = vec3f(0.02); rough = 0.4; }
    }
  }
  if form == BODY {
    // At the outline a smooth normal may look away from the eye, and lamps would sparkle there.
    let to_eye = normalize(g.camera - in.world);
    n = normalize(n + to_eye * max(0.12 - dot(n, to_eye), 0.0));
  }
  if g.wetness > 0.0 && g.rain > 0.0 {
    rough = mix(rough, rough * 0.6, 0.5 * g.wetness);
  }
  return Surface(base, 0.0, n, widen(rough, dpdx(n), dpdy(n)), vec3f(0.04), occlusion, 0.05, 0.0);
}

struct Prepass {
  @location(0) normal: vec4f,
  @location(1) velocity: vec2f,
}
@fragment
fn fs_prepass(input: Varying) -> Prepass {
  let in = two_sided(input, true, 0.0);
  let s = surface(in);
  let picture = gaze(in);
  if form <= CARD && faded(in.word, in.clip.xy) {
    discard;
  }
  if form == CARD {
    // Pixels at the edge of somebody small come and go, and the temporal filter makes their mean of it.
    let soft = saturate((picture.mip - 0.5) * 0.7);
    if picture.cover < mix(0.5, 0.12 + 0.76 * grain(turned(in.clip.xy)), soft) {
      discard;
    }
  }
  if form == GLOW && dot(in.object.xy, in.object.xy) > 1.0 {
    discard;
  }
  let before = g.prev_view_proj * vec4f(in.world, 1.0);
  var velocity = vec2f(0.0);
  if before.w > 0.0 {
    let previous = before.xy / before.w * vec2f(0.5, -0.5) + 0.5;
    velocity = in.clip.xy / g.resolution - g.jitter - previous;
  }
  return Prepass(vec4f(s.normal, s.roughness), velocity);
}
