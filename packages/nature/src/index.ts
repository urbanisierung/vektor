/** Ground, trees and what grows under them, painted and grown by code. Longshadow and Keeplight stand on it. */
import { cardData } from "./cards";
import ground from "./ground.wgsl?raw";
import plants from "./plants.wgsl?raw";

export * from "./growUnder";
export * from "./trees";

interface Surfaces {
  layers: Readonly<Record<string, number>>;
  wgsl: string;
  data?: { layers: readonly string[]; make: () => Float32Array<ArrayBuffer> };
}

/** `paint_<name>` for each layer, and the metres one repeat covers. */
export const GROUND: Surfaces = {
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
  wgsl: ground,
};

/** Leaves (cells: leaves.ts, what is on them: cards.ts) and bark. `data` is for binding 7. */
export const PLANTS: Required<Surfaces> = {
  layers: {
    twigs: 1,
    brush: 1,
    beechbark: 1,
    pinebark: 1,
  },
  wgsl: plants,
  data: { layers: ["twigs", "brush"], make: () => cardData() },
};
