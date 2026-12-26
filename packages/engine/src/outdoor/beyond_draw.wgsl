// The land beyond the terrain in the scene's passes. After beyond.wgsl, the helpers of surface.wgsl and
// `weathered` of terrain_shade.wgsl. Defines what opaque.wgsl expects of vertex.wgsl.
@group(1) @binding(0) var<uniform> beyond: Beyond;
@group(1) @binding(1) var<storage, read> sectors: array<u32>; // those in view
@group(1) @binding(2) var beyond_map: texture_2d<f32>;
@group(1) @binding(3) var near_map: texture_2d_array<f32>; // `ground_map` of land.wgsl
@group(1) @binding(4) var<storage, read> materials: array<MaterialData>;
@group(1) @binding(5) var cover_map: texture_2d<f32>; // of a `BeyondMap`: wood, fields, town, rock
var<private> material: MaterialData;

const SECTOR = 16u; // columns of the mesh
const STEP = 5u; // rows of the map per row of the mesh
const SEAM = 260.0; // metres over which the ground's own look fades

struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) object: vec3f,
  @location(3) @interpolate(flat) material: u32,
  @location(4) previous_clip: vec4f, // prepass only
  @location(5) ground: vec4f, // the terrain's colour and roughness at the nearest border
  @location(6) seam: f32, // 1 at the border
}

// What opaque.wgsl asks of pieces that are cut out or have two sides: the ground has none.
const MATERIAL = 0xffffffffu;
fn kept_uncut(in: Varying) -> bool {
  return true;
}
fn two_sided(in: Varying, front: bool, translucency: f32) -> Varying {
  return in;
}

struct BeyondVertex {
  position: vec3f,
  texel: vec2u,
}
fn pull(vertex: u32, instance: u32) -> BeyondVertex {
  let column = (sectors[instance] * SECTOR + vertex % (SECTOR + 1u)) * (MAP_SIZE.x / COLUMNS) % MAP_SIZE.x;
  let ring = vertex / (SECTOR + 1u);
  var row = 0u;
  if ring > 0u {
    row = 1u + (ring - 1u) * STEP;
  }
  let texel = vec2u(column, row);
  let p = map_point(texel);
  // The first two rings stay under the terrain.
  let sink = select(select(0.0, 0.05, ring == 1u), 1.5, ring == 0u);
  return BeyondVertex(vec3f(p.x, textureLoad(beyond_map, texel, 0).b - sink, p.y), texel);
}
fn up_from(slope: vec2f) -> vec3f {
  return vec3f(slope.x, sqrt(max(1.0 - dot(slope, slope), 0.0025)), slope.y);
}
fn vary(in: BeyondVertex) -> Varying {
  var out: Varying;
  out.clip = g.view_proj * vec4f(in.position, 1.0);
  out.world = in.position;
  out.object = in.position;
  out.material = beyond.layers.x;
  let q = in.position.xz - beyond.centre;
  let d = distance(q, clamp(q, vec2f(-beyond.half), vec2f(beyond.half)));
  out.seam = 1.0 - smoothstep(0.0, SEAM, d);
  // Softened further out, so that the border's detail does not run on in streaks.
  let level = min(2u + u32(d / 60.0), textureNumLevels(near_map) - 1u);
  let inside = clamp(q, vec2f(-beyond.half + 4.0), vec2f(beyond.half - 4.0));
  let at = min(vec2u((inside + beyond.half) / beyond.spacing) >> vec2u(level),
    textureDimensions(near_map, level) - 1u);
  let shape = textureLoad(near_map, at, 0, level);
  out.ground = textureLoad(near_map, at, 1, level);
  out.normal = normalize(mix(up_from(textureLoad(beyond_map, in.texel, 0).xy), up_from(shape.xy), out.seam));
  return out;
}

struct Spot {
  uv: vec2f,
  dx: vec2f,
  dy: vec2f,
}
// Where the map holds p, with the derivatives (atan2 jumps, so they are made by hand).
fn spot(p: vec2f, dx: vec2f, dy: vec2f) -> Spot {
  let q = p - beyond.centre;
  let r = max(length(q), 1.0);
  let angle = atan2(q.x, -q.y);
  let edge = beyond.half * to_square(angle);
  let e = saturate((r - edge) / (beyond.reach - edge));
  let grown = 1.0 + e * (SPREAD - 1.0);
  let size = vec2f(MAP_SIZE);
  let row = 1.0 + log(grown) / log(SPREAD) * (size.y - 2.0);
  let per_metre = (size.y - 2.0) * (SPREAD - 1.0) / (log(SPREAD) * grown * (beyond.reach - edge)) / size.y;
  let turn = vec2f(-q.y, q.x) / (r * r * TURN);
  return Spot(
    vec2f(angle / TURN + 0.5 / size.x, (clamp(row, 1.0, size.y - 1.0) + 0.5) / size.y),
    vec2f(dot(turn, dx), dot(q, dx) / r * per_metre),
    vec2f(dot(turn, dy), dot(q, dy) / r * per_metre),
  );
}

