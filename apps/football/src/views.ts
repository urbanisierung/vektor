import type { Pose } from "@vektor/shell";

/** Cameras for stills. Any other name keeps the game's own view. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  /** From behind a goal, low. */
  goal: { eye: [60, 3, 9], at: [30, 0.5, -4] },
  /** Where the photographers sit. */
  corner: { eye: [54, 1.6, 35.5], at: [38, 1, 5] },
  /** Beside the centre circle, at the height of the eyes. */
  middle: { eye: [-4, 1.7, 12], at: [2, 1, 0] },
  /** The whole ground. */
  above: { eye: [-85, 60, 85], at: [0, 0, 0] },
  /** Up in the main stand. */
  seat: { eye: [-20, 16, -66], at: [10, 0, 0] },
};
