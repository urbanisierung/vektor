/**
 * The one array of surface textures. The engine has room for one, so every part of the picture lists its
 * layers here and asks for them by name: `layer: SURFACES["concrete"]!`.
 */
import { type Engine, isLean } from "@vektor/engine";
import { paintSurfaces } from "@vektor/shell";
import { PITCH } from "./pitch/surfaces";
import { STADIUM } from "./stadium/surfaces";

export interface SurfaceSet {
  /** Names, and the metres that one repeat covers. `turf` is painted by `paint_turf(uv: vec2f, px: f32) -> Surf`. */
  layers: Readonly<Record<string, number>>;
  /** See surface.wgsl in the shell. A set is a module of its own: names of helpers need no prefix. */
  wgsl: string;
}
const SETS: readonly SurfaceSet[] = [PITCH, STADIUM];

/** Index of each layer, for `Material.layer`. */
export const SURFACES: Readonly<Record<string, number>> = Object.fromEntries(
  SETS.flatMap(({ layers }) => Object.keys(layers)).map((name, i) => [name, i]),
);

/** A layer takes 11 MB at 1024 texels, 3 MB at 512: phones have the small ones. `?texels=128` for quick stills. */
export async function loadSurfaces(engine: Engine, wanted = 0): Promise<void> {
  const texels = wanted || (isLean(engine.context.quality.tier) ? 512 : 1024);
  const jobs = SETS.map(({ layers, wgsl }) => ({
    wgsl: `${wgsl}
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    ${Object.keys(layers)
      .map((name, k) => `case ${k}u: { return paint_${name.replaceAll("-", "_")}(uv, px); }`)
      .join("\n    ")}
    default: { return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0); }
  }
}`,
    sizes: Object.values(layers),
  }));
  engine.setMaterialTextures(await paintSurfaces(engine.context.device, jobs, texels));
}
