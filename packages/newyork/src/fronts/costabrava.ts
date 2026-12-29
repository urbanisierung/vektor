/** The coast of the Empordà: whitewash by the sea, ochre and stone inland, round tiles. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [
  0xf6f4ee, 0xf3efe5, 0xf7f5f0, 0xefe6d2, 0xe6d2ac, 0xdcbf93, 0xf4f0e8, 0xe9d9be,
].map(rgb);
const TILES = [0xb8734f, 0xc08460, 0xa9654a, 0xc99470, 0x9f6248, 0xb67c5c].map(rgb);
const STONE = [0xd9c6a0, 0xc9b58f, 0xe0d2b2].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [8906, -9850, 420],
  [577, -6885, 500],
  [-17_318, -7407, 900],
  [-3051, 8440, 350],
  [-3546, 17_435, 450],
  [-7834, -6441, 350],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.55,
  clay: true,
  terraces: { share: 0.3, colours: [0xb98a6c, 0xc8b49a, 0xa9785c].map(rgb) },
});
