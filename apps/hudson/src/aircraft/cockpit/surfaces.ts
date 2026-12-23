import type { SurfaceSet } from "../../surfaces";
import wgsl from "./surfaces.wgsl?raw";

/** Layers of the cockpits, with the metres that one repeat covers. At most 12 for all three. */
export const COCKPIT: SurfaceSet = {
  layers: { leather: 0.4 },
  wgsl,
  drawn: {},
};
