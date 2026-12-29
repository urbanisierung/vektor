/** Barcelona: the blocks of the Eixample under terraces of red tiles, the old town, the suburbs in the hills. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [
  0xe4cfa6, 0xd9b98a, 0xeadfca, 0xd3a883, 0xc99a78, 0xe8d8b8, 0xdcc7a0, 0xc7b090, 0xefe8da,
  0xd0b8a0, 0xbf9a7c,
].map(rgb);
const TILES = [0xb56f4d, 0xa86548, 0xc08362, 0x9c6049, 0xb27a5c].map(rgb);
const STONE = [0xe0cfa8, 0xd2bd92, 0xc7b48c, 0xe6d9bd].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [12_200, 6300, 1900],
  [10_700, 6800, 1500],
  [13_800, 5300, 1500],
  [13_040, 7950, 1100],
  [14_250, 8700, 450],
  [11_500, 5200, 1200],
  [10_000, 8700, 1300],
  [9000, 9800, 1200],
  [15_500, 5600, 1300],
  [14_600, 3500, 1300],
  [16_800, 2300, 1200],
  [18_600, 900, 1200],
  [-834, -11_993, 1300],
  [7342, -10_328, 1300],
  [6733, 10_583, 1300],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.6,
  terraces: { share: 0.82, colours: [0xa8694e, 0xb47a5c, 0xc49a7c, 0x9c6450, 0xb9a48c].map(rgb) },
});
