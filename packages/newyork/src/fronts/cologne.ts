/** Cologne: plaster in pale colours and brick, built up quickly after the war, and narrow painted houses by the river in the old town. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [
  0xefebe0, 0xe4ded0, 0xe8dcc0, 0xd8d2c4, 0xf2f0ea, 0xdcc8ac, 0xd4cfc8, 0xe6d6c4, 0xc8c4bc,
].map(rgb);
const TILES = [0x54504f, 0x6b4a3e, 0x7c4c3a, 0x4a4b50, 0x8a5640, 0x605a56].map(rgb);
const STONE = [0xb8a88c, 0xa0907a, 0xc8bca4].map(rgb);
const ROWS: readonly Quarter[] = [
  [-700, -1800, 1900], // the old town inside the ring
  [-2300, -2900, 1100], // Ehrenfeld and the Belgian quarter
  [-300, 350, 1000], // Südstadt
  [-300, -4300, 900], // Nippes and Agnes
  [1650, -1500, 900], // Deutz and Kalk
  [3300, -5200, 800], // Mülheim
  [10_300, 18_900, 1200], // Bonn
  [-3900, 10_300, 420], // Brühl
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 1,
  brick: { share: 0.24, colours: [0x8a5444, 0x9c6450, 0x7a4a40, 0xa87c60].map(rgb) },
  bright: {
    quarters: [[150, -1960, 260]],
    colours: [0xe8a860, 0xd88070, 0xf0d890, 0x90b0b8, 0xe8c8a0, 0xc06858, 0xf0e8d8].map(rgb),
  },
});
