/** Both alpine places: white plaster and dark larch under wide, low roofs. */
import { rgb, tiled } from "./tiled";

const PLASTER = [0xf4f1e8, 0xf6f4ee, 0xefe8d6, 0xf1e7cf, 0xe9dcc0, 0xf5f2ea, 0xe6d6b8].map(rgb);
/** Brown and grey tiles, shingles gone silver, some red. */
const TILES = [
  0x6e5348, 0x5b4a42, 0x7a4f3e, 0x66605a, 0x54504c, 0x86796a, 0x8d523c, 0x4b4644, 0x73655a,
].map(rgb);
const STONE = [0xf2ecdc, 0xe8ddc2, 0xd8cdb8].map(rgb);
const LARCH = [0x6b4a32, 0x5a3d2a, 0x7b5a3d, 0x8a6a4a, 0x4c3526, 0x7d7060].map(rgb);

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  // One list for both maps: Füssen and Reutte in the Allgäu Alps; Cortina is no closed town.
  rows: [
    [-9700, -9700, 420],
    [-8300, -700, 320],
  ],
  old: [],
  steep: 0.72,
  boards: { share: 0.42, colours: LARCH },
});
