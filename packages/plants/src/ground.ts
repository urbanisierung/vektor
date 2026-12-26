import type { SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./ground.wgsl?raw";

/** What open ground is painted with. */
export const GROUND: SurfaceSet = {
  layers: {
    turf: 2,
    leaves: 2,
    limestone: 4,
    beach: 2,
    redearth: 3,
    rimegrass: 2,
    trodden: 2.5,
    snow: 4,
    chalk: 4,
    gravel: 2,
  },
  wgsl,
};
