import type { Pose } from "@vektor/shell";
/** `shot=play` keeps the game's own camera. */
export const VIEWS: Record<string, Pose> = {
  all: { eye: [20, 620, 260], at: [30, 0, 10] },
  crook: { eye: [168, 60, 26], at: [168, 0, 8] },
  square: { eye: [40, 70, 62], at: [40, 0, 36] },
  fingers: { eye: [-60, 80, -170], at: [-60, 0, -210] },
  long: { eye: [40, 60, -310], at: [40, 0, -335] },
  mount: { eye: [165, 75, 170], at: [165, 8, 145] },
  moon: { eye: [-130, 75, 275], at: [-130, 0, 250] },
  cuff: { eye: [0, 80, 350], at: [0, 0, 318] },
  thumb: { eye: [358, 95, 0], at: [358, 0, -32] },
  low: { eye: [60, 22, 60], at: [30, 6, 10] },
};
