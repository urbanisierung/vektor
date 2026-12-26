/** Places on a car for others: where sparks fly, heat rises, air tears off. Axes of the car, metres from its centre of mass: x right, y up, z back. */
import type { V3 } from "@vektor/shell";
import { GROUND } from "./skin";

/** Blocks under the floor that touch the road first. Sparks fly from here when the car lies low. */
export const SCRAPE: readonly V3[] = [
  [-0.12, GROUND + 0.03, -0.75],
  [0.12, GROUND + 0.03, -0.75],
  [-0.14, GROUND + 0.03, 1.2],
  [0.14, GROUND + 0.03, 1.2],
];
export const EXHAUST: V3 = [0, 0.455 + GROUND, 2.22];
/** Upper rear corners of the rear wing, where vortices begin in damp air. */
export const TIPS: readonly V3[] = [
  [-0.5, 0.92 + GROUND, 2.4],
  [0.5, 0.92 + GROUND, 2.4],
];
/** The driver's eyes. */
export const EYE: V3 = [0, 0.735 + GROUND, -0.03];
/** The lamp at the back. */
export const LAMP: V3 = [0, 0.306 + GROUND, 2.425];
