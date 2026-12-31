import type { Pose } from "@vektor/shell";
/** `shot=play` keeps the game's own camera. */
export const VIEWS: Record<string, Pose> = {
  low: { eye: [6, 5, 14], at: [0, 0.4, 1] },
};
