import type { SurfaceSet } from "../surfaces";
import wgsl from "./surfaces.wgsl?raw";

/** Of the stands and the city; `kit.ts` says what each is for. */
export const STADIUM = {
  layers: {
    concrete: 4,
    paving: 4,
    brick: 2.88,
    sheet: 2,
    steel: 2,
    /** Four seats across; the backs in the upper half of the picture, the pans in the lower. */
    seat: 2,
    front: 14,
    curtain: 16.4,
    water: 24,
  },
  wgsl,
} as const satisfies SurfaceSet;
