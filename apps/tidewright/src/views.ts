import type { Pose } from "@vektor/shell";
/** `shot=play` keeps the game's own camera; the others are given their places by still.ts. */
export const VIEWS: Record<string, Pose> = {
  above: { eye: [30, 45, 60], at: [0, 0, 0] },
  high: { eye: [4, 95, 70], at: [0, 0, 4] },
};
