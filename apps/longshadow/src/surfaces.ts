/**
 * The one array of surface textures. The engine has room for one, so every part of the picture lists its
 * layers here and asks for them by name: `layer: SURFACES["meadow"]!`.
 */
import type { Engine } from "@vektor/engine";
import { createSurfaceTextures } from "@vektor/shell";
import { GROUND } from "./land/ground";
import { CLOTHES } from "./people/surfaces";
import { HOUSE } from "./places/kit/surfaces";
import { MACHINES } from "./wardens/surfaces";
import { RUIN } from "./places/kit/ruin-surfaces";

/** Layers that belong together, and the WGSL that paints them. */
export interface SurfaceSet {
  /** Names of functions `paint_<name>(uv: vec2f, px: f32) -> Surf`, and the metres that one repeat covers. */
  layers: Readonly<Record<string, number>>;
  /** See surface.wgsl in the shell. Prefix helpers, because all sets share one module. */
  wgsl: string;
}

const SETS: readonly SurfaceSet[] = [GROUND, CLOTHES, HOUSE, RUIN, MACHINES];
/** Pixels per side. A layer takes 2.8 MB at 512 and 11 MB at 1024. */
const SIZE = 512;

/** WGSL of all sets with one `paint`. Those not in `wanted` keep their number and stay white. */
export function joinSurfaces(
  sets: readonly SurfaceSet[],
  wanted = sets,
): { wgsl: string; sizes: number[] } {
  const names = sets.flatMap(({ layers }) => Object.keys(layers));
  if (new Set(names).size !== names.length) throw new Error("two surfaces with one name");
  const painted = new Set(wanted.flatMap(({ layers }) => Object.keys(layers)));
  const cases = names.flatMap((name, i) =>
    painted.has(name) ? [`case ${i}u: { return paint_${name}(uv, px); }`] : [],
  );
  return {
    wgsl: `${wanted.map(({ wgsl }) => wgsl).join("\n")}
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    ${cases.join("\n    ")}
    default: { return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0); }
  }
}`,
    sizes: sets.flatMap(({ layers }) => Object.values(layers)),
  };
}

/** Index of each layer, for `Material.layer`. */
export const SURFACES: Readonly<Record<string, number>> = Object.fromEntries(
  SETS.flatMap(({ layers }) => Object.keys(layers)).map((name, i) => [name, i]),
);

export function createSurfaces(engine: Engine, size = SIZE, wanted = SETS): void {
  const { wgsl, sizes } = joinSurfaces(SETS, wanted);
  engine.setMaterialTextures(createSurfaceTextures(engine.context.device, wgsl, sizes, size));
}
