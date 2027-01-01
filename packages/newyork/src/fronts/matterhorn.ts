/** The upper Valais and the valleys south of it: larch burnt almost black by the sun, roofs of grey slabs. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [0xf2ede2, 0xe8dfcc, 0xf6f3ec, 0xe0d4be].map(rgb);
const TILES = [0x77736c, 0x8a857c, 0x66625c, 0x9a948a, 0x5e5852].map(rgb);
const STONE = [0xb8b0a4, 0xa49c90, 0xc6beb0].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [[-10_000, 7000, 200]];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.55,
  boards: { share: 0.72, colours: [0x4a3020, 0x3c281c, 0x5c3c26, 0x6e4a2e, 0x7e5836].map(rgb) },
});
