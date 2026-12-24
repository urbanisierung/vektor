/**
 * What the display needs from the rest of the game. Additions only. Whatever a sim module does not answer yet is absent or
 * empty, and the display leaves that part out: it never makes numbers up.
 */
import type { Hands } from "./hands";

export interface Selection {
  kind: "building" | "road" | "vehicle" | "plot" | "water";
  id: number;
  x: number;
  z: number;
}

/** What the display reads of the hands and tells them: tool, view, selection. */
export type PanelHands = Hands;

/** Why something happens, as the page knows it. The sim's codes are mapped to these names in `data.ts`. */
export const NEWS = [
  "welcome",
  "firstHouse",
  "newcomers",
  "leavers",
  "milestone",
  "needHomes",
  "needJobs",
  "needShops",
  "noPower",
  "noWater",
  "rubbish",
  "crime",
  "fire",
  "sick",
  "noSchool",
  "noPark",
  "dirtyAir",
  "noise",
  "jam",
  "broke",
  "rich",
  "taxHigh",
  "taxLow",
  "built",
  "season",
  "storm",
  "flood",
  "cold",
  "sewage",
  "fireOut",
  "burnt",
  "schoolFull",
  "highFull",
  "noFire",
  "ministry",
  "heat",
  "floodOver",
  "hands",
  "level",
  "needWork",
  "trade",
  "loanPaid",
] as const;
export type NewsCode = (typeof NEWS)[number];

export interface NewsItem {
  code: NewsCode;
  /** Where it happens; absent: the whole city. */
  x?: number;
  z?: number;
  /** A count that belongs to it: people, houses, coins. */
  n: number;
}

/** A line as somebody says it. */
export interface Line {
  who: "money" | "building" | "people" | "citizen";
  name: string;
  text: string;
  code: NewsCode;
  x?: number;
  z?: number;
}
