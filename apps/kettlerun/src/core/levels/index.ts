import type { Level } from "../level";
import { cellar } from "./cellar";
import { garden } from "./garden";
import { roof } from "./roof";

/** In the order in which they are played. */
export const LEVELS: readonly Level[] = [garden, cellar, roof];
