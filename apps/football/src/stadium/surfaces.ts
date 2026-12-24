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
    /** Eight seats across and two rows of them; of each row the backs in the upper half, the pans in the lower. */
    seat: 4,
    front: 14,
    curtain: 16.4,
    water: 24,
  },
  wgsl,
} as const satisfies SurfaceSet;
