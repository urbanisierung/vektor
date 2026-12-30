/** Cameras for stills: `pnpm --filter @vektor/plumb shot out.png "shot=game&after=5"`. */
import type { Pose } from "@vektor/shell";

/** `game` is the game's own camera. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  wide: { eye: [6, 8, 62], at: [3, 3, 0] },
};
