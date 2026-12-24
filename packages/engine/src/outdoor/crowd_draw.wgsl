// SHAPE
// Where a vertex of a thing is: the same in every pass.
struct Vertex {
  position: vec3f, // x forward, y up, z right
  normal: vec3f,
  colour: u32,
  look: u32,
}
struct Instance {
  at: vec3f,
  colour: u32,
  data: vec4f, // heading x and z, metres since the last frame, size
}
// Read here and not by vertex buffers: with those, indirect draws hang Apple's GPUs from A17 and M3 on (WebKit bug 321876).
@group(1) @binding(0) var<storage, read> vertices: array<array<u32, 8>>;
@group(1) @binding(1) var<storage, read> instances: array<Instance>;
@group(1) @binding(2) var<uniform> first_instance: u32;
fn vertex_at(index: u32) -> Vertex {
  let w = vertices[index];
  return Vertex(bitcast<vec3f>(vec3u(w[0], w[1], w[2])), bitcast<vec3f>(vec3u(w[3], w[4], w[5])), w[6], w[7]);
}
fn instance_at(index: u32) -> Instance {
  return instances[first_instance + index];
}
fn turned(p: vec3f, dir: vec2f) -> vec3f {
  return vec3f(p.x * dir.x - p.z * dir.y, p.y, p.x * dir.y + p.z * dir.x);
}
// Arms and legs swing by the way that was walked, so feet stay where they stand. The top byte of `look` says which
// limb a vertex belongs to, 1 and 2 legs, 3 and 4 arms, and in 1/16 how tall the walker is.
fn walking(v: Vertex, i: Instance) -> vec3f {
  let limb = (v.look >> 24u) & 7u;
  var p = v.position;
  if limb == 0u || i.data.z == 0.0 {
    return p;
  }
  let tall = f32(v.look >> 27u) / 16.0;
  let side = select(-1.0, 1.0, (limb & 1u) == 1u);
  let phase = dot(i.at.xz, i.data.xy) / (1.45 * tall) * 6.2831853;
  if limb < 3u {
    let low = max(0.94 * tall - p.y, 0.0) / 0.94;
    // The foot that comes forward is lifted, its shin behind the knee.
    let lift = max(cos(phase) * side, 0.0);
    p.x += sin(phase) * side * 0.37 * low - lift * 0.2 * tall * smoothstep(0.55 * tall, 0.08 * tall, p.y);
    p.y += lift * 0.09 * low;
  } else {
    let low = clamp(1.42 * tall - p.y, 0.0, 0.7 * tall);
    p.x -= sin(phase) * side * 0.42 * low;
    p.y += abs(sin(phase)) * 0.08 * low;
  }
  return p;
}
fn solid_position(v: Vertex, i: Instance, time: f32) -> vec3f {
  return i.at + turned(walking(v, i) * i.data.w, i.data.xy);
}
// PICTURE
// Defines what opaque.wgsl expects of vertex.wgsl: Varying, materials, material, kept_uncut, two_sided.
override form: u32 = 0u;
const LAMP = 1u;
const LEAF = 2u;
const FOAM = 3u;
const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, -1.0, 1.0, 0.0, 0.0, 0.0),
);
struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f,
  @location(3) @interpolate(flat) material: u32, // always 0
  @location(4) colour: vec3f, // linear
  @location(5) @interpolate(flat) look: u32,
  @location(6) previous_clip: vec4f, // prepass only
  @location(7) @interpolate(flat) kind: u32,
}
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}
fn linear(c: u32) -> vec3f {
  return pow(unpack4x8unorm(c).rgb, vec3f(2.2));
}
// People differ: skin, hair and trousers by a person's chance 0..1. Hair goes with the skin.
const SKIN = array<vec3f, 5>(vec3f(0.62, 0.39, 0.28), vec3f(0.52, 0.31, 0.2), vec3f(0.38, 0.2, 0.12), vec3f(0.2, 0.1, 0.06), vec3f(0.085, 0.045, 0.028));
const HAIR = array<vec3f, 5>(vec3f(0.27, 0.17, 0.07), vec3f(0.075, 0.035, 0.017), vec3f(0.02, 0.013, 0.01), vec3f(0.34, 0.33, 0.32), vec3f(0.16, 0.05, 0.02));
const CLOTH = array<vec3f, 6>(vec3f(0.012, 0.016, 0.03), vec3f(0.035, 0.06, 0.12), vec3f(0.02, 0.02, 0.022), vec3f(0.24, 0.18, 0.11), vec3f(0.09, 0.09, 0.095), vec3f(0.06, 0.07, 0.04));
fn personal(part: u32, chance: f32) -> vec3f {
  let other = fract(chance * 7.37);
  switch part {
    case 1u: {
      // Lighter skins are the more frequent ones.
      return SKIN[u32(chance * chance * 4.99)];
    }
    case 2u: {
      return HAIR[select(u32(other * 4.99), 2u, chance > 0.7)];
    }
    default: {
      return CLOTH[u32(fract(chance * 23.1) * 5.99)];
    }
  }
}
@vertex
fn vs_crowd(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  let v = vertex_at(vertex);
  let i = instance_at(instance);
  var world = solid_position(v, i, g.time);
  if form == LEAF {
    let high = v.position.y * v.position.y * 0.0006;
    world.x += sin(g.time * 1.7 + i.at.x * 0.3 + i.at.z * 0.2) * high;
    world.z += sin(g.time * 1.3 + i.at.z * 0.37) * high;
  }
  var out: Varying;
  out.clip = g.view_proj * vec4f(world, 1.0);
  out.world = world;
  out.normal = turned(v.normal, i.data.xy);
  // Its own noise for every tree and boat.
  out.object = v.position * i.data.w + fract(i.at.xzx * 0.137) * 17.0 * f32(form == LEAF);
  if form == FOAM {
    out.object = v.position;
  }
  out.colour = mix(linear(v.colour), linear(i.colour), f32(v.colour >> 24u) / 255.0);
  let part = (v.look >> 8u) & 0xffu;
  if part > 0u && part < 4u {
    out.colour = personal(part, f32(i.colour >> 24u) / 255.0);
  }
  out.look = v.look;
  // Bark has no share of the tint: it is solid wood among the leaves, with no holes in it.
  out.kind = select(form, 0u, form == LEAF && v.colour >> 24u == 0u);
  let was = world - vec3f(i.data.x, 0.0, i.data.y) * i.data.z;
  out.previous_clip = g.prev_view_proj * vec4f(was, 1.0);
  return out;
}
@vertex
fn vs_lamp(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  let v = vertex_at(vertex);
  let i = instance_at(instance);
  let away = g.camera - i.at;
  let far = length(away);
  let pixel = far * 2.0 / (g.proj[1][1] * g.resolution.y);
  // Above 1 it is a brake lamp: small, and lit by day.
  let brake = i.data.w > 1.5;
  let size = max(select(0.3, 0.13, brake), 0.75 * pixel);
  let right = vec3f(g.view[0].x, g.view[1].x, g.view[2].x);
  let up = vec3f(g.view[0].y, g.view[1].y, g.view[2].y);
  // Towards the eye, clear of the car's own body.
  let world = i.at + away * min(2.5 / max(far, 1.0), 0.5)
    + (right * v.position.x + up * v.position.y) * size;
  var out: Varying;
  out.clip = g.view_proj * vec4f(world, 1.0);
  out.world = world;
  out.normal = away / max(far, 1e-3);
  out.object = vec3f(v.position.xy, select(pow(0.3 / size, 0.8) * i.data.w, -(i.data.w - 2.0) * pow(0.13 / size, 0.8), brake));
  out.colour = linear(i.colour);
  out.look = 0u;
  out.kind = LAMP;
  let was = world - vec3f(i.data.x, 0.0, i.data.y) * i.data.z;
  out.previous_clip = g.prev_view_proj * vec4f(was, 1.0);
  return out;
}

