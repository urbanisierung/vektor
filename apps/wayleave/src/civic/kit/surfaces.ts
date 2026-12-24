import type { SurfaceSet } from "@vektor/shell/surfaces";
import { drawSigns } from "./signs";
import wgsl from "./surfaces.wgsl?raw";

/** Metres that one repeat covers; fronts are painted square and stretched to their bays, see stuffs.ts. */
export const CIVIC: SurfaceSet = {
  layers: {
    "cv-brick-front": 13,
    "cv-plaster-front": 13,
    "cv-slab-front": 13,
    "cv-glass-front": 12,
    "cv-brick": 2,
    "cv-stone": 4,
    "cv-concrete": 5,
    /** Plaster and painted steel. */
    "cv-plain": 5,
    "cv-sheet": 2,
    "cv-tiles": 2.4,
    /** Gravel, earth, coal, and grass on roofs. */
    "cv-gravel": 3,
    "cv-wood": 2.4,
    /** Words and pictures, see signs.ts. */
    "cv-signs": 8,
  },
  drawn: { "cv-signs": drawSigns },
  wgsl,
};
