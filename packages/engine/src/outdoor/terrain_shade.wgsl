// What the ground looks like at a pixel, for the prepass and, through opaque.wgsl, the opaque pass and
// probe faces. After terrain.wgsl and the helpers of surface.wgsl.
@group(1) @binding(4) var ground_map: texture_2d_array<f32>;
@group(1) @binding(5) var<storage, read> materials: array<MaterialData>;
var<private> material: MaterialData;

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f,
  @location(3) @interpolate(flat) material: u32,
  @location(4) previous_clip: vec4f, // prepass only
}

// What opaque.wgsl asks of pieces that are cut out or have two sides: the ground has none.
const MATERIAL = 0xffffffffu;
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}

fn pull(vertex: u32, instance: u32) -> GroundVertex {
  return ground_vertex(vertex, instance);
}
fn vary(in: GroundVertex) -> Varying {
  let halved = land.map_step - 1u;
  let level = max(in.level, halved);
  let shape = textureLoad(ground_map, min(in.at >> vec2u(level),
    textureDimensions(ground_map, level - halved) - 1u), 0, level - halved);
  var out: Varying;
  out.clip = g.view_proj * vec4f(in.position, 1.0);
  out.world = in.position;
  out.object = in.position;
  out.normal = up_from(shape.xy);
  out.material = land.layers[0].x;
  return out;
}
fn up_from(slope: vec2f) -> vec3f {
  return vec3f(slope.x, sqrt(max(1.0 - dot(slope, slope), 0.0025)), slope.y);
}

