import type { Pose } from "@vektor/shell";
/** `shot=play` keeps the game's own camera. */
export const VIEWS: Record<string, Pose> = {
  long: { eye: [-20, 7.5, 9], at: [8, 0.5, -1] },
  mouth: { eye: [12, 2.6, 5], at: [24, 1, 0] },
  over: { eye: [0, 34, 30], at: [0, 0, 0] },
  low: { eye: [-9, 1.5, 7], at: [4, 1.6, -3] },
};
