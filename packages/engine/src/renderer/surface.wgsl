// What a surface is at a pixel. Prepass and opaque both call `surface`, so that screen-space effects
// see the same normal and roughness as the shading does.
@group(3) @binding(0) var albedo_map: texture_2d_array<f32>; // base colour, height
@group(3) @binding(1) var surface_map: texture_2d_array<f32>; // normal xy, roughness, occlusion
@group(3) @binding(2) var material_sampler: sampler;

struct Surface {
  base: vec3f,
  metallic: f32,
  normal: vec3f,
  roughness: f32,
  f0: vec3f,
  occlusion: f32,
  coat_roughness: f32,
  puddle: f32,
}
// 0..1: how much of the surface is blades and leaves lying to all sides. They have no sheen against the light, which
// comes through them instead. Only land sets it.
var<private> plants = 0.0;

fn hash2(p: vec2i) -> f32 {
  let q = bitcast<vec2u>(p) * vec2u(1597334673u, 3812015801u);
  let n = (q.x ^ q.y) * 1597334673u;
  return f32(n >> 8u) / 16777216.0;
}

// Value noise, 0..1, one feature per unit.
fn noise(p: vec2f) -> f32 {
  let i = vec2i(floor(p));
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2i(1, 0)), u.x),
    mix(hash2(i + vec2i(0, 1)), hash2(i + vec2i(1, 1)), u.x),
    u.y,
  );
}

struct Texel {
  albedo: vec4f,
  data: vec4f,
}

fn texel(uv: vec2f, dx: vec2f, dy: vec2f) -> Texel {
  let layer = i32(material.layer);
  return Texel(
    textureSampleGrad(albedo_map, material_sampler, uv, layer, dx, dy),
    textureSampleGrad(surface_map, material_sampler, uv, layer, dx, dy),
  );
}

// Texture repetition, technique 3 (Inigo Quilez): slow noise picks between shifted copies, and the
// higher of the two wins the transition.
fn texel_varied(uv: vec2f, dx: vec2f, dy: vec2f) -> Texel {
  let k = noise(uv * 0.37) * 8.0;
  let i = floor(k);
  let f = k - i;
  // Near the ends of a step one copy wins whatever the heights are, and the other is not read.
  let reach = 1.6 * f * (1.0 - f);
  if f + reach <= 0.2 {
    return texel(uv + sin(vec2f(3.0, 7.0) * i), dx, dy);
  }
  if f - reach >= 0.8 {
    return texel(uv + sin(vec2f(3.0, 7.0) * (i + 1.0)), dx, dy);
  }
  let a = texel(uv + sin(vec2f(3.0, 7.0) * i), dx, dy);
  let b = texel(uv + sin(vec2f(3.0, 7.0) * (i + 1.0)), dx, dy);
  let t = smoothstep(0.2, 0.8, f - 1.6 * f * (1.0 - f) * (a.albedo.a - b.albedo.a));
  return Texel(mix(a.albedo, b.albedo, t), mix(a.data, b.data, t));
}

// `Material.glow`: `tiling` is -1 for layer 0 and so on.
fn glow_at(uv: vec2f, dx: vec2f, dy: vec2f) -> vec3f {
  return textureSampleGrad(albedo_map, material_sampler, uv, i32(-1.0 - material.tiling), dx, dy).rgb;
}

// `Material.metalMap`: the texture's alpha is metal, no height.
fn metal_at(alpha: f32) -> f32 {
  return select(material.metallic, (material.metallic - 2.0) * alpha, material.metallic >= 2.0);
}

// Slope of a sampled tangent normal along the texture's u and v.
fn slope(data: vec4f) -> vec2f {
  let t = data.xy * 2.0 - 1.0;
  return t / sqrt(max(1.0 - dot(t, t), 0.1));
}

struct Layer {
  albedo: vec4f,
  rough: f32,
  occlusion: f32,
  tilt: vec3f, // added to the unit normal, in the space of the projection
}

// One triplanar projection: t and b are the object-space directions of growing u and v.
fn project(out: ptr<function, Layer>, weight: f32, t: vec3f, b: vec3f, p: vec3f, dx: vec3f, dy: vec3f) {
  let s = texel_varied(
    vec2f(dot(p, t), dot(p, b)),
    vec2f(dot(dx, t), dot(dx, b)),
    vec2f(dot(dy, t), dot(dy, b)),
  );
  let d = slope(s.data);
  (*out).albedo += s.albedo * weight;
  (*out).rough += s.data.b * weight;
  (*out).occlusion += s.data.a * weight;
  (*out).tilt += (t * d.x + b * d.y) * weight;
}

