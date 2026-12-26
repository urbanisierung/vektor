// Draws the blades that grass_place.wgsl has sown, in the prepass and the opaque pass, with the same
// positions in both. After common.wgsl, grass_field.wgsl and probes.wgsl.
@group(1) @binding(0) var<uniform> field: Field;
@group(1) @binding(3) var ground_map: texture_2d_array<f32>;
@group(1) @binding(5) var<uniform> kinds: array<Kind, 16>;
@group(1) @binding(7) var<storage, read> blades: array<Blade>; // this ring's part
@group(1) @binding(11) var<uniform> land: Land;
@group(2) @binding(0) var occlusion_map: texture_2d<f32>;

override RING: u32 = 0u;

// What a blade is.
const LEAF = 0u;
const STALK = 1u; // dry, with a head of seeds
const FLOWER = 2u;
const REED = 3u;
const CATTAIL = 4u;

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) round: vec3f, // turns the normal across the blade's curved section
  @location(3) color: vec4f, // a: how open to the light, less towards the root
  @location(4) @interpolate(flat) ground: vec3f,
  @location(5) along: vec2f, // height on the blade 0..1; within a flower's head, distance from its middle
  @location(6) head: vec2f,
  @location(7) @interpolate(flat) flags: vec2f, // frozen, flower
  @location(8) previous_clip: vec4f, // prepass only
}

// One blade of one instance, all but its vertices.
struct Plant {
  kind: Kind,
  what: u32,
  straw: f32,
  root: vec3f,
  height: f32,
  width: f32,
  toward: vec2f, // which way it leans
  lean: f32,
  own: vec4f,
  tuft: vec4f,
  phase: f32,
}

fn plant(b: Blade, k: u32) -> Plant {
  let kind = kinds[b.info & 15u];
  let reed = (b.info & 16u) != 0u;
  let grow = f32((b.info >> 5u) & 127u) / 127.0;
  let wider = 1.0 + f32((b.info >> 12u) & 255u) / 255.0 * 4.0;
  let seed = scramble(bitcast<u32>(b.at.x) ^ scramble(bitcast<u32>(b.at.z) + k * 7919u));
  let r = rand4(seed);
  let own = rand4(seed ^ 0x5bd1e995u);
  let tuft = tuft_of(b.at.xz);
  var root = b.at;
  if RING == 2u {
    // The three blades of a clump.
    let a = 6.2832 * (r.z + f32(k) / 3.0);
    root += vec3f(cos(a), 0.0, sin(a)) * (0.05 + 0.1 * r.w);
  }
  var out: Plant;
  out.kind = kind;
  out.root = root;
  out.own = own;
  out.tuft = tuft.own;
  let dryness = noise(root.xz / 8.7 + 31.0) * 0.7 + noise(root.xz / 2.6) * 0.3;
  out.what = LEAF;
  out.straw = 0.0;
  if reed {
    out.what = select(REED, CATTAIL, r.x < 0.14);
  } else if r.x < kind.dry * smoothstep(0.25, 0.75, dryness) * 1.8 {
    out.straw = 1.0;
    if r.y < select(0.11, 0.04, kind.dry >= 1.0) {
      out.what = STALK;
    }
  } else if r.x > 1.0 - 0.045 * kind.flowers * smoothstep(0.52, 0.72, noise(root.xz / 3.4 + 57.0)) {
    out.what = FLOWER;
  }
  // Patches some metres across stand higher, and every tuft has its own measure.
  let patchy = smoothstep(0.2, 0.8, 0.65 * noise(root.xz / 5.3) + 0.35 * noise(root.xz / 1.7 + 9.0));
  var height = kind.height * (0.45 + 1.0 * patchy) * (0.6 + 0.8 * tuft.own.z) * (0.6 + 0.65 * own.x);
  if out.what == STALK {
    height *= 1.35 + 0.6 * own.x;
  }
  if out.what == FLOWER {
    height = kind.height * (0.6 + 0.7 * patchy + 0.3 * own.x);
  }
  if reed {
    height = kind.reeds * (0.55 + 0.55 * own.x) + 0.3 * tuft.own.z;
  }
  out.height = height * grow;
  out.width = field.rings[RING].width * wider * (0.65 + 0.7 * own.y) * min(grow * 3.0, 1.0);
  let away = (b.at.xz - tuft.centre) / CLUMP * 2.5 + (own.zw - 0.5) * 1.6;
  out.toward = normalize(away + vec2f(1e-3, 0.0));
  if RING == 2u {
    out.toward = normalize(root.xz - b.at.xz + (own.zw - 0.5) * 0.1);
  }
  out.lean = 0.15 + 0.85 * r.w * r.w;
  if out.what == STALK || out.what == FLOWER {
    out.lean = 0.08 + 0.25 * r.w;
  }
  if reed {
    out.lean = 0.04 + 0.22 * r.w * r.w;
  }
  out.phase = r.y * 6.2832;
  return out;
}

