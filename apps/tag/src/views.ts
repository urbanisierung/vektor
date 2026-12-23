import type { Pose } from "@vektor/shell";

/** Cameras for stills. Any other name keeps the runner's own view. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  plaza: { eye: [-14, 1.7, 10.5], at: [4, 4.2, -14] },
  above: { eye: [-17, 11.5, 19], at: [5, 1, -6] },
  alcove: { eye: [-19, 1.6, -19.4], at: [-2, 1.3, -18.4] },
  /** Down the covered walkway, sun coming in between the fins. */
  shafts: { eye: [-14, 1.7, -21], at: [6, 1.6, -19] },
  glass: { eye: [-6, 4.7, -4.6], at: [-14, 2.6, -9.6] },
  wall: { eye: [-8.6, 4.4, 9.2], at: [-10.4, 4.1, 7.1] },
  /** With `&wall`: the local runner on the free-standing wall. */
  runner: { eye: [-10.6, 4.6, 10.2], at: [-7.6, 4.9, 7.5] },
};