// Specular antialiasing (Tokuyoshi and Kaplanyan): where the normal varies within a pixel, widen
// the lobe to cover it.
fn widen(roughness: f32, dx: vec3f, dy: vec3f) -> f32 {
  let variance = 0.15915494 * (dot(dx, dx) + dot(dy, dy));
  let a = roughness * roughness;
  return sqrt(sqrt(saturate(a * a + min(2.0 * variance, 0.18))));
}

const PUDDLE_LEVEL = 0.385; // about a third of the floor lies below it

// Slope of the water from rings spreading where drops land: one drop at a time in each cell of
// three offset layers, its ring ending inside the cell.
const RING_CELL = 0.28;
fn ripples(p: vec2f, time: f32) -> vec2f {
  var tilt = vec2f(0.0);
  for (var layer = 0; layer < 3; layer++) {
    let q = p / RING_CELL + f32(layer) * vec2f(0.37, 0.71);
    let cell = vec2i(floor(q));
    let seed = hash2(cell + vec2i(layer * 71, layer * 113));
    let beat = time * 1.4 + seed;
    let age = fract(beat);
    // Every drop lands somewhere new.
    let drop = cell + vec2i(i32(floor(beat)) * 17, layer);
    let centre = 0.3 + 0.4 * vec2f(hash2(drop), hash2(drop + 57));
    let out = fract(q) - centre;
    let d = length(out);
    let wave = (d - 0.3 * age) * 40.0;
    let envelope = max(1.0 - wave * wave / 10.0, 0.0) * (1.0 - age) * (1.0 - age);
    tilt += out / max(d, 1e-4) * sin(wave * 1.6) * envelope;
  }
  return tilt;
}

// `Material.snow`: how much of the pixel is white. `lies` is smooth over the whole mountain; what makes an edge of it is the rock:
// snow stays on beds that lean a little, in gullies and cracks, and breaks up into flecks where it thins out.
fn snow_at(lies: f32, u: f32, p: vec3f, foot: f32, hollow: f32) -> f32 {
  if lies < -0.75 {
    return 0.0;
  }
  let along = u * 130.0;
  let sway = noise(vec2f(along / 210.0, p.y / 170.0));
  let bed = noise(vec2f(along / 95.0, (p.y + 0.22 * along) / 13.0 + 3.5 * sway));
  let gully = noise(vec2f(along / 27.0 + 2.0 * sway, p.y / 150.0));
  let fine = mix(noise(vec2f(along / 11.0, (p.y + 0.3 * along) / 3.7)), 0.5, smoothstep(1.5, 5.0, foot));
  let edge = lies + 0.62 * (bed - 0.5) + 0.5 * (gully - 0.5) + 0.2 * (fine - 0.5) + 0.3 * hollow;
  let soft = 0.035 + 0.012 * min(foot, 12.0);
  return smoothstep(-soft, soft, edge);
}

