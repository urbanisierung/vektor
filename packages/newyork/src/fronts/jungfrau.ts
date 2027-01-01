/** The Bernese Oberland: brown timber over white plaster, wide roofs of brown and red tiles. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [0xf4f0e6, 0xece4d2, 0xf7f4ee, 0xe6dac2, 0xefe2c8, 0xddd0b8].map(rgb);
const TILES = [0x8a4a36, 0x7a4434, 0x9a5a40, 0x6a4a3c, 0x5e5046, 0x74503e].map(rgb);
const STONE = [0xc8c0b0, 0xb4aca0].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [-3600, -9900, 420],
  [-2400, -9500, 300],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.6,
  boards: { share: 0.68, colours: [0x7a5030, 0x6a4028, 0x8a5c38, 0x945f36, 0x5a3822].map(rgb) },
});
