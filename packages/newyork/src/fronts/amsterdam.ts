/** Amsterdam and Holland around it: dark brick with white window frames, tall and narrow along the canals, red tiles in the villages, green boards on the Zaan. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [0xefeae0, 0xe0d8c8, 0xd6d0c4, 0xf2f0ea, 0xcfc4b0].map(rgb);
const TILES = [0x8c4a34, 0x7a4032, 0x9a5a3e, 0x4c4a4c, 0x59504b, 0xa0603f].map(rgb);
const STONE = [0xb49a7c, 0x8a5a48, 0xc8b898].map(rgb);
const ROWS: readonly Quarter[] = [
  [6500, 1900, 1900], // inside the ring of canals
  [5200, 3500, 1700], // the old south and west
  [8000, 3000, 1300], // east
  [6400, 5000, 1100], // De Pijp
  [-10_950, 1100, 900], // Haarlem
  [15_800, 9300, 400], // Weesp
  [18_200, 6400, 380], // Muiden
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 1.3,
  brick: {
    share: 0.8,
    colours: [0x6a3c30, 0x7c4636, 0x5a382e, 0x8a5440, 0x4e3a34, 0x94644c, 0x70504a].map(rgb),
  },
  bright: {
    quarters: [[1050, -9350, 620]],
    colours: [0x2f5a48, 0x24483a, 0x3a6a54, 0x2f4f3f].map(rgb),
  },
});
