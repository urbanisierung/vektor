/** All levels, part by part, in the order in which they open. */
import { build } from "../build";
import type { Level } from "../level";
import { PART0 } from "./part0";
import { PART1 } from "./part1";
import { PART2 } from "./part2";
import { PART3 } from "./part3";
import { PART4 } from "./part4";

export const PARTS = [PART0, PART1, PART2, PART3, PART4] as const;
export const LEVELS: readonly Level[] = PARTS.flatMap((part, i) => part.map((r) => build(r, i)));
