/** By `Place.sim`; none for New York. */
import { ALLGAEU, DOLOMITES } from "./alps";
import { KARLSRUHE } from "./karlsruhe";
import type { Life } from "./life";
import { VENICE } from "./venice";

const LIVES: readonly (Life | undefined)[] = [undefined, KARLSRUHE, ALLGAEU, DOLOMITES, VENICE];
export const lifeOf = (sim: number): Life | undefined => LIVES[sim];
