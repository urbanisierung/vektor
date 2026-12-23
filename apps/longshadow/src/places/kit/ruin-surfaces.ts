import type { SurfaceSet } from "../../surfaces";
import wgsl from "./ruin.wgsl?raw";

/** What the eastern places are built from. Tints are linear albedo: use them with a white material. */
export const RUIN: SurfaceSet = {
  layers: {
    r_crag: 6,
    r_ashlar: 4,
    r_paving: 3,
    r_red: 4,
    r_bronze: 1.5,
    r_oldwood: 1,
    r_frost: 1.2,
    r_ice: 2.5,
    r_hay: 0.8,
    r_rubble: 2,
  },
  wgsl,
};