struct Curve {
  a: vec3f,
  b: vec3f,
  c: vec3f,
}
// The blade's middle line: up from the root, then over; pushed by the wind and by who walks through.
fn curve(p: Plant, time: f32, walker: vec4f) -> Curve {
  let h = p.height;
  let out = vec3f(p.toward.x, 0.0, p.toward.y);
  let up = vec3f(0.0, 1.0, 0.0);
  var a = p.root - up * 0.02;
  var b = p.root + up * h * 0.72 + out * h * p.lean * 0.1;
  var c = p.root + out * h * p.lean + up * h * (1.0 - 0.6 * p.lean * p.lean);
  if p.kind.frozen > 0.0 {
    return Curve(a, b, c);
  }
  let speed = length(field.wind);
  if speed > 0.0 {
    // The gusts of `bend` in vertex.wgsl, so that grass and crowns move together.
    let to = field.wind / speed;
    let along = dot(p.root.xz, to) * 0.25;
    let own = 6.2832 * fract(dot(floor(p.root.xz / CLUMP) * CLUMP, vec2f(0.1731, 0.3797)));
    let gust = 0.5 + 0.3 * sin(along - time * 1.7) + 0.2 * sin(along * 2.3 - time * 3.1 + own * 0.3);
    let flutter = sin(time * 6.3 + p.phase + along * 9.0) * 0.06;
    var push = to * (0.05 + 0.65 * gust * gust + flutter) * saturate(speed / 6.0);
    if p.what >= REED {
      push *= 0.35;
    }
    let side = vec3f(push.x, 0.0, push.y) * h;
    b += side * 0.3;
    c += side - up * dot(push, push) * h * 0.5;
  }
  let off = p.root.xz - walker.xz;
  let near = length(off);
  if near < walker.w && abs(p.root.y - walker.y) < 1.5 {
    let s = 1.0 - near / walker.w;
    let press = s * (2.0 - s) * h;
    let away = vec3f(off.x, 0.0, off.y) / max(near, 0.02);
    b += away * press * 0.35 - up * press * 0.15;
    c += away * press * 0.9 - up * press * 0.65;
  }
  return Curve(a, b, c);
}
fn point(q: Curve, t: f32) -> vec3f {
  return mix(mix(q.a, q.b, t), mix(q.b, q.c, t), t);
}

struct Vertex {
  at: vec3f,
  normal: vec3f,
  round: vec3f,
  t: f32,
  head: vec2f,
  petal: f32,
}

