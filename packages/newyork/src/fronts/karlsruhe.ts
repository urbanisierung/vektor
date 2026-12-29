/** Karlsruhe and the country around it. */
import { type Quarter, rgb, tiled } from "./tiled";

/** Plaster: mostly white and cream, some ochre, a few in the colours of the sixties. */
const PLASTER = [
  0xefe9db, 0xe8dfc8, 0xf2efe6, 0xe6d3a8, 0xdfc79a, 0xe9dcc4, 0xd9b98c, 0xe4c7b0, 0xcfd4c4,
  0xf0e6cf, 0xd8cfc0, 0xc9d2d8,
].map(rgb);
/** Clay tiles in all their ages, a few of grey concrete. */
const TILES = [
  0x9c4f36, 0x8a4532, 0xa85a3c, 0x7a4132, 0x94523c, 0x6b3d31, 0x8f5a46, 0x59504b, 0x4a4748,
].map(rgb);
/** Red sandstone out of the northern Black Forest, of which churches, courts and old schools are built. */
const STONE = [0xa96a55, 0xb47a62, 0xc9a184].map(rgb);
/** Quarters of closed rows from before the first war: x, z, metres around. */
const ROWS: readonly Quarter[] = [
  [9050, -8450, 1300], // the middle
  [7300, -8500, 1150], // Weststadt
  [6100, -8300, 700], // Mühlburg
  [9900, -7700, 900], // Südstadt
  [10700, -8700, 1000], // Oststadt
  [14100, -7450, 450], // Durlach
  [-5650, 7900, 500], // Rastatt
  [-3000, 18500, 700], // Baden-Baden
];
/** Hearts of old towns and villages with houses of oak and plaster: x, z, metres around. */
const OLD: readonly Quarter[] = [
  [14150, -7500, 330], // Durlach
  [9300, -1150, 330], // Ettlingen
  [4050, 18480, 300], // Gernsbach
  [-1850, 11330, 260], // Kuppenheim
  [-5130, -60, 420], // Seltz and other villages by the Rhine
  [-2300, -9870, 420], // Hagenbach
  [15800, -8590, 260], // Grötzingen
];

export const dress = tiled({ plaster: PLASTER, tiles: TILES, stone: STONE, rows: ROWS, old: OLD });
