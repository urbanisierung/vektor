/** Where the colours meet, in the side view. All three schemes share it. */
import { curve, type Cut } from "../shape";

const low = curve([
  [-2.1, -0.33],
  [-1.2, -0.4],
  [-0.35, -0.43],
  [0.5, -0.36],
  [1.1, -0.1],
  [1.6, 0.26],
  [2.2, 0.49],
  [3.5, 0.56],
  [5.8, 0.66],
]);
const high = curve([
  [-2.1, -0.21],
  [-1.2, -0.23],
  [-0.35, -0.22],
  [0.5, -0.12],
  [1.1, 0.14],
  [1.6, 0.42],
  [2.2, 0.57],
  [3.5, 0.62],
  [5.8, 0.7],
]);
/** Positive inside the band. */
export const BAND: Cut = ([, y, z]) => Math.min(y - low(z)[0]!, high(z)[0]! - y);
export const NOT_BAND: Cut = (p) => -BAND(p);
/** Pinstripes outside the band: the zero lines. */
export const stripeBelow: Cut = ([, y, z]) => y - (low(z)[0]! - 0.035);
export const stripeAbove: Cut = ([, y, z]) => y - (high(z)[0]! + 0.035);
