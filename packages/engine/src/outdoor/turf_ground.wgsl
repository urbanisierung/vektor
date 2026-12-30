// The pitch itself: one sheet at height 0. After turf.wgsl.
struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f,
  @location(3) @interpolate(flat) material: u32,
  @location(4) previous_clip: vec4f, // prepass only
}
fn sheet(vertex: u32) -> Varying {
  // A grid, so that the depth of near and far corners stays exact.
  let cell = vertex / 6u;
  let corner = (vec2u(0x34u, 0x26u) >> vec2u(vertex % 6u)) & vec2u(1u);
  let at = vec2f(vec2u(cell % 12u, cell / 12u) + corner) / vec2f(12.0, 8.0);
  let p = (at * 2.0 - 1.0) * turf.around;
  var out: Varying;
  out.world = vec3f(p.x, 0.0, p.y);
  out.clip = g.view_proj * vec4f(out.world, 1.0);
  out.normal = vec3f(0.0, 1.0, 0.0);
  out.object = out.world;
  return out;
}
@vertex
fn vs_turf(@builtin(vertex_index) vertex: u32) -> Varying {
  return sheet(vertex);
}
@vertex
fn vs_turf_prepass(@builtin(vertex_index) vertex: u32) -> Varying {
  var out = sheet(vertex);
  out.previous_clip = g.prev_view_proj * vec4f(out.world, 1.0);
  return out;
}

const MATERIAL = 0u;
var<private> material: MaterialData;
var<private> materials: array<MaterialData, 1> = array<MaterialData, 1>(
  MaterialData(vec3f(0.5), 0.8, vec3f(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0),
);
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}

const TUFTS = 0.42; // mean height in the picture of blades
fn surface(in: Varying) -> Surface {
  let xz = in.object.xz;
  let dx = dpdx(xz);
  let dy = dpdy(xz);
  let wide = abs(dx) + abs(dy);
  let foot = max(min(length(dx), length(dy)), max(length(dx), length(dy)) * 0.125);
  material = materials[0];
  material.layer = turf.layer;
  // Blades from above; the same picture ten times as large, turned, for the tufts that break up every repeat.
  let turn = mat2x2f(0.8, 0.6, -0.6, 0.8);
  let near = texel_varied(xz / turf.repeat, dx / turf.repeat, dy / turf.repeat);
  let size = turf.repeat * 11.3;
  // Never so sharp that its blades show, a foot long.
  let soft = max(log2(foot * f32(textureDimensions(albedo_map).x) / size), log2(f32(textureDimensions(albedo_map).x)) - 6.8);
  let far = Texel(
    textureSampleLevel(albedo_map, material_sampler, turn * xz / size, i32(material.layer), soft),
    textureSampleLevel(surface_map, material_sampler, turn * xz / size, i32(material.layer), soft),
  );
  let coarse = saturate(0.5 + 2.2 * (far.albedo.a - TUFTS));
  let near_seen = 1.0 - smoothstep(0.004, 0.05, foot);

  // Paint sits on blades: its edge follows them.
  let ragged = (near.albedo.a - 0.5) * 0.03 * near_seen;
  var look = look_at(xz + vec2f(ragged, -ragged), wide);
  let natural = 1.0 - look.made;
  let from_eye = normalize(in.world - g.camera);

  let tufts = 1.0 + (coarse - 0.5) * 0.42 * natural;
  var base = look.color * tufts * mix(vec3f(1.0), near.albedo.rgb * 1.75, mix(0.6, 1.0, near_seen));
  base *= sheen(look.lean, from_eye);
  // Between standing blades one looks down to their feet.
  base *= 1.0 - 0.36 * blades_at(in.world) * natural * (1.0 - 0.6 * look.pressed);
  let grain = near.albedo.a;

  // Soil shows between the blades first, then all over.
  let torn = smoothstep(0.3, 0.62, look.torn + 0.45 * (grain - 0.5) * near_seen + 0.25 * (coarse - 0.5));
  let bare = max(saturate(look.soil * 1.5 - 0.7 * grain * (1.0 - look.soil)), torn);
  let clods = 0.6 + 1.1 * coarse * grain;
  base = mix(base, SOIL * clods, bare);
  base = mix(base, SAND * (0.55 + 0.4 * grain), 0.5 * saturate(look.sand * 1.6 - 0.9 * grain));
  base *= 1.0 - 0.2 * look.pressed;
  let paint = look.paint * (1.0 - 0.75 * bare) * mix(1.0, 0.72 + 0.5 * grain, near_seen);
  base = mix(base, CHALK, saturate(paint));

  let d = slope(near.data) * 0.8 + slope(far.data) * vec2f(0.4) * natural;
  // Seen from low down blades hide each other's shining sides, unless rain has drowned them.
  let steep = max(low_down(from_eye), g.rain);
  let tilt = 0.13 * mix(0.5, 1.0, steep);
  var n = normalize(vec3f(d.x - tilt * look.lean.x, 1.0, d.y - tilt * look.lean.y));
  var rough = mix(0.72, 0.95, bare);
  rough = mix(rough, 0.62, look.made);

  // Water films on the leaves: darker, and lamps drawn out into streaks. Soil soaks it up and shines more.
  let wet = wetness_at(look);
  base *= 1.0 - (0.3 + 0.2 * bare) * wet;
  rough = mix(rough, mix(0.5, 0.3, bare), sqrt(wet));
  if wet > 0.0 && foot < 0.03 {
    // Drops on the tips.
    let cell = floor(xz / 0.011);
    let drop = step(0.93, hash2(vec2i(cell))) * (1.0 - smoothstep(0.006, 0.03, foot));
    rough = mix(rough, 0.12, drop * wet);
    n = normalize(mix(n, vec3f(hash2(vec2i(cell) + 31) - 0.5, 1.0, hash2(vec2i(cell) + 77) - 0.5), drop * 0.7));
    if g.rain > 0.0 {
      let r = ripples(xz, g.time) * 0.12 * g.rain * (0.3 + bare);
      n = normalize(n + vec3f(r.x, 0.0, r.y));
    }
  }
  shine = mix(mix(0.4, 0.11, wet), 0.45, bare) * steep;
  var occlusion = mix(near.data.a, 1.0, 0.4);

  // Snow lies thin: tips come through, lines and what was run on are free of it.
  if turf.snow > 0.0 {
    let lying = turf.snow * (1.0 - 0.92 * max(look.clear, look.swept)) * (1.0 - 0.5 * look.torn);
    let snow = smoothstep(0.12, 0.62, lying * 1.25 - 0.34 * grain - 0.3 * (1.0 - coarse) - 0.35 * (look.hue - 0.4));
    base = mix(base, SNOW * (0.88 + 0.12 * coarse), snow);
    rough = mix(rough, 0.85, snow);
    n = normalize(mix(n, vec3f(d.x * 0.3 + (coarse - 0.5) * 0.1, 1.0, d.y * 0.3), snow));
    occlusion = mix(occlusion, 1.0, snow);
    shine = mix(shine, 0.5, snow);
  }

  var out: Surface;
  out.base = base;
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = widen(rough, dpdx(n), dpdy(n));
  out.f0 = vec3f(0.032, 0.046, 0.026);
  out.occlusion = occlusion;
  out.coat_roughness = 0.05;
  out.puddle = 0.0;
  return out;
}