// Corner `v` of the blade's mesh (grassplan.ts has the triangles).
fn vertex_of(p: Plant, v: u32, time: f32, walker: vec4f) -> Vertex {
  let q = curve(p, time, walker);
  let up = vec3f(0.0, 1.0, 0.0);
  var row = v / 2u;
  var across = select(-1.0, 1.0, (v & 1u) == 1u);
  var t = 0.0;
  var wide = 1.0;
  if RING == 0u {
    if v == 6u {
      across = 0.0;
    }
    t = array<f32, 4>(0.0, 0.42, 0.75, 1.0)[row];
    wide = array<f32, 4>(1.0, 0.85, 0.56, 0.0)[row];
    if p.what == STALK || p.what == CATTAIL {
      t = array<f32, 4>(0.0, 0.76, 0.88, 1.0)[row];
      let thick = array<f32, 4>(0.3, 0.22, 1.25, 0.0)[row];
      wide = thick;
    }
  } else if RING == 1u {
    if v == 4u {
      across = 0.0;
    }
    t = array<f32, 3>(0.0, 0.55, 1.0)[row];
    wide = array<f32, 3>(1.0, 0.7, 0.0)[row];
    if p.what == STALK || p.what == CATTAIL {
      t = array<f32, 3>(0.0, 0.82, 1.0)[row];
      wide = array<f32, 3>(0.25, 1.1, 0.0)[row];
    }
  } else {
    let corner = v % 3u;
    row = corner / 2u;
    across = select(select(-1.0, 1.0, corner == 1u), 0.0, corner == 2u);
    t = f32(row);
    wide = 1.0 - t;
  }

  let at = point(q, t);
  let tangent = normalize(mix(q.b - q.a, q.c - q.b, t) + vec3f(0.0, 1e-5, 0.0));
  var side = vec3f(-p.toward.y, 0.0, p.toward.x);
  let to_eye = field.eye - p.root;
  // Turned partly towards the eye: seen edge on a blade is nothing.
  var flat = vec3f(to_eye.z, 0.0, -to_eye.x);
  flat = flat / max(length(flat), 1e-3);
  side = normalize(mix(side, flat * select(-1.0, 1.0, dot(flat, side) >= 0.0), 0.6));

  let d = distance(at, field.eye);
  var head = vec2f(0.0, -2.0); // where a flower's eye is not
  if p.what == FLOWER && RING < 2u {
    // The stem ends at the back corner of a head that tips towards the eye: corners 3 to 6 of the near
    // mesh, 0 to 4 of the middle one.
    let facing = normalize(up + normalize(to_eye) * 0.7 + vec3f(p.toward.x, 0.0, p.toward.y) * 0.3);
    let x = normalize(cross(facing, vec3f(0.0, 0.0, 1.0)));
    let y = cross(x, facing);
    let radius = max((0.012 + 0.01 * p.own.y) * sqrt(f32(RING) * 2.0 + 1.0), 0.8 * d / field.pixels);
    let middle = point(q, 1.0);
    var uv = vec2f(0.0, -1.0);
    var is_head = false;
    if RING == 0u && v >= 3u {
      is_head = true;
      uv = array<vec2f, 4>(vec2f(0.0, -1.0), vec2f(-1.0, 0.0), vec2f(1.0, 0.0), vec2f(0.0, 1.0))[v - 3u];
    } else if RING == 1u {
      is_head = true;
      uv = array<vec2f, 5>(vec2f(-0.3, -0.9), vec2f(0.3, -0.9), vec2f(-1.0, 0.1), vec2f(1.0, 0.1), vec2f(0.0, 1.0))[v];
    }
    if is_head {
      return Vertex(middle + (x * uv.x + y * uv.y) * radius, facing, vec3f(0.0), 1.0, uv, select(0.0, 1.0, RING == 1u || v > 3u));
    }
    // Stem: two rows, the upper one in the head's back corner.
    let low = f32(min(row, 1u));
    let stem = select(point(q, 0.0), middle - y * radius, row > 0u);
    let flat = normalize(cross(facing, y));
    let thick = max(0.003, 0.8 * d / field.pixels);
    return Vertex(stem + flat * across * thick * 0.5, facing, flat * across, low * 0.9, head, 0.0);
  }
  var width = p.width * wide;
  if p.what == FLOWER {
    width *= 0.35; // the far clumps have no heads
  }
  if p.what == STALK {
    // A head stays as small as it is, however wide the blades around it have grown.
    width = min(width, (0.009 + 0.006 * f32(RING)) * wide);
  }
  if p.what >= REED {
    width = select(0.016, 0.03, RING > 0u) * wide;
    if p.what == CATTAIL && row == 2u && RING == 0u {
      width = 0.036;
    }
  }
  if wide > 0.0 {
    // Never thinner than a pixel.
    width = max(width, min(1.0, p.height * 40.0) * d / field.pixels);
  }
  var normal = normalize(cross(side, tangent));
  normal *= select(-1.0, 1.0, dot(normal, to_eye) >= 0.0);
  return Vertex(at + side * across * width * 0.5, normal, side * across, t, vec2f(0.0), 0.0);
}

struct Which {
  blade: Blade,
  plant: Plant,
  corner: u32,
}
fn which(vertex: u32, instance: u32) -> Which {
  let blade = blades[instance];
  var k = 0u;
  if RING == 2u {
    k = vertex / 3u;
  }
  return Which(blade, plant(blade, k), vertex);
}

