import { PLANTS } from "@vektor/plants";
import type { SurfaceSet } from "@vektor/shell/surfaces";
import ashlar from "./ashlar.wgsl?raw";
import sand from "./sand.wgsl?raw";
import wgsl from "./surfaces.wgsl?raw";

/** What lies on the land: names, and metres that one repeat covers. */
export const LAND: SurfaceSet = {
  layers: { meadow: 2.5, litter: 2, crop: 2, soil: 2.5 },
  wgsl,
};

/** The same with sand in place of the crop: no layer more. */
export const SANDY: SurfaceSet = {
  ...LAND,
  wgsl: wgsl.replace("fn paint_crop(", "fn paint_corn(") + sand,
};

/** The same with cut stone in its place. */
export const WALLED: SurfaceSet = {
  ...LAND,
  wgsl: wgsl.replace("fn paint_crop(", "fn paint_corn(") + ashlar,
};

const { beechbark: _, ...layers } = PLANTS.layers;
/** Leaves and one bark: that of the beech is not worth a layer here. */
export const TREES: SurfaceSet = { ...PLANTS, layers };
