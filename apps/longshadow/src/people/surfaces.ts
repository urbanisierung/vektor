import type { SurfaceSet } from "../surfaces";
import wgsl from "./surfaces.wgsl?raw";

/** What people wear and are made of. */
export const CLOTHES: SurfaceSet = {
  layers: {
    waxed: 0.45,
    wool: 0.2,
    linen: 0.2,
    knit: 0.15,
    felt: 0.25,
    leather: 0.3,
    skin: 0.12,
    hair: 0.12,
    brass: 0.2,
    handle: 0.2,
    rime: 0.25,
    // Unrolled heads, see head.ts.
    face: 0.3,
    faceman: 0.3,
    faceold: 0.3,
    eye: 0.1,
  },
  wgsl,
};
