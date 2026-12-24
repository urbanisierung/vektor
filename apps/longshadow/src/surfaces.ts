/**
 * The one array of surface textures. The engine has room for one, so every part of the picture lists its
 * layers here and asks for them by name: `layer: SURFACES["meadow"]!`.
 */
import { isLean, type Engine, type Tier } from "@vektor/engine";
import { createSurfaceTextures, paintSurfaces } from "@vektor/shell";
import { GROUND } from "./land/ground";
import { PLANTS } from "./land/plants/surfaces";
import { CLOTHES } from "./people/surfaces";
import { HOUSE } from "./places/kit/surfaces";
import { MACHINES } from "./wardens/surfaces";
import { RUIN } from "./places/kit/ruin-surfaces";

/** Layers that belong together, and the WGSL that paints them. */
export interface SurfaceSet {
  /** Names of functions `paint_<name>(uv: vec2f, px: f32) -> Surf`, and the metres that one repeat covers. */
  layers: Readonly<Record<string, number>>;
  /** See surface.wgsl in the shell. Prefix helpers, because sets may share a module. */
  wgsl: string;
  /** A storage buffer at binding 7 for the layers that read it; only `paintSurfaces` can bind it. */
  data?: { layers: readonly string[]; make: () => Float32Array<ArrayBuffer> };
}

const SETS: readonly SurfaceSet[] = [GROUND, CLOTHES, HOUSE, RUIN, MACHINES, PLANTS];
/** Layers to one compute module: more compile together, but one after another. */
const PER_JOB = 2;
/** Pixels per side. A layer takes 0.7 MB at 256, 2.8 MB at 512 and 11 MB at 1024. */
const SIZE = 512;
export const surfaceSize = (tier: Tier): number => (isLean(tier) ? SIZE / 2 : SIZE);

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

/** The same layers in small pieces for `paintSurfaces`: each job counts its layers from 0. */
export function surfaceJobs(
  sets: readonly SurfaceSet[],
  wanted = sets,
  per = PER_JOB,
): { wgsl: string; sizes: number[]; data?: Float32Array<ArrayBuffer> }[] {
  return sets.flatMap((set) => {
    const layers = Object.entries(set.layers);
    return Array.from({ length: Math.ceil(layers.length / per) }, (_, i) => {
      const piece = {
        layers: Object.fromEntries(layers.slice(i * per, (i + 1) * per)),
        wgsl: set.wgsl,
      };
      if (!wanted.includes(set)) return joinSurfaces([piece], []);
      const job = joinSurfaces([piece]);
      const reads = set.data?.layers.some((name) => name in piece.layers);
      return reads ? { ...job, data: set.data!.make() } : job;
    });
  });
}

/** What the game paints at its start. */
export async function loadSurfaces(
  engine: Engine,
  size = surfaceSize(engine.context.quality.tier),
  wanted = SETS,
): Promise<void> {
  const { device } = engine.context;
  engine.setMaterialTextures(await paintSurfaces(device, surfaceJobs(SETS, wanted), size));
}

/** At once, for the labs: what is not wanted stays white. They show no plants. */
export function createSurfaces(
  engine: Engine,
  size = SIZE,
  wanted = SETS.filter((set) => set !== PLANTS),
): void {
  const { wgsl, sizes } = joinSurfaces(SETS, wanted);
  engine.setMaterialTextures(createSurfaceTextures(engine.context.device, wgsl, sizes, size));
}
