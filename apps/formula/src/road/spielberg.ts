import type { Painted } from "./lay";

/** Stripes on the asphalt outside of the bends, where cars run wide. */
export const PAINTED: readonly Painted[] = [
  { from: 455, to: 575, side: "left", out: [2.4, 9.5] },
  { from: 1385, to: 1475, side: "left", out: [2.4, 12] },
];
