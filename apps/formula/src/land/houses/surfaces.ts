import type { SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./surfaces.wgsl?raw";

/**
 * Walls and roofs of the villages, for mesh UVs. One repeat of `facade` is 2 bays by 2 storeys (6 by 5.6 m), of
 * `tiles` and `boards` 3 m.
 */
export const HOUSES: SurfaceSet = {
  layers: { facade: 1, tiles: 1, boards: 1 },
  wgsl,
};
