/** The Ligurian coast: tall narrow houses in red, rose, yellow and ochre above the boats. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [
  0xe8b574, 0xdf9a68, 0xeecb8c, 0xd98468, 0xe9c3a0, 0xf0dcb4, 0xc9705a, 0xe3a878, 0xf2e6cc,
].map(rgb);
const TILES = [0x9f6a50, 0x8f5f4a, 0xb07a5c, 0x7f6a5e, 0xa8735a].map(rgb);
const STONE = [0xd8ccb4, 0xc4b8a0, 0xb4a890].map(rgb);
/** Quarters of closed rows: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [-11_594, -6219, 350],
  [-9291, -4986, 260],
  [-7236, -3298, 220],
  [-5645, -1855, 260],
  [-4989, -1033, 280],
  [2718, 4331, 350],
  [1999, -1444, 1200],
  [8875, 1555, 350],
  [-15_032, -8884, 350],
  [10_314, 3220, 200],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: TILES,
  stone: STONE,
  rows: ROWS,
  old: [],
  steep: 0.5,
  clay: true,
  bright: {
    quarters: [
      [-11_594, -6219, 380],
      [-9291, -4986, 280],
      [-7236, -3298, 230],
      [-5645, -1855, 280],
      [-4989, -1033, 300],
      [2718, 4331, 360],
      [8875, 1555, 350],
      [10_314, 3220, 220],
    ],
    colours: [
      0xe0644a, 0xe88a4c, 0xf0b850, 0xf2cf78, 0xd9574e, 0xe99a86, 0xf0c4a0, 0xc94f42, 0xf5e2b0,
      0xe4a04c, 0xeab0a0,
    ].map(rgb),
  },
});
