import type { SurfaceSet } from "../surfaces";
import wgsl from "./surfaces.wgsl?raw";

/**
 * `wardenmetal`: bronze that has stood outside for 23 years. `wardendull`: strips that run along v, see `STRIPS` in rig.ts:
 * grey ash wood, rusted iron, leather, rope, straw.
 */
export const MACHINES: SurfaceSet = { layers: { wardenmetal: 1, wardendull: 1 }, wgsl };
