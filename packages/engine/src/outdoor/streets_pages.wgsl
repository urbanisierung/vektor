// The pages that streets_paint.wgsl has painted, read where the table says. Group 3 of the ground and of the water.
struct Pages {
  bias: f32, // of the footprint, see streetplan.ts
  side: f32, // texels of the texture
  across: u32, // pages a side
  lamps: f32, // 0..1 how far the street lamps are on
  half: f32, // metres, of the world
  natural: f32, // 1: painted by streets_natural.wgsl
  snow: f32, // metres, of `Terrain.streets.peaks`; 0: no mountains
  trees: f32,
  rock: vec3f, // colour of the rock, 1: pale limestone
}
@group(3) @binding(0) var pages: texture_2d_array<f32>;
@group(3) @binding(1) var page_sampler: sampler;
@group(3) @binding(2) var<storage, read> page_table: array<u32>;
@group(3) @binding(3) var<uniform> paging: Pages;

const PAGE_LEVELS = 12u;
const PAGE_TEXELS = 256.0;
const PAGE_BORDER = 8.0;
const FINEST_TEXEL = 0.0625;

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
    let q = (xz + paging.half) / (PAGE_TEXELS * FINEST_TEXEL * f32(1u << level));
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
