import { PLANTS } from "@vektor/plants";
import type { SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./surfaces.wgsl?raw";

/** What lies on the land: names, and metres that one repeat covers. */
export const LAND: SurfaceSet = {
  layers: { meadow: 2.5, litter: 2, crop: 2, soil: 2.5 },
  wgsl,
};

const { beechbark: _, ...layers } = PLANTS.layers;
/** Leaves and one bark: that of the beech is not worth a layer here. */
export const TREES: SurfaceSet = { ...PLANTS, layers };