fn surface(in: Varying) -> Surface {
  let geo = normalize(in.normal);
  // Derivatives come first: the sampling below branches, and they may not.
  let dx = dpdx(in.object);
  let dy = dpdy(in.object);
  let world_dx = dpdx(in.world);
  let world_dy = dpdy(in.world);
  let snowy = material.sway < 0.0;
  let uv = vec2f(in.uv.x, select(in.uv.y, in.object.y / material.sway, snowy));
  let uv_dx = dpdx(uv);
  let uv_dy = dpdy(uv);

  var base = material.base;
  var rough = material.roughness;
  var occlusion = 1.0;
  var height = 0.5;
  var n = geo;

  if material.layer >= 0.0 {
    var layer = Layer(vec4f(0.0), 0.0, 0.0, vec3f(0.0));
    if material.tiling > 0.0 {
      let on = normalize(in.object_normal);
      var w = pow(abs(on), vec3f(8.0));
      w = max(w / (w.x + w.y + w.z) - 0.02, vec3f(0.0));
      w /= w.x + w.y + w.z;
      let p = in.object * material.tiling;
      let px = dx * material.tiling;
      let py = dy * material.tiling;
      // Each side is mirrored as needed, so that pictures read upright and unflipped.
      let s = select(vec3f(-1.0), vec3f(1.0), on >= vec3f(0.0));
      let down = vec3f(0.0, -1.0, 0.0);
      if w.x > 0.0 {
        project(&layer, w.x, vec3f(0.0, 0.0, -s.x), down, p, px, py);
      }
      if w.y > 0.0 {
        project(&layer, w.y, vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, s.y), p, px, py);
      }
      if w.z > 0.0 {
        project(&layer, w.z, vec3f(s.z, 0.0, 0.0), down, p, px, py);
      }
      let tilt = layer.tilt - on * dot(on, layer.tilt);
      n = normalize(mat3x3f(in.axis_x, in.axis_y, in.axis_z) * (on + tilt));
    } else {
      let s = texel(uv, uv_dx, uv_dy);
      // Tangent frame from screen derivatives (Schueler): the directions of growing u and v.
      let across = cross(world_dy, geo);
      let along = cross(geo, world_dx);
      let side = sign(dot(world_dx, across));
      let t = (across * uv_dx.x + along * uv_dy.x) * side;
      let b = (across * uv_dx.y + along * uv_dy.y) * side;
      let scale = inverseSqrt(max(max(dot(t, t), dot(b, b)), 1e-20));
      let d = slope(s.data);
      n = normalize(geo + (t * d.x + b * d.y) * scale);
      layer = Layer(s.albedo, s.data.b, s.data.a, vec3f(0.0));
    }
    base *= layer.albedo.rgb;
    height = layer.albedo.a;
    rough *= layer.rough;
    occlusion = layer.occlusion;
    if snowy {
      let white = snow_at(in.uv.y, in.uv.x, in.object, max(length(dx), length(dy)), 1.0 - occlusion);
      base = mix(base, vec3f(0.79, 0.82, 0.87) * (0.93 + 0.07 * noise(in.object.xz / 19.0)), white);
      rough = mix(rough, 0.7, white);
      occlusion = mix(occlusion, 1.0, white);
      n = normalize(mix(n, geo, 0.85 * white));
    }
  }

  // Leaves: whole units of u are how deep in the crown the card hangs, 0 (outside) to 7.
  if material.translucency > 0.0 {
    occlusion *= 1.0 - clamp(floor(in.uv.x), 0.0, 7.0) / 8.0;
  }

  rough = widen(rough, dpdx(n), dpdy(n));
  let coat_roughness = widen(0.05, dpdx(geo), dpdy(geo));
  var metallic = metal_at(height);
  var f0 = mix(vec3f(0.04), base, metallic);
  var puddle = 0.0;

  let wet = material.porosity * g.wetness;
  if wet > 0.0 {
    let up = smoothstep(0.7, 0.95, geo.y);
    // Metres on the ground; the height term keeps storeys from repeating each other.
    let q = in.object.xz + in.object.y * vec2f(5.1, 2.7);
    let turned = mat2x2f(0.8, 0.6, -0.6, 0.8) * q;
    // Water only stands on what is close to level.
    let flatness = smoothstep(0.975, 0.998, geo.y);
    var level = 1.0; // above any water
    if flatness > 0.0 {
      level = 0.62 * noise(q / 4.2) + 0.28 * noise(turned / 1.3) + 0.1 * noise(turned * 2.9)
        + (height - 0.5) * 0.16;
    }
    let water = mix(-0.1, PUDDLE_LEVEL, smoothstep(0.1, 0.8, wet));
    let soft = 0.006 + 0.15 * (length(dx.xz) + length(dy.xz));
    puddle = (1.0 - smoothstep(water - soft, water + soft, level)) * flatness;
    let rim = (1.0 - smoothstep(water, water + 0.07, level)) * flatness;

    let damp = saturate(wet) * up;
    // Low spots and patches stay glossier, so the sheen breaks up.
    var dryness = 0.0; // of no account where nothing is damp
    if damp > 0.0 {
      let patchy = noise(turned * 1.7 + 31.0) * 0.5 + noise(q * 0.6 + 7.0) * 0.5;
      dryness = smoothstep(0.25, 0.75, patchy + (height - 0.5) * 0.8);
    }
    rough *= mix(1.0, mix(0.34, 0.8, dryness) * (1.0 - 0.35 * rim), damp);
    base *= mix(1.0, mix(0.58, 0.72, dryness) - 0.14 * rim, damp);
    base *= 1.0 - 0.18 * saturate(wet) * (1.0 - up); // porous walls only darken a little
    f0 = mix(vec3f(0.04), base, metallic);

    base *= mix(1.0, 0.75, puddle);
    n = normalize(mix(n, geo, puddle * 0.985));
    rough = mix(rough, 0.04, puddle);
    f0 = mix(f0, vec3f(0.02), puddle);
    metallic *= 1.0 - puddle;
    occlusion = mix(occlusion, 1.0, puddle);

    // Rings fade out where they would be finer than the pixels and only alias.
    let sharp = 1.0 - smoothstep(0.012, 0.05, length(dx.xz) + length(dy.xz));
    let fall = g.rain * up * sharp * mix(0.12 * damp, 1.0, puddle);
    if fall > 0.0 {
      let open = rain_at(in.world);
      if open > 0.0 {
        let slant = ripples(in.world.xz, g.time) * 0.3 * fall * open;
        n = normalize(n + vec3f(slant.x, 0.0, slant.y));
      }
    }
  }
  return Surface(base, metallic, n, rough, f0, occlusion, coat_roughness, puddle);
}

// For passes without a prepass that has cut the pieces already.
fn kept_uncut(in: Varying) -> bool {
  return !cut_discard
    || cut_kept(albedo_map, material_sampler, in.uv, in.material, in.clip.xy, 0.0);
}
