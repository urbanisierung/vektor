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
  // Early October: still green, with the first yellow and rust among it.
  [
    288,
    [
      [0.2, 0.32, 0.1],
      [0.27, 0.37, 0.11],
      [0.16, 0.27, 0.11],
      [0.3, 0.38, 0.13],
      [0.22, 0.34, 0.1],
      [0.5, 0.4, 0.1],
      [0.24, 0.31, 0.09],
      [0.48, 0.26, 0.08],
    ],
  ],
  [
    325,
    [
      [0.62, 0.43, 0.1],
      [0.58, 0.23, 0.08],
      [0.42, 0.11, 0.07],
      [0.42, 0.29, 0.12],
      [0.3, 0.33, 0.11],
      [0.52, 0.34, 0.09],
    ],
  ],
  [366, [[0.3, 0.26, 0.22]]],
];

export function leavesOn(day: number): readonly Rgb[] {
  return SEASONS.find(([until]) => day < until)?.[1] ?? SEASONS[0]![1];
}
