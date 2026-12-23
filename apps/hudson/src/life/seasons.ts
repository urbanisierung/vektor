/** The colour of the leaves by the day of the year: June's green, New England's autumn, bare, and new. */
import type { Rgb } from "@vektor/engine";

const SEASONS: readonly (readonly [until: number, leaves: readonly Rgb[]])[] = [
  // Bare: what is left is the grey brown of twigs.
  [95, [[0.3, 0.26, 0.22]]],
  [
    140,
    [
      [0.42, 0.52, 0.16],
      [0.36, 0.48, 0.14],
      [0.55, 0.45, 0.4],
    ],
  ],
  [
    265,
    [
      [0.2, 0.33, 0.1],
      [0.27, 0.39, 0.12],
      [0.16, 0.28, 0.11],
      [0.31, 0.4, 0.14],
    ],
  ],
  [
    288,
    [
      [0.27, 0.36, 0.11],
      [0.55, 0.45, 0.09],
      [0.62, 0.3, 0.07],
      [0.22, 0.33, 0.11],
    ],
  ],
  [
    325,
    [
      [0.7, 0.45, 0.06],
      [0.68, 0.22, 0.05],
      [0.48, 0.08, 0.05],
      [0.45, 0.3, 0.1],
      [0.3, 0.34, 0.1],
    ],
  ],
  [366, [[0.3, 0.26, 0.22]]],
];

export function leavesOn(day: number): readonly Rgb[] {
  return SEASONS.find(([until]) => day < until)?.[1] ?? SEASONS[0]![1];
}