fn lamps_on() -> f32 {
  // At night the light above is the moon's: lamps burn under it, and when whoever has the crowd says so.
  let dark = max(1.0 - smoothstep(-0.02, 0.12, day.sun_direction.y * day.sun_on), day.night);
  return max(dark, g.lamps);
}
fn noise3(p: vec3f) -> f32 {
  return noise(p.xz + p.y * vec2f(0.71, 1.37));
}
fn surface(in: Varying) -> Surface {
  material = materials[0];
  var base = in.colour;
  var n = normalize(in.normal);
  var rough = f32(in.look & 0xffu) / 255.0;
  let metal = f32((in.look >> 8u) & 0xffu) / 255.0;
  var occlusion = 1.0;
  if in.kind == LAMP {
    material.emissive = base * 5.0 * select(in.object.z * lamps_on(), -in.object.z * mix(5.0, 1.0, lamps_on()), in.object.z < 0.0);
    base = vec3f(0.0);
  } else if in.kind == LEAF {
    let clump = noise3(in.object * 1.6);
    let fine = noise3(in.object * 5.0);
    base *= 0.45 + 0.75 * clump + 0.5 * (fine - 0.5);
    let tilt = vec3f(noise3(in.object * 3.1 + 7.0), fine, noise3(in.object * 3.1 + 19.0)) - 0.5;
    n = normalize(n + tilt * 1.1);
    // The inside and the underside of a crown get little light.
    occlusion = mix(0.35, 1.0, saturate(n.y * 0.5 + 0.35 + 0.5 * clump));
    material.translucency = 0.35;
    // A leaf with a glow asks to be shaded as part of one soft crown: more even, and lit through.
    if ((in.look >> 16u) & 0xffu) > 0u {
      base = in.colour * (0.75 + 0.45 * clump + 0.35 * (fine - 0.5));
      n = normalize(normalize(in.normal) + tilt * 0.55);
      occlusion = mix(0.6, 1.0, saturate(n.y * 0.5 + 0.5));
      material.translucency = 0.65;
    }
    rough = 0.9;
    if day.lying > 0.0 {
      // Twigs instead of leaves, and snow on what looks up.
      let lies = saturate(day.lying * 1.2);
      base = mix(base, vec3f(0.17, 0.15, 0.135) * (0.6 + 0.8 * clump), 0.8 * lies);
      base = mix(base, vec3f(0.8, 0.83, 0.88), lies * 0.8 * smoothstep(0.1, 0.75, n.y + 0.5 * (fine - 0.5)));
      material.translucency = mix(0.35, 0.1, lies);
    }
  } else {
    material.emissive = base * f32((in.look >> 16u) & 0xffu) / 255.0 * 4.0 * lamps_on();
    if in.kind == FOAM {
      base = vec3f(0.62, 0.68, 0.7) * (0.8 + 0.3 * noise(in.world.xz * 0.4));
      n = vec3f(0.0, 1.0, 0.0);
      rough = 0.7;
    }
  }
  let f0 = mix(vec3f(0.04), base, metal);
  return Surface(base, metal, n, widen(rough, dpdx(n), dpdy(n)), f0, occlusion, 0.05, 0.0);
}
struct Prepass {
  @location(0) normal: vec4f,
  @location(1) velocity: vec2f,
}
@fragment
fn fs_prepass(in: Varying) -> Prepass {
  let s = surface(in);
  let width = fwidth(in.object.x);
  // Holes are cut here only: the opaque pass draws where this one left its depth.
  if in.kind == LEAF {
    let fine = noise3(in.object * 3.7);
    if fine < 0.34 && width * 3.7 < 0.7 {
      discard;
    }
    // Soft crowns get smaller gaps close by, too: the flat faces of a clump fray into leaves.
    let soft = ((in.look >> 16u) & 0xffu) > 0u;
    if soft && width * 11.0 < 0.7 && noise3(in.object * 11.0 + 5.0) < 0.5 {
      discard;
    }
  } else if form == LAMP {
    if dot(in.object.xy, in.object.xy) > 1.0 {
      discard;
    }
  } else if form == FOAM {
    // Thinner the further astern, and towards the edges of each streak.
    let left = saturate(1.0 + in.object.x / 140.0);
    if noise(in.world.xz * 0.9 + g.time * 0.6) > left * 0.75 {
      discard;
    }
  }
  var velocity = vec2f(0.0);
  if in.previous_clip.w > 0.0 {
    let previous = in.previous_clip.xy / in.previous_clip.w * vec2f(0.5, -0.5) + 0.5;
    velocity = in.clip.xy / g.resolution - g.jitter - previous;
  }
  return Prepass(vec4f(s.normal, s.roughness), velocity);
}
