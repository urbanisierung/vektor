import type { SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./surfaces.wgsl?raw";

/** What lies on the ground: names, and metres that one repeat covers. */
export const GROUND: SurfaceSet = {
  layers: { asphalt: 2, turf: 2, gravel: 1.5, concrete: 3 },
  wgsl,
};
