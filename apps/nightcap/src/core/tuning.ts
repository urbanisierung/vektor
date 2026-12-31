/** All numbers of the rules. One cell is a quarter of a metre, one step a sixtieth of a second. */

/** What a cell holds. */
export const M = {
  air: 0,
  snow: 1,
  thatch: 2,
  pillow: 3,
  /** Snow on a steep roof that any noise sends down. */
  loose: 4,
  /** The same on its way down. */
  slide: 5,
  /** Walls, stone, beams: nothing gets through. */
  hard: 6,
  /** Skylights: a giant falls through, and loudly. */
  glass: 7,
  /** Rotten boards: a giant falls through. */
  board: 8,
  water: 9,
} as const;
export const MATERIALS = 10;
export const isSolid = (m: number): boolean => m !== M.air && m !== M.water;
export const isSoft = (m: number): boolean => m >= M.snow && m <= M.slide;

export const DREAMS = [
  "statue",
  "feather",
  "mason",
  "mole",
  "pudding",
  "goat",
  "swimmer",
  "giant",
  "song",
] as const;
export type Dream = (typeof DREAMS)[number];
/** Number of a dream in the rules; 0 is none. */
export const D = Object.fromEntries(DREAMS.map((d, i) => [d, i + 1])) as Record<Dream, number>;

export const S = {
  /** Still indoors. */
  waiting: 0,
  walk: 1,
  fall: 2,
  float: 3,
  climb: 4,
  swim: 5,
  lay: 6,
  dig: 7,
  spoon: 8,
  stand: 9,
  /** Along a clothes line. */
  ride: 10,
  /** With the stork. */
  fly: 11,
  awake: 12,
  home: 13,
  lost: 14,
} as const;

/** Cells: how tall somebody is, what one steps up and down without noticing, how far one may fall. */
export const BODY = 5;
export const STEP = 2;
export const SAFE = 14;
/** Snow is softer. Thatch and pillows are softest: nobody ever wakes on them. */
export const SAFE_SNOW = 22;

/** Steps that one cell takes. */
export const PACE = {
  walk: 8,
  fall: 2,
  float: 11,
  rise: 10,
  climb: 13,
  swim: 12,
  /** Before the first stroke: a toe in the water. */
  toe: 54,
  lay: 26,
  dig: 18,
  spoon: 16,
  ride: 4,
} as const;
/** Pillows that one dreamer lays: each is two cells long and one high. */
export const PILLOWS = 12;
/** Cells within which a dream passes over. */
export const TOUCH = { x: 3, y: 5 } as const;
/** Steps that a dream stays before it can go on to the next. */
export const SETTLE = 5;
/** How far one hears. */
export const EAR = { shout: 7, thud: 9, splash: 8, cat: 15, glass: 16, giant: 7 } as const;
export const SONG = { x: 14, y: 9 } as const;
/** Steps that a frightened one sits up before it goes home by itself, and after which of them it shouts. */
export const AWAKE = 480;
export const SHOUT = 40;
/** Steps in which nothing wakes somebody who has just nodded off again. */
export const DEEP = 150;
export const BELL_REST = 150;
export const HZ = 60;
export const MOST = 60;
