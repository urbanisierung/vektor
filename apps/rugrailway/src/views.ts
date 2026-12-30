/** Named cameras for stills. */
import type { Pose } from "@vektor/shell";

export const VIEWS: Readonly<Record<string, Pose>> = {
  // The view one begins with, and the one of the whole room.
  room: { eye: [1, 15.5, 20.5], at: [0, 1.5, -1.5] },
  low: { eye: [6, 2.6, 13.5], at: [-1, 1, 0] },
  rug: { eye: [-2.2, 1.6, 4.6], at: [0, 0.6, -1.5] },
  desk: { eye: [7, 10.5, 2], at: [16.6, 5.8, -7.4] },
  bed: { eye: [-5, 3.4, 3.2], at: [-15.6, 0.6, -5.2] },
  shelf: { eye: [-3, 10.5, -5], at: [-8, 7.6, -14.6] },
  window: { eye: [3, 12, 0], at: [9, 12, -16] },
  lamp: { eye: [-6, 6, 14], at: [-13.2, 3.6, 7.6] },
  box: { eye: [9, 6, 17], at: [16.6, 2.6, 10] },
  back: { eye: [2, 9, -11], at: [-3, 5, 20] },
  above: { eye: [0, 24, 3], at: [0, 0, 0] },
  castle: { eye: [6.6, 4, -1.4], at: [3.2, 1.2, -9.8] },
  blocks: { eye: [-1, 4.4, -2.6], at: [-3.6, 0.3, -10] },
  bear: { eye: [-2.4, 1.3, 5], at: [-3.4, 0.7, 2.6] },
  frog: { eye: [5.8, 2, 5], at: [5.6, 1.4, 2.4] },
  bird: { eye: [2.6, 1.2, -3.4], at: [1.4, 0.6, -5.6] },
  sock: { eye: [-4.6, 1.1, -2.6], at: [-6.4, 0.65, -4.6] },
  owl: { eye: [-1.2, 1.2, -11], at: [-1.6, 0.6, -13.6] },
  snail: { eye: [7.6, 0.8, 7.2], at: [8.8, 0.4, 5.6] },
};
