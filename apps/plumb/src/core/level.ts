/**
 * The mobile as numbers. Everything swings in one plane (x to the right, y up). A beam hangs on its pivot and carries at both ends, `drop`
 * below the pivot: the lower, the stiffer it is. Weights are in dormice: Pim weighs 1.
 */
export interface Island {
  readonly name: string;
  /** Weight of the island alone. */
  readonly weight: number;
}
export interface Thing {
  readonly kind: "pumpkin" | "acorns";
  readonly weight: number;
  /** Half its height and its radius. */
  readonly half: number;
  readonly radius: number;
  /** Which island it starts on, and how far from the middle. */
  readonly on: number;
  readonly u: number;
}

/** Things fall fast in a small world. */
export const GRAVITY = 30;
/** From the pivot of the great beam down to its ends, and half its length. */
export const GREAT = { half: 9, drop: 7 } as const;
export const SMALL = { half: 4.5, drop: 2 } as const;
export const BEAM = 2;
/** The pivot of the great beam. */
export const TOP = 15;
/** Threads from the end of a small beam down to the ground of an island. */
export const HANG = 6;
/** Of an island: its radius, and how far out Pim walks. */
export const RADIUS = 3.6;
export const WALK = 3.25;

export const ISLANDS: readonly Island[] = [
  { name: "The kitchen garden", weight: 11 },
  { name: "The orchard", weight: 12 },
  { name: "The windmill", weight: 11 },
  { name: "The washhouse", weight: 8.5 },
];
/** Hangs from the sky by itself: nothing moves it. */
export const LAMP = { island: 4, x: 23.2, y: 1.5 } as const;
/** Hangs under the last island: its weight, and how far below. */
export const VILLAGE = { weight: 8, deep: 7.5 } as const;
/** Where the thread is tied that holds the village, and where the lamp stands, from the middle of their islands. */
export const KNOT = 1.6;
export const WICK = 1.2;

export const THINGS: readonly Thing[] = [
  { kind: "pumpkin", weight: 4, half: 0.5, radius: 0.72, on: 0, u: 0.4 },
  { kind: "acorns", weight: 1.5, half: 0.42, radius: 0.46, on: 1, u: 0.2 },
];
