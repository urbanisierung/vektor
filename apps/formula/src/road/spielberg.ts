import type { Painted } from "./lay";

/** Stripes on the asphalt outside of the bends, where cars run wide. */
export const PAINTED: readonly Painted[] = [
  { from: 455, to: 575, side: "left", out: [2.4, 9.5] },
  { from: 1385, to: 1475, side: "left", out: [2.4, 12] },
];

/** Raised blocks behind the kerb inside of tight bends, so that nobody cuts them. Only seen: the sim has none. */
export const HUMPS = [
  { from: 1378, to: 1412, side: "right" },
  { from: 2198, to: 2232, side: "right" },
  { from: 3822, to: 3846, side: "right" },
] as const;
