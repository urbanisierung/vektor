/** What is said on screen. */
import type { ThingData } from "../core/room";
import type { Refusal } from "../core/world";

export const WHY: Readonly<Record<Refusal, string>> = {
  same: "It cannot give to itself.",
  hidden: "The string cannot reach both from here.",
  least: "It has nothing left to give.",
  most: "It cannot take any more.",
  room: "There is no room for that.",
  hands: "It would be too big for your hands.",
  far: "Too far away.",
  nothing: "Nothing there has a size.",
  big: "Too big to carry. You can carry up to half of yourself.",
  none: "First take from something.",
};
const KIND = { parcel: "parcel", column: "column", ruler: "ruler", hole: "opening", balloon: "balloon", lamp: "lamp", mirror: "mirror", spring: "spring", clock: "clock" } as const; // prettier-ignore
const big = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
export const nameOf = (t: ThingData): string =>
  t.kind === "parcel" ? `${big(t.tint)} parcel` : big(KIND[t.kind]);
export const WINGS = [
  ["The Counter Hall", "Morning"],
  ["Weights and Measures", "Noon"],
  ["The Sunny Side", "Early afternoon"],
  ["Personnel", "Afternoon"],
  ["Red Ink", "Dusk"],
  ["The Long Account", "Evening"],
] as const;
export const CLERK = { halm: "Halm, window 1", varga: "Varga, window 2" } as const;
export const minus = (n: number): string => String(n).replace("-", "−");
