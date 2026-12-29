/** Savoy and the valley of Aosta: pale plaster, larch and slate. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [0xf1ece0, 0xe9e0cc, 0xe4d6ba, 0xf4f1ea, 0xdccdb4, 0xd8c3a0, 0xe8d9c6].map(rgb);
const TILES = [0x5d5a57, 0x6b6762, 0x4d4a48, 0x78716a, 0x6e5a4c, 0x7f5340, 0x5a5048].map(rgb);
const STONE = [0xbfb6a6, 0xd2c8b4, 0xa9a196].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [-2370, -1521, 450],
  [-14_500, 2032, 300],
  [5344, 12_560, 350],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.8,
  boards: { share: 0.45, colours: [0x6b4a32, 0x5a3d2a, 0x7b5a3d, 0x8a6a4a, 0x4c3526].map(rgb) },
});
