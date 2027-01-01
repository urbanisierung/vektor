/** By `Place.sim`; none for New York. */
import { ALLGAEU, DOLOMITES, JUNGFRAU, MATTERHORN, MONTBLANC } from "./alps";
import { KARLSRUHE } from "./karlsruhe";
import type { Life } from "./life";
import { BARCELONA, CINQUETERRE, COMO, COSTABRAVA, LATIUM, RIVIERA } from "./south";
import { VENICE } from "./venice";

const LIVES: readonly (Life | undefined)[] = [
  undefined,
  KARLSRUHE,
  ALLGAEU,
  DOLOMITES,
  VENICE,
  MONTBLANC,
  COSTABRAVA,
  BARCELONA,
  COMO,
  CINQUETERRE,
  LATIUM,
  JUNGFRAU,
  MATTERHORN,
  RIVIERA,
];
export const lifeOf = (sim: number): Life | undefined => LIVES[sim];
