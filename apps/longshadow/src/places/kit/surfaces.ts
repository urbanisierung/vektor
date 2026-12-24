import type { SurfaceSet } from "../../surfaces";
import wgsl from "./house.wgsl?raw";

/** What buildings and their furnishings are made of. */
export const HOUSE: SurfaceSet = {
  layers: {
    rubble: 2.4,
    plaster: 3,
    timber: 1.2,
    planks: 1.6,
    thatch: 1.8,
    slate: 2,
    floor: 2.5,
    iron: 0.5,
    wicker: 0.4,
    beech: 2,
    moss: 1,
  },
  wgsl,
};