fn ground_of(info: u32) -> vec3f {
  let n = (vec2f(vec2u((info >> 20u) & 63u, info >> 26u)) / 63.0 - 0.5) * 1.5;
  return vec3f(n.x, sqrt(max(1.0 - dot(n, n), 0.1)), n.y);
}

// The large patches of colour that the ground has (terrain_shade.wgsl).
fn weathered(xz: vec2f) -> vec3f {
  let small = noise(xz / 9.0 + 3.0);
  let wide = noise(mat2x2f(0.8, 0.6, -0.6, 0.8) * xz / 41.0);
  let vast = noise(xz / 163.0 + 11.0);
  let dry = 0.3 * small + 0.4 * wide + 0.3 * vast;
  return mix(vec3f(0.72, 0.8, 0.78), vec3f(1.28, 1.17, 1.02), smoothstep(0.15, 0.85, dry));
}

fn shaped(w: Which, v: Vertex) -> Varying {
  let p = w.plant;
  let t = v.t;
  let kind = p.kind;
  let d = distance(p.root, field.eye);
  var color = kind.color;
  let hue = smoothstep(0.3, 0.7, noise(p.root.xz / 6.1 + 13.0));
  color *= mix(vec3f(0.62, 0.9, 0.95), vec3f(1.5, 1.2, 0.68), hue);
  color *= (0.65 + 0.7 * p.tuft.w) * (0.8 + 0.4 * p.own.z);
  let straw = vec3f(0.42, 0.3, 0.12) * (0.7 + 0.6 * p.own.z);
  color = mix(color, straw, p.straw);
  // Darker and cooler at the foot, the tips of some gone yellow.
  color = mix(color * vec3f(0.55, 0.68, 0.6), color, smoothstep(0.0, 0.6, t));
  if p.own.w > 0.6 {
    color = mix(color, straw, smoothstep(0.7, 1.0, t) * (p.own.w - 0.6) * 2.0);
  }
  if p.what == STALK {
    color = straw * select(1.0, 1.25, t > 0.8);
  }
  if p.what >= REED {
    color = mix(color * vec3f(0.7, 0.85, 0.6), straw * 0.8, smoothstep(0.55, 1.0, t) * p.own.w);
    if p.what == CATTAIL {
      color = mix(color, vec3f(0.11, 0.045, 0.018), smoothstep(0.77, 0.86, t));
    }
  }
  var flower = 0.0;
  if v.petal > 0.0 {
    // Mostly the kind's colour, white in some patches.
    color = mix(kind.flower, vec3f(0.75, 0.74, 0.68), step(0.56, noise(p.root.xz / 7.3 + 71.0)));
  }
  if p.what == FLOWER && RING < 2u {
    flower = 1.0;
  }
  if p.what == FLOWER && RING == 2u {
    color = mix(color, kind.flower, smoothstep(0.4, 1.0, t));
  }
  // The foot lies in the shade of its neighbours; far away one only sees tops.
  let shade = smoothstep(0.0, 0.8, t * min(p.height / 0.2, 1.0));
  var open = mix(mix(0.22, 1.0, shade), 0.85, smoothstep(25.0, 60.0, d));
  color *= weathered(p.root.xz);
  let far = smoothstep(42.0, field.rings[2].fade_out.y - 8.0, d);
  if far > 0.0 {
    let texel = vec2u(clamp(ground_at(p.root.xz) + 0.5, vec2f(0.0), vec2f(f32(land.side - 1u)))) / land.map_step;
    let ground = textureLoad(ground_map, texel, 1, 0).rgb * weathered(p.root.xz);
    color = mix(color, ground, far);
    open = mix(open, 1.0, far);
  }
  var out: Varying;
  out.clip = g.view_proj * vec4f(v.at, 1.0);
  out.world = v.at;
  out.normal = v.normal;
  out.round = v.round;
  out.color = vec4f(color, open);
  out.ground = ground_of(w.blade.info);
  out.along = vec2f(t, smoothstep(12.0, 50.0, d));
  out.head = v.head;
  out.flags = vec2f(kind.frozen, flower);
  return out;
}

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  let w = which(vertex, instance);
  return shaped(w, vertex_of(w.plant, vertex, field.time, field.bend));
}

