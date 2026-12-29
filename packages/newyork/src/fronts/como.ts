/** The lakes below the Alps: villas in ochre, rose and cream, roofs of clay and of grey slabs. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [
  0xe9c98a, 0xe2b47c, 0xf0dfb8, 0xd99a78, 0xeed3a8, 0xe7bfa0, 0xf3ead6, 0xd6a86c, 0xecd8c4,
  0xcf8f72,
].map(rgb);
const TILES = [0xa9623f, 0xb77450, 0x98563c, 0xc0825e, 0x8c5d48, 0x6f6a64].map(rgb);
const STONE = [0xd8cbb0, 0xc8bca4, 0xe2d8c4].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [1702, -777, 350],
  [3365, -3387, 300],
  [-250, -4442, 350],
  [-12_083, 18_690, 900],
  [11_836, 13_770, 900],
  [4719, -6885, 300],
  [6189, 6774, 300],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.7,
  clay: true,
});
