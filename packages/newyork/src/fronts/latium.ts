/** Rome and the plain to the sea: ochre, sienna and faded rose under clay, blocks of flats further out. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [
  0xd79a45, 0xb96c42, 0xc7785a, 0xd6937c, 0xead6a6, 0xe8c56c, 0xcf8c4e, 0xd8d0be, 0xc98f50,
  0xddb377, 0xe6cfa8,
].map(rgb);
const TILES = [0xb05a34, 0xbd6a3c, 0x9c4c30, 0xa86240, 0xc07848].map(rgb);
const STONE = [0xe0d3b6, 0xd6c8a8, 0xe6dcc4].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [8300, -6500, 1500],
  [7300, -5300, 700],
  [9500, -7000, 1300],
  [6600, -7600, 900],
  [10_800, -5300, 1200],
  [11_600, -7300, 1200],
  [5600, -7800, 900],
  [8300, -2600, 900],
  [-8376, 11_993, 700],
  [-12_689, 7551, 350],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.55,
  terraces: { share: 0.4, colours: [0x9a6a50, 0xa87a5e, 0x8c7462, 0xb49a80].map(rgb) },
});