@vertex
fn vs_prepass(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  let w = which(vertex, instance);
  var out = shaped(w, vertex_of(w.plant, vertex, field.time, field.bend));
  let before = vertex_of(w.plant, vertex, field.last_time, field.last_bend);
  out.previous_clip = g.prev_view_proj * vec4f(before.at, 1.0);
  return out;
}

struct Normals {
  face: vec3f, // of the blade, towards the eye
  lit: vec3f, // leant to the ground's, so that meadow and ground are as bright
}
fn normals(in: Varying, v: vec3f) -> Normals {
  var face = normalize(in.normal);
  face *= select(-1.0, 1.0, dot(face, v) >= 0.0);
  face = normalize(face + in.round * 0.75);
  return Normals(face, normalize(mix(face, in.ground, mix(0.55, 0.95, in.along.y))));
}

struct Prepass {
  @location(0) normal: vec4f,
  @location(1) velocity: vec2f,
}
@fragment
fn fs_prepass(in: Varying) -> Prepass {
  let n = normals(in, normalize(g.camera - in.world));
  var velocity = vec2f(0.0);
  if in.previous_clip.w > 0.0 {
    let previous = in.previous_clip.xy / in.previous_clip.w * vec2f(0.5, -0.5) + 0.5;
    velocity = in.clip.xy / g.resolution - g.jitter - previous;
  }
  return Prepass(vec4f(n.lit, 0.8), velocity);
}

@fragment
fn fs(in: Varying) -> @location(0) vec4f {
  let v = normalize(g.camera - in.world);
  let n = normals(in, v);
  let t = in.along.x;
  let near = 1.0 - in.along.y;
  var color = in.color.rgb;
  if in.flags.y > 0.0 {
    let r = length(in.head);
    // A yellow eye, and five petals cut out of the head by painting what is between them green.
    let petal = 0.62 + 0.3 * abs(cos(atan2(in.head.y, in.head.x) * 2.5));
    color = mix(color, vec3f(0.05, 0.085, 0.02), smoothstep(petal - 0.1, petal, r) * step(r, 1.5));
    color = mix(vec3f(0.55, 0.32, 0.02), color, smoothstep(0.22, 0.36, r));
  }
  let frost = in.flags.x;
  let nv = saturate(dot(n.face, v));
  // Rime: grey-white all over, bluest and brightest along the edges.
  color = mix(color, vec3f(0.36, 0.41, 0.5), frost * (0.3 + 0.25 * t));
  color = mix(color, vec3f(0.55, 0.68, 0.95), frost * pow(1.0 - nv, 2.0));
  let occlusion = textureLoad(occlusion_map, vec2u(in.clip.xy), 0).r;
  let open = in.color.a * (1.0 - 0.4 * occlusion);
  var light = color * environment_irradiance(in.world, n.lit) * open;
  // A thin blade lets through what comes from behind, yellow-green.
  let thin = smoothstep(0.05, 0.9, t) * (1.0 - 0.5 * frost);
  let through = color * vec3f(1.35, 1.4, 0.45) * thin;

  if day.sun_on > 0.0 {
    let l = day.sun_direction;
    let reach = sun_shadow(in.world, vec3f(0.0)) * day.sun_color;
    let against = pow(saturate(dot(-v, l)), 4.0);
    let back = 0.45 * saturate(-dot(n.face, l)) + 1.3 * against * (0.4 + 0.6 * near);
    var sun = color * saturate(dot(n.lit, l)) * open + through * back * in.color.a;
    let h = normalize(v + l);
    let graze = pow(1.0 - saturate(dot(v, h)), 5.0) * 0.96 + 0.04;
    sun += vec3f(pow(saturate(dot(n.face, h)), 24.0) * graze * 2.0 * t * in.color.a * near);
    light += sun * reach / PI;
  }
  if RING == 0u {
    let list = lights_near(in.world);
    for (var i = 0u; i < list.count; i++) {
      let index = light_index(list, i);
      let lamp = unshadowed_light(index, in.world);
      if unseen(lamp.radiance) {
        continue;
      }
      let l = lamp.to_light;
      let lit = color * saturate(dot(n.lit, l)) + through * saturate(-dot(n.face, l)) * 0.5;
      light += lit * in.color.a / PI * lamp.radiance * shadow_of(index, in.world, vec3f(0.0), l);
    }
  }
  let air = air_to(in.world);
  return vec4f(light * air.through + air.light, 1.0);
}
