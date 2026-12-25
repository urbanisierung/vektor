// People painted by the game (figures.ts): between surface.wgsl, whose `surface` is `plain_surface` here, and prepass.wgsl or
// opaque.wgsl. The game's own part follows and has `fn paint_figure(in: Varying) -> Painted`.
@group(3) @binding(3) var prints: texture_2d<f32>;
@group(3) @binding(4) var<uniform> figure_rows: array<vec4f, FIGURE_ROWS>;
// Set in the prepass: what is `gone` is left out, and the opaque pass finds no equal depth there.
override figure_discard: bool = false;

struct Painted {
  base: vec3f,
  roughness: f32,
  normal: vec3f, // in the world
  occlusion: f32,
  flesh: f32, // 0..1: light enters and comes out redder beside the shadow's edge
  fuzz: f32, // short fibres that catch the light where one looks along the surface
  coat: f32, // water or sweat on top
  gone: bool,
}
var<private> flesh: f32;
var<private> fuzz: f32;

/** Row `n` of the figure a pixel belongs to. */
fn row(n: u32) -> vec4f {
  return figure_rows[u32(material.tiling) * FIGURE_STRIDE + n];
}

fn surface(in: Varying) -> Surface {
  let geo = normalize(in.normal);
  let p = paint_figure(in);
  if figure_discard && p.gone {
    discard;
  }
  let edge = 1.0 - saturate(dot(geo, normalize(g.camera - in.world)));
  flesh = p.flesh;
  fuzz = p.fuzz * edge * edge * edge;
  material.clearcoat = p.coat;
  return Surface(
    p.base, 0.0, p.normal, widen(p.roughness, dpdx(p.normal), dpdy(p.normal)), vec3f(0.035), p.occlusion,
    widen(0.28, dpdx(geo), dpdy(geo)), 0.0,
  );
}

// In place of max(n.l, 0) of a lamp or the sun: around flesh red travels farthest.
fn lit_from(nl: f32) -> vec3f {
  let w = flesh * vec3f(0.34, 0.13, 0.06);
  let around = saturate((vec3f(nl) + w) / (1.0 + w));
  return around * mix(vec3f(1.0), around, flesh * 0.4) * (1.0 + fuzz);
}
// In place of the hard end of light on the side turned away.
fn terminator(facing: f32) -> f32 {
  return saturate(8.0 * facing + 2.0 * flesh);
}
