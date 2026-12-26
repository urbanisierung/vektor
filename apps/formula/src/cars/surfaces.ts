import type { SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./surfaces.wgsl?raw";

/** Names, and metres that one repeat covers. `tread` lies on the tyre by its own coordinates: a quarter turn by its width. */
export const CAR_SURFACES: SurfaceSet = {
  layers: { "car-carbon": 0.128, "car-tread": 0.5, "car-cloth": 0.06 },
  wgsl,
};
