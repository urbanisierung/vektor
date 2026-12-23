// What a city's ground looks like at a pixel: the pages that streets_paint.wgsl has painted, read where the table
// says, with fine grain, wet, snow and the light of street lamps on top. After terrain.wgsl's vertices and the helpers of
// surface.wgsl; stands in for terrain_shade.wgsl.
struct Pages {
  bias: f32, // of the footprint, see streetplan.ts
  side: f32, // texels of the texture
  across: u32, // pages a side
  lamps: f32, // 0..1 how far the street lamps are on
}
@group(1) @binding(4) var ground_map: texture_2d_array<f32>;
@group(3) @binding(0) var pages: texture_2d_array<f32>;
@group(3) @binding(1) var page_sampler: sampler;
@group(3) @binding(2) var<storage, read> page_table: array<u32>;
@group(3) @binding(3) var<uniform> paging: Pages;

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
  @location(3) @interpolate(flat) material: u32,
  @location(4) previous_clip: vec4f, // prepass only
}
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
  let shape = textureLoad(ground_map, min(in.at >> vec2u(in.level),
    textureDimensions(ground_map, in.level) - 1u), 0, in.level);
  var out: Varying;
  out.clip = g.view_proj * vec4f(in.position, 1.0);
  out.world = in.position;
  out.object = in.position;
  out.normal = vec3f(shape.x, sqrt(max(1.0 - dot(shape.xy, shape.xy), 0.0025)), shape.y);
  return out;
}

// ---- pages ----
const PAGE_LEVELS = 10u;
const PAGE_TEXELS = 256.0;
const PAGE_BORDER = 8.0;
const FINEST_TEXEL = 0.0625;
const MAP_HALF = 20480.0;

struct Painted {
  look: vec4f,
  more: vec4f,
}
fn page_read(level: u32, entry: u32, q: vec2f, dx: vec2f, dy: vec2f) -> Painted {
  let slot = entry & 0xffu;
  let corner = vec2f(vec2u(slot % paging.across, slot / paging.across)) * (PAGE_TEXELS + 2.0 * PAGE_BORDER);
  let at = (corner + PAGE_BORDER + fract(q) * PAGE_TEXELS) / paging.side;
  let k = 1.0 / (FINEST_TEXEL * f32(1u << level) * paging.side);
  return Painted(textureSampleGrad(pages, page_sampler, at, 0, dx * k, dy * k),
    textureSampleGrad(pages, page_sampler, at, 1, dx * k, dy * k));
}
// The pages around xz, by the pixel's footprint there: the finest ones that are here, faded into the next.
fn painted(xz: vec2f, dx: vec2f, dy: vec2f) -> Painted {
  let a = length(dx);
  let b = length(dy);
  let wide = max(min(a, b), max(a, b) * 0.25) * paging.bias;
  let lod = clamp(log2(max(wide, 1e-5) / FINEST_TEXEL), 0.0, f32(PAGE_LEVELS - 1u));
  var out = Painted(vec4f(0.3, 0.3, 0.3, 0.0), vec4f(0.9, 0.5, 1.0, 0.0));
  var found = 0u;
  let first = u32(lod);
  let fade = smoothstep(0.55, 1.0, fract(lod));
  for (var level = first; level < PAGE_LEVELS; level++) {
    let q = (xz + MAP_HALF) / (PAGE_TEXELS * FINEST_TEXEL * f32(1u << level));
    let page = vec2u(max(q, vec2f(0.0)));
    let entry = page_table[(level * 64u + (page.y & 63u)) * 64u + (page.x & 63u)];
    if entry == 0xffffffffu || (entry >> 8u) != (page.x | (page.y << 12u)) {
      continue;
    }
    let here = page_read(level, entry, q, dx, dy);
    if found == 1u {
      return Painted(mix(out.look, here.look, fade), mix(out.more, here.more, fade));
    }
    out = here;
    found = 1u;
    if level != first || fade <= 0.0 {
      break;
    }
  }
  return out;
}

// A little snow lies first on lawns, last where cars drive.
fn snow_on(soft: f32, xz: vec2f) -> f32 {
  if day.lying <= 0.0 {
    return 0.0;
  }
  let patchy = 0.6 * noise(xz * 0.13) + 0.4 * noise(xz * 0.9);
  return smoothstep(0.35, 0.65, day.lying * 1.7 - (1.0 - soft) * 0.85 + 0.5 * (patchy - 0.5));
}
fn bumps(p: vec2f, size: f32) -> vec2f {
  let e = 0.35;
  let q = p / size;
  let h = noise(q);
  return vec2f(h - noise(q + vec2f(e, 0.0)), h - noise(q + vec2f(0.0, e))) / e;
}

fn surface(in: Varying) -> Surface {
  let dx = dpdx(in.world.xz);
  let dy = dpdy(in.world.xz);
  let geo = normalize(in.normal);
  let xz = in.world.xz;
  let ground = painted(xz, dx, dy);
  if ground.look.a > 0.5 {
    discard; // here the water shows, which lies below
  }
  material = materials[0];
  var base = ground.look.rgb * ground.look.rgb;
  var rough = ground.more.r;
  let soft = ground.more.g;
  var tilt = vec2f(0.0);
  let foot = max(length(dx), length(dy));
  let close = 1.0 - smoothstep(0.02, 0.09, foot);
  if close > 0.0 {
    let fine = noise(xz * 47.0);
    base *= 1.0 + close * (0.5 * (fine - 0.5) + 0.3 * (noise(xz * 11.0) - 0.5));
    tilt = close * mix(0.16, 0.5, soft) * (bumps(xz, 0.05) + bumps(xz, 0.21));
  }
  let wet = g.wetness * smoothstep(0.4, 0.9, geo.y);
  if wet > 0.0 {
    let hard = 1.0 - smoothstep(0.45, 0.8, soft);
    let low = 0.6 * noise(xz * 0.23) + 0.4 * noise(xz * 1.1 + 5.0);
    let puddle = hard * smoothstep(0.62 - 0.22 * wet, 0.68 - 0.18 * wet, low) * smoothstep(0.3, 0.8, wet);
    base *= mix(1.0, 0.52, wet);
    rough = mix(rough, mix(0.62, 0.32, hard), wet);
    rough = mix(rough, 0.06, puddle);
    tilt *= 1.0 - puddle;
    if g.rain > 0.0 && foot < 0.05 {
      tilt += puddle * g.rain * 0.4 * ripples(xz, g.time);
    }
  }
  let snow = snow_on(soft, xz);
  if snow > 0.0 {
    base = mix(base, vec3f(0.8, 0.83, 0.88) * (0.9 + 0.1 * noise(xz * 0.7)), snow * 0.96);
    rough = mix(rough, 0.75, snow);
  }
  if paging.lamps > 0.0 {
    // Some lamps are old and yellow, most new and white.
    let warm = mix(vec3f(1.0, 0.86, 0.68), vec3f(1.0, 0.6, 0.27), smoothstep(0.55, 0.7, noise(xz / 330.0)));
    material.emissive = base * warm * ground.more.a * paging.lamps * 0.75;
  }
  let n = normalize(geo + vec3f(tilt.x, 0.0, tilt.y));
  var out: Surface;
  out.base = min(base, vec3f(0.95));
  out.metallic = 0.0;
  out.normal = n;
  out.roughness = widen(clamp(rough, 0.05, 1.0), dpdx(n), dpdy(n));
  out.f0 = vec3f(0.04);
  out.occlusion = ground.more.b;
  out.coat_roughness = 0.05;
  out.puddle = 0.0;
  return out;
}
