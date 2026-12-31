import type { RoomData } from "../room";
import { APPEALS } from "./appeals";
import { WING0 } from "./wing0";
import { WING1 } from "./wing1";
import { WING2 } from "./wing2";
import { WING3 } from "./wing3";
import { WING4 } from "./wing4";
import { WING5 } from "./wing5";

export const ROOMS: readonly RoomData[] = [
  ...WING0,
  ...WING1,
  ...WING2,
  ...WING3,
  ...WING4,
  ...WING5,
];
/** The rooms and after them the appeals: what an index means in the game. */
export const ALL: readonly RoomData[] = [...ROOMS, ...APPEALS];
