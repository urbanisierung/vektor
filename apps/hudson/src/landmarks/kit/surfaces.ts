import type { SurfaceSet } from "../../surfaces";
import wgsl from "./surfaces.wgsl?raw";

/** Metres that one repeat covers; fronts are painted square and stretched to their bays, see stuffs.ts. */
export const LANDMARKS: SurfaceSet = {
  layers: {
    /** Rough blocks in courses: bridge towers, forts, museums' plinths. */
    "lm-granite": 4,
    /** Smooth slabs with fine joints, rain marks. */
    "lm-limestone": 4,
    /** Four bays by four storeys: stone piers from top to bottom, windows and metal panels between them. */
    "lm-deco": 13,
    /** Eight panes by four storeys of glass wall. */
    "lm-curtain": 12,
    /** Four bays by four storeys of windows in a brick wall. */
    "lm-brick": 11,
    /** Painted steel plates with rivets, some rust. */
    "lm-steel": 2,
    /** Copper gone green. */
    "lm-copper": 5,
    /** Roadway: u across, four lanes; v along. */
    "lm-road": 14.4,
  },
  wgsl,
};
