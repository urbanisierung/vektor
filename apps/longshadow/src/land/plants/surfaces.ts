import type { SurfaceSet } from "../../surfaces";
import wgsl from "./plants.wgsl?raw";

/** Leaves (cells: leaves.ts), bark, and room for the pictures of far trees, two in each layer. */
export const PLANTS: SurfaceSet = {
  layers: {
    twigs: 1,
    brush: 1,
    beechbark: 1,
    pinebark: 1,
    far0: 1,
    far1: 1,
    far2: 1,
    far3: 1,
    far4: 1,
  },
  wgsl,
};
