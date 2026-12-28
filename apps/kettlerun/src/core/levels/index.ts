import type { Level } from "../level";
import { cellar } from "./cellar";
import { clock } from "./clock";
import { frost } from "./frost";
import { garden } from "./garden";
import { glass } from "./glass";
import { harbour } from "./harbour";
import { roof } from "./roof";
import { train } from "./train";

/** In the order in which they are played: home for tea, and then out again, because there is no tea. */
export const LEVELS: readonly Level[] = [garden, cellar, roof, glass, clock, harbour, frost, train];
