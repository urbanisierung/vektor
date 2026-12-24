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
  /** From the air: roof, walls, the city around. */
  air: { eye: [-190, 105, 215], at: [0, 5, 0] },
  /** Between the rows, as close as a camera gets. */
  rows: { eye: [-22, 5.4, -47], at: [-8, 5, -60] },
  /** Under the roof of the stand opposite the cameras. */
  under: { eye: [10, 21, -70], at: [-60, 12, 10] },
  /** In front of the gates. */
  gate: { eye: [-70, 2, -118], at: [-20, 10, -80] },
  /** Low beside the boards. */
  boards: { eye: [-14, 0.8, -31], at: [12, 0.8, -43] },
  /** Everything from the place of the cameras, with a wide lens' distance. */
  round: { eye: [-58, 24, 46], at: [30, 3, -25] },
  /** The home bench. */
  bench: { eye: [-9, 1.7, -34], at: [-15.5, 0.8, -41] },
  /** Behind the net, close. */
  net: { eye: [57.5, 1.4, -5.5], at: [50, 1.1, 1.5] },
};
