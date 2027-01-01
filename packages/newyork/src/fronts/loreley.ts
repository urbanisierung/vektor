/** The Middle Rhine: white and cream plaster, oak and plaster in the small towns on the bank, and slate from the hills on every roof. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [
  0xf4f0e6, 0xefe8d8, 0xf0e2c4, 0xe8d8b8, 0xf6f4ee, 0xe4c8a8, 0xecd8c8, 0xdcd6c8,
].map(rgb);
const SLATE = [0x4a4f58, 0x3f444d, 0x565a62, 0x494b52, 0x5f5f63, 0x6b4a3e].map(rgb);
/** Schist and the yellow sandstone of the churches. */
const STONE = [0x8f8574, 0xa8987c, 0x7d776c].map(rgb);
const ROWS: readonly Quarter[] = [
  [10_950, 18_250, 420], // Bingen
  [12_850, 16_850, 300], // Rüdesheim
  [1980, 7950, 260], // Bacharach
  [1700, 4760, 220], // Kaub
  [-1050, 2500, 300], // Oberwesel
  [-1500, -2600, 200], // Sankt Goarshausen
  [-1900, -2300, 220], // Sankt Goar
  [-10_650, -11_330, 380], // Boppard
  [-6650, -15_450, 220], // Braubach
];
/** Oak and plaster. */
const OLD: readonly Quarter[] = [
  [1980, 7950, 380],
  [1700, 4760, 300],
  [-1050, 2500, 420],
  [-1900, -2300, 300],
  [-10_650, -11_330, 420],
  [-6650, -15_450, 360],
  [-8750, -16_150, 320],
  [4450, 9600, 300],
  [8900, 15_700, 260],
  [12_850, 16_850, 320],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: SLATE,
  stone: STONE,
  rows: ROWS,
  old: OLD,
  steep: 1.25,
  clay: false,
});
