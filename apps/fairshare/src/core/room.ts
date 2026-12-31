/**
 * A room as data. All lengths are in measures: the edge of a parcel of size 1, 0.4 metres. x goes to the right, z towards the wall one
 * comes in by, y up; (0, 0, 0) is the corner of the floor at the far left.
 */

/** Metres of one measure. */
export const UNIT = 0.4;

/** What can stand in a room and has a size on the sheet. */
export type ThingKind =
  /** A box of its size on every side. Up to half of one's own size it can be carried. */
  | "parcel"
  /** Bolted down, as wide as `w` says; only its height follows its size. Whoever stands on it goes up with it. */
  | "column"
  /** Lies over a drop from where it is fixed, two measures long for each of its size. */
  | "ruler"
  /** An opening in a wall. Counts like everything else. */
  | "hole"
  /** Carries the basket of a `lift`. */
  | "balloon"
  /** Throws a ray of light, three measures for each of its size. */
  | "lamp"
  /** A parcel that turns a ray of light by a right angle, as far up as it reaches. */
  | "mirror"
  /** Throws whoever steps on it: the smaller they are, the higher. */
  | "spring"
  /** The larger it is, the slower it goes, and what hangs on it. */
  | "clock";

export type Way = "n" | "s" | "e" | "w";
export type Tint = "red" | "blue" | "green" | "yellow" | "violet" | "orange" | "white" | "black";
export const TINTS: readonly Tint[] = [
  "red",
  "blue",
  "green",
  "yellow",
  "violet",
  "orange",
  "white",
  "black",
];

export interface ThingData {
  readonly id: string;
  readonly kind: ThingKind;
  readonly s: number;
  /** Middle in x and z, and the height of what it stands on. Rulers: where they are fixed. */
  readonly at: readonly [x: number, y: number, z: number];
  readonly tint: Tint;
  readonly min?: number;
  readonly max?: number;
  /** Rulers and lamps: where to. Holes: the way through. Mirrors: "n" is /, "e" is \ as seen from above. */
  readonly way?: Way;
  /** Width of a column; default 3. */
  readonly w?: number;
  /** Things with the same word change together. */
  readonly twin?: string;
  /** May owe: go below nothing. Then it falls upwards. */
  readonly owes?: boolean;
  /** Cannot be carried at any size. */
  readonly bolted?: boolean;
}

/** `wall`: whatever is built. `glass` lets the string and light through. `bars` also whatever has size 1. */
export type SolidKind = "wall" | "glass" | "bars" | "wood" | "rail";
export interface SolidData {
  readonly kind: SolidKind;
  /** Least corner, and how far from there. */
  readonly at: readonly [x: number, y: number, z: number];
  readonly by: readonly [x: number, y: number, z: number];
}

export interface PlateData {
  readonly id: string;
  /** Middle, and the height of the floor below it. On the ceiling: the height of the ceiling. */
  readonly at: readonly [x: number, y: number, z: number];
  readonly w?: number;
  readonly needs: number;
  /** Not one measure more. */
  readonly exact?: boolean;
  /** Hangs on the ceiling and is pushed by what owes; `needs` is then below 0. */
  readonly above?: boolean;
}
/** A flower that opens in the light, or with `shy` out of it. */
export interface FlowerData {
  readonly id: string;
  readonly at: readonly [x: number, y: number, z: number];
  readonly shy?: boolean;
}
export interface DoorData {
  readonly id: string;
  /** Middle of the opening, its floor. */
  readonly at: readonly [x: number, y: number, z: number];
  /** Along which axis one walks through. */
  readonly along: "x" | "z";
  readonly w?: number;
  readonly h?: number;
  /** All of these must be on; a ! before one: must be off. */
  readonly needs: readonly string[];
  /** Open for one half of this clock's round. */
  readonly clock?: string;
}
/** Two pans on one beam: the heavier one sinks. */
export interface BalanceData {
  readonly id: string;
  readonly a: readonly [x: number, z: number];
  readonly b: readonly [x: number, z: number];
  readonly w?: number;
  readonly lo: number;
  readonly hi: number;
  /** Measures up for each measure of difference; default 1. */
  readonly per?: number;
}
/** A basket under a balloon: up as many measures as the balloon is larger than what it carries. */
export interface LiftData {
  readonly id: string;
  readonly at: readonly [x: number, z: number];
  readonly w?: number;
  readonly balloon: string;
  readonly lo: number;
  readonly hi: number;
}
/** Goes to and fro. */
export interface TrolleyData {
  readonly id: string;
  readonly from: readonly [x: number, z: number];
  readonly to: readonly [x: number, z: number];
  /** Height of its deck. */
  readonly y: number;
  readonly w?: number;
  readonly clock?: string;
}
export type Who = "halm" | "varga";
export type Slip = readonly [Who, string];

export interface RoomData {
  readonly id: string;
  readonly name: string;
  /** 0 to 5: which part of the house, for its look. */
  readonly wing: number;
  readonly size: readonly [x: number, y: number, z: number];
  readonly start: { readonly x: number; readonly z: number; readonly y?: number; readonly yaw?: number; readonly s?: number }; // prettier-ignore
  /** One's own size is on the sheet, too. */
  readonly self?: boolean;
  /** Drops into the cellar: x, z of the least corner, and how far. */
  readonly pits?: readonly (readonly [x: number, z: number, w: number, d: number])[];
  readonly solids?: readonly SolidData[];
  readonly things: readonly ThingData[];
  readonly plates?: readonly PlateData[];
  readonly flowers?: readonly FlowerData[];
  readonly doors?: readonly DoorData[];
  readonly balances?: readonly BalanceData[];
  readonly lifts?: readonly LiftData[];
  readonly trolleys?: readonly TrolleyData[];
  /** The way out: in which wall, where along it, how high its floor lies, and what must be on. */
  readonly exit: {
    readonly side: Way;
    readonly at: number;
    readonly y?: number;
    readonly h?: number;
    readonly needs?: readonly string[];
  };
  /** Fewest transfers that we know of. */
  readonly par: number;
  readonly slips?: readonly Slip[];
  /** What is said when one leaves. */
  readonly bye?: readonly Slip[];
  /** A way to do it, in the words of `bot.ts`. */
  readonly solve: readonly string[];
  /** Ways that must not lead out. */
  readonly shut?: readonly (readonly string[])[];
}
export const EXIT = { w: 3.4, h: 5.2, deep: 6 } as const;
/** A plate's top above the floor. */
export const PLATE = 0.25;
/** Thickness of decks and pans. */
export const DECK = 0.5;
