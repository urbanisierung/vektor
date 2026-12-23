/**
 * The one array of surface textures. The engine has room for one, so every part of the picture lists its
 * layers here and asks for them by name: `layer: SURFACES["kite-skin"]!`.
 */
import type { Engine } from "@vektor/engine";
import { paintSurfaces } from "@vektor/shell";
import { AIRCRAFT } from "./aircraft/surfaces";

/** Layers that belong together, and the WGSL that paints them. */
export interface SurfaceSet {
  /** Names, and the metres that one repeat covers. `kite-skin` is painted by `paint_kite_skin(uv: vec2f, px: f32) -> Surf`. */
  layers: Readonly<Record<string, number>>;
  /** See surface.wgsl in the shell. A set is a module of its own: names of helpers need no prefix. */
  wgsl: string;
}

const SETS: readonly SurfaceSet[] = [AIRCRAFT];
/** Pixels per side. A layer takes 11 MB. */
const SIZE = 1024;
/** Layers to one compute module: more compile together, but one after another. */
const PER_JOB = 2;

/** Index of each layer, for `Material.layer`. */
export const SURFACES: Readonly<Record<string, number>> = Object.fromEntries(
  SETS.flatMap(({ layers }) => Object.keys(layers)).map((name, i) => [name, i]),
);

/** Small pieces for `paintSurfaces`: each counts its layers from 0. */
export function surfaceJobs(sets: readonly SurfaceSet[]): { wgsl: string; sizes: number[] }[] {
  return sets.flatMap(({ layers, wgsl }) => {
    const all = Object.entries(layers);
    return Array.from({ length: Math.ceil(all.length / PER_JOB) }, (_, i) => {
      const some = all.slice(i * PER_JOB, (i + 1) * PER_JOB);
      const cases = some.map(
        ([name], k) => `case ${k}u: { return paint_${name.replaceAll("-", "_")}(uv, px); }`,
      );
      return {
        wgsl: `${wgsl}
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    ${cases.join("\n    ")}
    default: { return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0); }
  }
}`,
        sizes: some.map(([, size]) => size),
      };
    });
  });
}

export async function loadSurfaces(engine: Engine): Promise<void> {
  engine.setMaterialTextures(await paintSurfaces(engine.context.device, surfaceJobs(SETS), SIZE));
}