// The two layers that matter most around q (in samples), and how much of the second. Any others are taken off both,
// so that nothing jumps where they change places.
struct Pair {
  a: u32,
  b: u32,
  share: f32, // 0..0.5
}
fn pair_at(samples: vec2f) -> Pair {
  let q = samples / f32(land.map_step);
  let last = f32((land.side - 1u) / land.map_step) - 1.0;
  let cell = clamp(floor(q), vec2f(0.0), vec2f(last));
  let f = saturate(q - cell);
  let c = vec2u(cell);
  let ids = vec4u(vec4f(
    textureLoad(ground_map, c, 0, 0).a,
    textureLoad(ground_map, c + vec2u(1u, 0u), 0, 0).a,
    textureLoad(ground_map, c + vec2u(0u, 1u), 0, 0).a,
    textureLoad(ground_map, c + vec2u(1u, 1u), 0, 0).a,
  ) + 0.5);
  if all(ids == ids.xxxx) {
    return Pair(ids.x, ids.x, 0.0);
  }
  let w = vec4f((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  var best = vec3f(-1.0, -1.0, 0.0);
  var which = vec2u(0u);
  for (var i = 0u; i < 4u; i++) {
    // Counted once, at its first corner.
    if (i > 0u && ids[i] == ids.x) || (i > 1u && ids[i] == ids.y) || (i > 2u && ids[i] == ids.z) {
      continue;
    }
    let sum = dot(w, select(vec4f(0.0), vec4f(1.0), ids == vec4u(ids[i])));
    if sum > best.x {
      best = vec3f(sum, best.xy);
      which = vec2u(ids[i], which.x);
    } else if sum > best.y {
      best = vec3f(best.x, sum, best.y);
      which.y = ids[i];
    } else {
      best.z = max(best.z, sum);
    }
  }
  best = max(best, vec3f(0.0));
  let rest = best.xy - best.z;
  return Pair(which.x, which.y, rest.y / max(rest.x + rest.y, 1e-4));
}

fn choose(cover: u32) {
  let layer = layer_of(cover);
  material = materials[land.layers[layer / 4u][layer % 4u]];
  if cover >= 16u {
    material.base *= land.fields[(cover - 16u) * 2u].rgb;
  }
  if material.tiling <= 0.0 {
    material.tiling = 0.25;
  }
}

// The chosen material on the slope `n`, its pattern `scale` times as large as painted. Triplanar where steep.
fn painted(p: vec3f, dx: vec3f, dy: vec3f, n: vec3f, scale: f32) -> Layer {
  if material.layer < 0.0 {
    return Layer(vec4f(1.0, 1.0, 1.0, 0.5), 1.0, 1.0, vec3f(0.0));
  }
  var layer = Layer(vec4f(0.0), 0.0, 0.0, vec3f(0.0));
  let k = material.tiling / scale;
  // The top gives way late: slopes one can walk on are read once.
  var w = pow(abs(n) * vec3f(1.0, 1.15, 1.0), vec3f(8.0));
  w = max(w / (w.x + w.y + w.z) - 0.08, vec3f(0.0));
  w /= w.x + w.y + w.z;
  let s = select(vec3f(-1.0), vec3f(1.0), n >= vec3f(0.0));
  let down = vec3f(0.0, -1.0, 0.0);
  if w.y > 0.0 {
    project(&layer, w.y, vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), p * k, dx * k, dy * k);
  }
  if w.x > 0.0 {
    project(&layer, w.x, vec3f(0.0, 0.0, -s.x), down, p * k, dx * k, dy * k);
  }
  if w.z > 0.0 {
    project(&layer, w.z, vec3f(s.z, 0.0, 0.0), down, p * k, dx * k, dy * k);
  }
  return layer;
}

// Large patches of colour, as sun, water and age leave them; layers of rock where it is steep.
fn weathered(p: vec3f, up: f32) -> vec3f {
  let small = noise(p.xz / 9.0 + 3.0);
  let wide = noise(mat2x2f(0.8, 0.6, -0.6, 0.8) * p.xz / 41.0);
  let vast = noise(p.xz / 163.0 + 11.0);
  let dry = 0.3 * small + 0.4 * wide + 0.3 * vast;
  var tint = mix(vec3f(0.72, 0.8, 0.78), vec3f(1.28, 1.17, 1.02), smoothstep(0.15, 0.85, dry));
  let steep = 1.0 - smoothstep(0.55, 0.85, up);
  if steep > 0.0 {
    let along = dot(p.xz, vec2f(0.021, 0.017));
    let bed = p.y * 0.17 + 2.5 * wide + 5.0 * along;
    let bands = 0.6 * noise(vec2f(along * 3.0, bed)) + 0.4 * noise(vec2f(along * 9.0 + 5.0, bed * 2.7));
    // Water runs down in dark stripes.
    let run = noise(vec2f((p.x - p.z) * 0.33, p.y * 0.035 + 7.0));
    tint *= mix(1.0, (0.68 + 0.6 * bands) * (0.8 + 0.35 * run), steep);
  }
  return tint;
}

// Light that waves gather on the bed: bright lines where slow, bent waves cross.
fn caustics(xz: vec2f, t: f32) -> f32 {
  var q = xz * 4.3;
  var bright = 1.0;
  for (var i = 0; i < 3; i++) {
    let s = t * (0.55 + 0.17 * f32(i));
    q += vec2f(sin(q.y * 1.31 + s + f32(i) * 2.1), cos(q.x * 1.17 - s * 1.1)) * 0.72;
    bright *= abs(sin(q.x + 0.4 * q.y) * 0.5 + sin(q.y - 0.3 * q.x) * 0.5);
  }
  return pow(1.0 - pow(bright, 0.33), 5.0) * 4.5;
}

// Moves p along the view ray to where it meets the pattern's own height, for level ground close by.
fn sunk(p: vec3f, dx: vec3f, dy: vec3f, v: vec3f, depth: f32) -> vec3f {
  let k = material.tiling;
  let uv = p.xz * k;
  // The copy that texel_varied shows here.
  let copy = sin(vec2f(3.0, 7.0) * round(noise(uv * 0.37) * 8.0));
  let step = -v.xz / max(v.y, 0.25) * depth;
  var off = vec2f(0.0);
  for (var i = 0; i < 3; i++) {
    let h = textureSampleGrad(albedo_map, material_sampler, uv + off * k + copy, i32(material.layer),
      dx.xz * k, dy.xz * k).a;
    off = mix(off, step * (1.0 - h), 0.7);
  }
  return p + vec3f(off.x, 0.0, off.y);
}

// `depth`: metres of water over the ground here. Soaked below the surface and a little above it.
fn soak(base: ptr<function, vec3f>, rough: ptr<function, f32>, height: f32, depth: f32) {
  let wet = smoothstep(-0.42, -0.04, depth + 0.3 * (0.5 - height));
  *base *= mix(1.0, 0.5, wet);
  *rough *= mix(1.0, 0.45, wet);
}

fn surface(in: Varying) -> Surface {
  // Derivatives come first: the sampling below branches, and they may not.
  let dx = dpdx(in.world);
  let dy = dpdy(in.world);
  let texels = land.spacing * f32(land.side);
  let uv = ground_uv(in.world.xz);
  let shape = textureSampleGrad(ground_map, material_sampler, uv, 0, dx.xz / texels, dy.xz / texels);
  let afar = textureSampleGrad(ground_map, material_sampler, uv, 1, dx.xz / texels, dy.xz / texels);
  let geo = up_from(shape.xy);
  let d = distance(g.camera, in.world);

  var base = afar.rgb;
  var rough = afar.a;
  var occlusion = 1.0;
  var height = 0.5;
  var tilt = vec3f(0.0);
  let gone = smoothstep(0.55 * land.far, land.far, d);
  plants = 0.0;
  if gone >= 1.0 {
    choose(u32(textureLoad(ground_map, vec2u(uv * vec2f(textureDimensions(ground_map))), 0, 0).a + 0.5));
    plants = material.translucency;
  }
  if gone < 1.0 {
    // Borders wander by a metre or two, so that the grid of samples does not show.
    let q = in.world.xz;
    let wander = vec2f(noise(q * 0.31), noise(q * 0.31 + 19.0)) * 1.5
      + vec2f(noise(q * 1.7 + 7.0), noise(q * 1.7 + 31.0)) * 0.5 - 1.0;
    let both = pair_at(ground_at(q) + wander);
    let v = normalize(g.camera - in.world);
    // The pattern grows with distance instead of repeating: at most two sizes at a time.
    let huge = smoothstep(380.0, 950.0, d);
    let grown = select(smoothstep(28.0, 90.0, d), huge, huge > 0.0);
    let sizes = select(vec2f(1.0, 5.3), vec2f(5.3, 27.0), huge > 0.0);
    var near = Layer(vec4f(0.0), 0.0, 0.0, vec3f(0.0));
    var tinted = vec3f(0.0);
    var top = 0.0;
    for (var i = 0u; i < 2u; i++) {
      let share = select(1.0 - both.share, both.share, i == 1u);
      // Far away a border is narrower than what one can see.
      if share < 0.02 || (i == 1u && huge >= 1.0) {
        continue;
      }
      choose(select(both.a, both.b, i == 1u));
      var layer = Layer(vec4f(0.0), 0.0, 0.0, vec3f(0.0));
      if grown < 1.0 {
        var p = in.world;
        if land.relief > 0.0 && d < 14.0 && geo.y > 0.75 && material.layer >= 0.0 {
          p = sunk(p, dx, dy, v, land.relief * (1.0 - smoothstep(8.0, 14.0, d)));
        }
        layer = painted(p, dx, dy, geo, sizes.x);
      }
      if grown > 0.0 {
        let wide = painted(in.world, dx, dy, geo, sizes.y);
        layer = Layer(mix(layer.albedo, wide.albedo, grown), mix(layer.rough, wide.rough, grown),
          mix(layer.occlusion, wide.occlusion, grown), mix(layer.tilt, wide.tilt, grown));
      } else if land.detail > 0.0 && d < 70.0 {
        let wide = painted(in.world, dx, dy, geo, 5.3);
        layer.tilt += 0.7 * wide.tilt;
        layer.occlusion *= mix(1.0, wide.occlusion, 0.6);
      }
      let work = worked(select(both.a, both.b, i == 1u), q, v, length(max(abs(dx.xz), abs(dy.xz))));
      layer.albedo = vec4f(layer.albedo.rgb * work.tone, layer.albedo.a);
      layer.tilt += work.tilt;
      let reach = share * (0.35 + layer.albedo.a);
      // What the higher one of two wins at the border.
      let weight = max(reach - (top - 0.12), 0.0);
      let old = max(top - (max(reach, top) - 0.12), 0.0);
      let t = select(weight / max(weight + old, 1e-4), 1.0, i == 0u || top == 0.0);
      tinted = mix(tinted, material.base * layer.albedo.rgb, t);
      plants = mix(plants, material.translucency, t);
      near = Layer(mix(near.albedo, layer.albedo, t), mix(near.rough, layer.rough * material.roughness, t),
        mix(near.occlusion, layer.occlusion, t), mix(near.tilt, layer.tilt, t));
      top = max(top, reach);
    }
    base = mix(tinted * weathered(in.world, geo.y), base, gone);
    rough = mix(near.rough, rough, gone);
    occlusion = mix(near.occlusion, 1.0, gone);
    height = near.albedo.a;
    tilt = near.tilt * (1.0 - gone);
  }
  choose(0u);
  material.clearcoat = 0.0;
  material.metallic = 0.0;
  material.translucency = 0.0; // the ground is no leaf
  material.emissive = vec3f(0.0);

  if shape.b > -1.0 {
    // On a wall the samples lie metres apart in height: there it is wet in streaks, without an edge.
    let wall = 1.0 - smoothstep(0.45, 0.8, geo.y);
    let streak = noise(vec2f((in.world.x - in.world.z) * 0.9, in.world.y * 0.09));
    soak(&base, &rough, height, mix(shape.b, min(shape.b, 0.1) - 0.75 * streak, wall));
    if shape.b > 0.0 && d < 90.0 {
      // Sharpest about a metre down.
      let sharp = smoothstep(0.02, 0.5, shape.b) * exp(-0.28 * shape.b)
        * (1.0 - smoothstep(50.0, 90.0, d)) * smoothstep(0.55, 0.85, geo.y);
      let falls = in.world.xz + day.sun_direction.xz / max(day.sun_direction.y, 0.35) * shape.b;
      base *= 1.0 + sharp * day.sun_on * sun_shadow(in.world, geo).g
        * (min(caustics(falls, land.tide), 2.4) - 0.45);
    }
  }
  let rain = g.wetness * smoothstep(0.4, 0.9, geo.y);
  base *= mix(1.0, 0.62, rain);
  rough *= mix(1.0, 0.6, rain);

  tilt -= geo * dot(geo, tilt);
  let n = normalize(geo + tilt);
  var out: Surface;
  out.base = min(base, vec3f(0.95));
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = widen(clamp(rough, 0.05, 1.0), dpdx(n), dpdy(n));
  out.f0 = vec3f(0.04);
  out.occlusion = occlusion;
  out.coat_roughness = 0.05;
  out.puddle = 0.0;
  plants *= 1.0 - 0.6 * rain;
  return out;
}
