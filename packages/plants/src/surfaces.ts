import type { SurfaceSet } from "@vektor/shell/surfaces";
import { cardData } from "./cards";
import wgsl from "./plants.wgsl?raw";

/** Leaves (cells: leaves.ts, what is on them: cards.ts) and bark. */
export const PLANTS: SurfaceSet = {
  layers: {
    twigs: 1,
    brush: 1,
    beechbark: 1,
    pinebark: 1,
  },
  wgsl,
  data: { layers: ["twigs", "brush"], make: cardData },
};
