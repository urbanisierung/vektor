/** Venice, its islands and the mainland: ochre and faded red under low roofs of round tiles. */
import { type Quarter, rgb, tiled } from "./tiled";

/** Plaster that the salt eats: rose, brick red, ochre, sand, some grey and white. */
const PLASTER = [
  0xc98f73, 0xb87a62, 0xd2a27c, 0xdcb98a, 0xc7a37e, 0xa96a55, 0xe0c9a4, 0xd9a98a, 0xbf8a6a,
  0xe6d6bb, 0xc0b09a, 0xb98268,
].map(rgb);
const TILES = [0xb0694a, 0xa55f44, 0xbb7a58, 0x9c5a42, 0xc08a68, 0x94604a, 0xad7355].map(rgb);
/** Stone from Istria. */
const STONE = [0xe6e0d2, 0xd8d0bf, 0xc9beaa].map(rgb);
/** Burano: every fisherman could find his own house in the fog. */
const PAINTS = [
  0xd8412f, 0x2f7fc0, 0xf0c330, 0x3f9a58, 0xe87fa2, 0xf08a2c, 0x7c4fa3, 0x46b0b4, 0xf3eddc,
  0xc2304a, 0x92bf3d,
].map(rgb);

/** The old city, the Giudecca, Murano, Burano, the Lido, Pellestrina. */
const ROWS: readonly Quarter[] = [
  [-1100, 1450, 1150],
  [0, 1500, 1200],
  [1100, 1700, 750],
  [-900, 2750, 900],
  [900, -800, 700],
  [6000, -3800, 500],
  [2300, 4000, 500],
  [-2200, 15_000, 700],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.75,
  clay: true,
  bright: { quarters: [[6000, -3800, 520]], colours: PAINTS },
});
