/** The chalk country of Normandy: brick with flint, steep roofs of slate; in Le Havre the pale concrete in which it was built again. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [0xd9cdb6, 0xe4dac6, 0xcbbfa9, 0xd2c4aa, 0xe9e2d2].map(rgb);
const SLATE = [0x4a4f58, 0x565b63, 0x3f444c, 0x62656a, 0x7a4a3a, 0x50545c].map(rgb);
/** Concrete by Auguste Perret, washed with sand. */
const STONE = [0xcfc0a4, 0xc4b498, 0xd8cab0, 0xbcae96].map(rgb);
const ROWS: readonly Quarter[] = [
  [-8900, 11_300, 1300], // Le Havre
  [-7000, 10_900, 1300],
  [150, 19_250, 420], // Honfleur
  [10_500, -17_900, 800], // Fécamp
  [-1650, -12_450, 420], // Étretat
  [17_600, 2500, 500], // Bolbec
];
/** Honfleur's houses of oak around the old basin. */
const OLD: readonly Quarter[] = [
  [150, 19_250, 420],
  [-1650, -12_450, 260],
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: SLATE,
  stone: STONE,
  rows: ROWS,
  old: OLD,
  steep: 1.35,
  ashlar: 0.5,
  brick: {
    share: 0.5,
    colours: [0x8a5646, 0x9a6a56, 0xa88a74, 0x7c4c40, 0xb39a84].map(rgb),
  },
});
