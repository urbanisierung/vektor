import { firstStreet } from "./first-street";
import { highWater } from "./high-water";
import { inTheRed } from "./in-the-red";
import { lastLump } from "./last-lump";
import { millCloses } from "./mill";
import { rushHour } from "./rush-hour";
import type { Tale } from "./tale";
import { thousandWindows } from "./thousand-windows";
import { visitors } from "./visitors";
import { whiteWinter } from "./white-winter";
import { yellowAir } from "./yellow-air";

export type { Line, Tale, Voice } from "./tale";
/** By the scenario's number, from 1; 0 is free play and has none. */
export const TALES: Readonly<Record<number, Tale>> = {
  1: firstStreet,
  2: rushHour,
  3: millCloses,
  4: highWater,
  5: lastLump,
  6: visitors,
  7: yellowAir,
  8: inTheRed,
  9: whiteWinter,
  10: thousandWindows,
};
