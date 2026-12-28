/** Cameras for stills: `pnpm --filter @vektor/kettlerun shot out.png "level=garden&shot=game&put=30,1"`. */
import type { Pose } from "@vektor/shell";

/** `game` is the game's own camera. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  wide: { eye: [20, 14, 42], at: [30, 3, 0] },
};