// Crags and gullies finer than the map: slopes of ridged noise, octaves fading before they alias.
struct Crags {
  slope: vec2f,
  height: f32, // about -0.5..0.5, low in gullies
}
fn crags(p: vec2f, footprint: f32) -> Crags {
  var out = Crags(vec2f(0.0), 0.0);
  var q = p / 330.0;
  var turned = mat2x2f(1.0, 0.0, 0.0, 1.0);
  var wave = 330.0;
  var share = 0.5;
  let twist = mat2x2f(0.8, 0.6, -0.6, 0.8);
  for (var i = 0; i < 5; i++) {
    let seen = smoothstep(2.0 * footprint, 5.0 * footprint, wave);
    if seen <= 0.0 {
      break;
    }
    let n = gnoise(q);
    out.height += (0.35 - abs(n.x)) * share * seen;
    // Creases rounded off over a little of the noise.
    let fold = -n.x / sqrt(n.x * n.x + 0.004);
    out.slope += transpose(turned) * n.yz * fold * (0.36 * seen * (1.0 - 0.1 * f32(i)));
    q = twist * q * 2.3 + 7.1;
    turned = twist * turned;
    wave /= 2.3;
    share *= 0.6;
  }
  return out;
}

// The layer's colour from afar: its texture's mean, as terrain_bake.wgsl takes it.
fn mean_of(id: u32) -> vec4f {
  let m = materials[id];
  var mean = vec4f(m.base, m.roughness);
  if m.layer >= 0.0 {
    let end = textureNumLevels(albedo_map) - 1u;
    mean *= vec4f(textureLoad(albedo_map, vec2u(0u), i32(m.layer), end).rgb,
      textureLoad(surface_map, vec2u(0u), i32(m.layer), end).b);
  }
  return mean;
}

