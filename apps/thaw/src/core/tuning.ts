/** All numbers of the rules. Metres, seconds, steps of 1/60 s. Minutes are those of the palace's hour. */
export const HZ = 60;
export const HOUR = 60;

export const BODY = { half: 0.24, tall: 1.68, low: 0.86, reach: 2 } as const;

export const MOVE = {
  run: 4.7,
  /** m/s gained a step. */
  gain: 0.24,
  loss: 0.42,
  step: 0.5,
  stepTicks: 26,
  crawl: 1.35,
  climb: 1.5,
  swim: 1.7,
  wade: 0.55,
  turn: 9,
  skidTurn: 13,
  vault: 20,
  pull: 46,
  lower: 34,
  hard: 46,
  land: 9,
  /** Steps in which a key counts although it came too early, or an edge although one is past it. */
  early: 11,
  late: 7,
} as const;
export const LEAP = {
  /** From a run: over four metres, and a fifth is caught. */
  speed: 5.35,
  up: 4.5,
  /** From a stand: two metres, and a third is caught. */
  standSpeed: 3.0,
  standUp: 4.3,
  hopUp: 3.4,
  gravity: 11.25,
  fall: 21,
  most: 15,
  /** How far before an edge a leap waits for it, metres. */
  wait: 1.05,
} as const;
/** Metres that one falls without harm, and with some. */
export const FALL = { soft: 3.7, hard: 5.7 } as const;

export const WARMTH = {
  /** Seconds in which the cold takes all of it without the ember, and in water. */
  cold: 95,
  water: 16,
  /** Seconds until it is whole again by the ember. */
  back: 70,
  hard: 0.25,
  icicle: 0.34,
  breath: 0.3,
} as const;
export const EMBER = {
  /** Seconds that it burns by itself. */
  burns: 260,
  /** Below this it is a spark: it still melts, but slowly. */
  spark: 0.04,
  slow: 0.34,
  reach: 1.7,
} as const;
/** Steps and share of the ember that it takes to melt a thing. */
export const MELT = {
  ice: [62, 0.1],
  door: [84, 0.12],
  plate: [40, 0.05],
  guest: [210, 0.3],
  breath: [60, 0.08],
  blade: [46, 0.2],
  bird: [50, 0.06],
} as const;
/** What a fall costs of the hour, seconds. */
export const FALL_COSTS = 15;

export const DUEL = {
  /** Metres at which one lifts the blade by oneself. */
  near: 3.3,
  leave: 5,
  step: 0.62,
  stepTicks: 14,
  thrust: { up: 8, down: 17, reach: 1.62 },
  parry: { ticks: 20, from: 1, to: 14 },
  /** Steps that a foe stands open after a parry. */
  open: 40,
  hurt: 24,
} as const;

export type FoeKind = "pike" | "page" | "porter" | "master" | "host" | "bear" | "skater";
export interface FoeRow {
  hp: number;
  reach: number;
  /** Steps that a blow is seen before it falls, at midnight. */
  wind: number;
  rest: number;
  speed: number;
  /** Chance that it wards off a thrust when it stands ready. */
  ward: number;
  hurts: number;
  /** Blows in a row. */
  row: number;
  half: number;
}
export const FOES: Readonly<Record<FoeKind, FoeRow>> = {
  /** A long reach and a long breath. */
  pike: { hp: 3, reach: 2.1, wind: 34, rest: 52, speed: 1.3, ward: 0.3, hurts: 0.26, row: 1, half: 0.3 },
  /** Quick, two blows. */
  page: { hp: 3, reach: 1.6, wind: 24, rest: 44, speed: 2.3, ward: 0.5, hurts: 0.2, row: 2, half: 0.26 },
  /** Behind a shield of ice: only a ward or the ember opens it. */
  porter: { hp: 3, reach: 1.7, wind: 40, rest: 60, speed: 0.9, ward: 1, hurts: 0.34, row: 1, half: 0.42 },
  /** Three blows, one two three. */
  master: { hp: 5, reach: 1.75, wind: 30, rest: 50, speed: 1.9, ward: 0.72, hurts: 0.24, row: 3, half: 0.28 },
  /** On the rink: far away and at once before one, a single long blow, and away again. */
  skater: { hp: 4, reach: 1.9, wind: 25, rest: 74, speed: 4, ward: 0.45, hurts: 0.24, row: 1, half: 0.28 },
  host: { hp: 7, reach: 1.95, wind: 28, rest: 42, speed: 1.7, ward: 0.7, hurts: 0.28, row: 2, half: 0.32 },
  bear: { hp: 99, reach: 1.9, wind: 38, rest: 60, speed: 2.1, ward: 1, hurts: 0.5, row: 1, half: 0.8 },
}; // prettier-ignore
/** How much slower a guard is at a minute: frost gets heavy when it is wet. */
export const slowed = (minute: number): number =>
  1 + 0.75 * Math.max(0, Math.min(1, (minute - 14) / 40));
