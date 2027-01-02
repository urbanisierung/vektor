/** Paris and its suburbs as one flies over them: pale stone under roofs of zinc, and around it plaster under flat brown tiles. Green Wave's Paris (`paris.ts`) is drawn for the street. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [0xe6ddc8, 0xded3bc, 0xefe8d8, 0xd6ccb8, 0xe9dfc9, 0xcfc6b4].map(rgb);
/** Zinc, weathered and new, and slate. */
const ZINC = [0x78838d, 0x6c7781, 0x858f97, 0x727c85, 0x596269, 0x7e7a78].map(rgb);
const STONE = [0xe2d5b9, 0xd9ccb0, 0xe7ddc6, 0xcfc3a9, 0xdccfb3, 0xd4cab8].map(rgb);
/** The city within its ring road, and the towns that grew on to it. */
const ROWS: readonly Quarter[] = [
  [900, 100, 4300],
  [-2600, 400, 2900],
  [3600, 1700, 2700],
  [3400, -1900, 2600],
  [200, -3600, 2300],
  [600, 3200, 2600],
  [-5800, 3000, 1300],
  [-3300, -3800, 1300],
  [-13_500, 6200, 1300],
  [2500, -8200, 800],
  [8300, 1500, 900],
  [-16_600, -4100, 700],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: ZINC,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.9,
  clay: true,
  mansard: true,
  ashlar: 0.72,
  // La Défense.
  glass: {
    quarters: [[-5700, -3300, 1700]],
    colours: [0x6f8894, 0x54707c, 0x7f9a9a, 0x4a5a68, 0x3e5262].map(rgb),
  },
  brick: { share: 0.1, colours: [0x9a6450, 0xa87860, 0x8a5a4a].map(rgb) },
});