fn surface(in: Varying) -> Surface {
  let dx = dpdx(in.world);
  let dy = dpdy(in.world);
  let footprint = min(length(dx), length(dy)) + 0.15 * max(length(dx), length(dy));
  let p = in.world.xz;
  let at = spot(p, dx.xz, dy.xz);
  let shape = textureSampleGrad(beyond_map, material_sampler, at.uv, at.dx, at.dy);
  let land = up_from(shape.xy);
  let ridge = shape.a;
  let real = beyond.natural > 1.5;
  let lies_here = textureSampleGrad(cover_map, material_sampler, at.uv, at.dx, at.dy);

  let warp = vec2f(noise(p / 170.0), noise(p / 170.0 + 9.0)) - 0.5;
  let detail = crags(p + warp * 90.0, footprint);
  let rocky = (1.0 - smoothstep(0.66, 0.88, land.y))
    + 0.4 * smoothstep(0.5 * beyond.snow, beyond.snow, in.world.y);
  let strength = clamp(rocky, 0.03, 1.0) * (1.0 - in.seam);
  let rise = land.xz / max(land.y, 0.2) - detail.slope * strength;
  var n = normalize(mix(vec3f(rise.x, 1.0, rise.y), in.normal, in.seam));
  let up = n.y;

  var patchy = noise(p / 210.0 + 4.0) - 0.5;
  if beyond.natural > 0.0 {
    patchy = 0.55 * noise(p / 830.0 + 9.0) + 0.45 * noise((p + 90.0 * warp) / 250.0 + 4.0) - 0.5;
  }
  let fine = mix(noise(p / 37.0) - 0.5, 0.0, smoothstep(10.0, 30.0, footprint));
  let h = in.world.y + 50.0 * patchy + 20.0 * fine;
  let tint = mix(weathered(in.world, mix(land.y, 1.0, smoothstep(1.0, 4.0, footprint))), vec3f(1.0),
    smoothstep(6.0, 40.0, footprint));

  let low = mean_of(beyond.layers.x);
  var base = low.rgb * (1.0 + 0.35 * patchy);
  if beyond.natural > 0.0 {
    // Fields as streets_natural.wgsl has them, seen as spots of colour.
    let q = vec2f(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) + 120.0 * warp;
    let own = hash2(vec2i(floor(q / vec2f(310.0, 130.0))));
    let crop = mix(vec3f(1.0), select(vec3f(0.7, 1.05, 0.8), vec3f(2.0, 1.55, 1.7), own > 0.62), smoothstep(0.35, 0.5, own));
    let flat_ = select(smoothstep(0.985, 0.998, land.y), lies_here.g, real);
    base *= mix(vec3f(1.0), crop, flat_ * (1.0 - 0.6 * smoothstep(60.0, 200.0, footprint)));
  }
  var rough = low.a;
  if real {
    // High up the meadows are thin and brown.
    base *= mix(vec3f(1.0), vec3f(1.25, 0.95, 0.8), smoothstep(0.45, 0.8, h / beyond.snow));
    // Roofs and walls among gardens.
    let plot = hash2(vec2i(floor(p / 17.0)));
    let roof = select(vec3f(0.26, 0.11, 0.07), vec3f(0.5, 0.48, 0.44), hash2(vec2i(floor(p / 17.0)) + 71) > 0.55);
    let share = mix(0.32, step(0.68, plot), 1.0 - smoothstep(5.0, 17.0, footprint));
    base = mix(base, mix(base * 0.8, roof, share), lies_here.b);
  }

  // Forest: clumps of dark crowns with clearings, thinning towards its upper edge.
  let treeline = 0.6 * beyond.snow;
  var wood = smoothstep(-0.18, 0.02, patchy + 0.5 * fine + 0.25 * (0.5 - ridge))
    * (1.0 - smoothstep(treeline - 45.0, treeline + 20.0, h)) * smoothstep(3.0, 12.0, in.world.y)
    * smoothstep(0.6, 0.72, up);
  if real {
    wood = smoothstep(0.38, 0.62, lies_here.r + 0.3 * fine);
  }
  if wood > 0.0 {
    let trees = mean_of(beyond.layers.w);
    let crown = gnoise(p / 11.0);
    let seen = smoothstep(2.0 * footprint, 5.0 * footprint, 11.0);
    base = mix(base, trees.rgb * (0.62 + 0.25 * patchy + 0.8 * crown.x * seen), wood);
    rough = mix(rough, 0.95, wood);
    n = normalize(n + vec3f(-crown.y, 0.0, -crown.z) * 0.18 * wood * seen * (1.0 - in.seam));
  }

  var stone = max(1.0 - smoothstep(0.68, 0.82, up + 0.12 * detail.height),
    smoothstep(treeline, beyond.snow, h) * (1.0 - smoothstep(0.82, 0.95, up)));
  if real {
    stone = max(stone * (1.0 - 0.85 * wood), smoothstep(0.4, 0.7, lies_here.a + 0.5 * fine));
  }
  if stone > 0.0 {
    let rock = mean_of(beyond.layers.y);
    // Beds of rock, gently folded, and the debris in the gullies.
    let bed = in.world.y / 31.0 + 2.2 * noise(p / 620.0) + 0.6 * warp.x;
    let banded = mix(noise(vec2f(bed, p.x / 900.0)) - 0.5 + 0.6 * (noise(vec2f(bed * 3.1, 7.0)) - 0.5),
      0.0, smoothstep(6.0, 18.0, footprint));
    let gully = smoothstep(-0.25, 0.3, detail.height + (ridge - 0.5));
    let colour = rock.rgb * (0.95 + 0.6 * banded) * mix(0.65, 1.12, gully)
      * mix(vec3f(0.92, 0.96, 1.04), vec3f(1.1, 1.0, 0.9), noise(p / 480.0));
    base = mix(base, colour, stone);
    rough = mix(rough, rock.a, stone);
  }

  // Snow lies above its line, lower down in hollows and gullies, and slides off what is steep.
  let lies = h + (0.5 - ridge) * 260.0 - detail.height * 170.0;
  let snow = smoothstep(beyond.snow - 25.0, beyond.snow + 45.0, lies)
    * smoothstep(0.52, 0.72, up + 0.2 * (0.5 - ridge) - 0.3 * detail.height);
  if snow > 0.0 {
    let white = mean_of(beyond.layers.z);
    base = mix(base, white.rgb, snow);
    rough = mix(rough, white.a, snow);
    n = normalize(mix(n, land, 0.5 * snow * (1.0 - in.seam)));
  }
  base *= tint;

  // At the border it is the terrain's own ground.
  base = mix(base, in.ground.rgb, in.seam);
  rough = mix(rough, in.ground.a, in.seam);
  let wet = smoothstep(-0.42, -0.04, -in.world.y);
  base *= mix(1.0, 0.5, wet);
  let rain = g.wetness * smoothstep(0.4, 0.9, n.y);
  base *= mix(1.0, 0.62, rain);
  rough *= mix(1.0, 0.6, rain);

  material = materials[beyond.layers.x];
  material.clearcoat = 0.0;
  material.metallic = 0.0;
  material.emissive = vec3f(0.0);
  var out: Surface;
  out.base = min(base, vec3f(0.95));
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = widen(clamp(rough, 0.05, 1.0), dpdx(n), dpdy(n));
  out.f0 = vec3f(0.04);
  out.occlusion = mix(1.0, mix(0.55, 1.0, smoothstep(0.1, 0.6, ridge)), (1.0 - in.seam) * (1.0 - snow * 0.6));
  out.coat_roughness = 0.05;
  out.puddle = 0.0;
  if real {
    plants = (1.0 - stone) * (1.0 - snow) * (1.0 - lies_here.b) * (1.0 - 0.6 * rain);
  }
  return out;
}
