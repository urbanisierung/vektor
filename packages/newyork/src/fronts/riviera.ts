/** The Riviera: ochre, rose and cream under round clay tiles, green shutters, white towers by the sea. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [
  0xf4e8d0, 0xefd9b0, 0xf0c890, 0xe8b888, 0xf6efe0, 0xe9c4a4, 0xf3dcc0, 0xe4a880, 0xfaf4ea,
].map(rgb);
const TILES = [0xb8704e, 0xa86448, 0xc47e58, 0x9c6450, 0xb88468].map(rgb);
const STONE = [0xe0d4bc, 0xd0c2a6, 0xc0b498].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [-1900, -1950, 420],
  [-2800, -2350, 1300],
  [-700, -2300, 500],
  [10_050, -6650, 650],
  [9850, -5680, 260],
  [900, -2560, 240],
  [4990, -5415, 120],
  [8200, -7150, 160],
  [16_600, -10_800, 420],
  [-13_750, 10_950, 420],
  [-14_982, -4740, 260],
  [-14_331, -1888, 220],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.42,
  clay: true,
  bright: {
    quarters: [
      [-1900, -1950, 400],
      [-700, -1950, 260],
      [900, -2560, 260],
      [16_600, -10_800, 380],
      [9850, -5680, 260],
    ],
    colours: [0xe8a04c, 0xe07a4a, 0xd8604a, 0xf0c070, 0xecb48c, 0xf4d8a0, 0xe89078, 0xc85c48].map(
      rgb,
    ),
  },
});
