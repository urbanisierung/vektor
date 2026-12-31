import type { Pose } from "@vektor/shell";
/** `shot=play` keeps the game's own camera. */
export const VIEWS: Record<string, Pose> = {
  low: { eye: [7, 4.6, 11.5], at: [-0.5, 0.4, 0] },
  flame: { eye: [3.4, 2.7, 5.4], at: [0, 0.9, 0] },
};
