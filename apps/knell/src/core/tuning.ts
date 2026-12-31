/** All numbers of the fight. Times are ticks, 60 a second; lengths metres; angles radians. */

export const HZ = 60;

/** How a blow reaches: a sweep in front, a spot ahead, a wave over the ground, something thrown, marks on the floor. */
export type Shape = "arc" | "slam" | "wave" | "shot" | "marks" | "call" | "guard";
export interface Blow {
  /** When the bell sounds, from the start of the wind-up. The last one is the stroke itself: the toll. */
  beats: readonly number[];
  shape: Shape;
  /** Of an arc: metres and half its angle. Of a slam: how far ahead, and its radius. */
  reach: number;
  wide: number;
  hurt: number;
  /** Metres covered in the last ticks before the toll, towards whoever it is meant for. */
  dash?: number;
  /** Cannot be stilled: one has to be elsewhere. Drawn as a broken ring, and sounds cracked. */
  cracked?: boolean;
  /** Ticks after the toll in which nothing is done. */
  rest: number;
  /** Goes on with this one, so often of 1. */
  follow?: readonly [blow: number, chance: number];
  /** From how near and how far it is used. */
  from: readonly [number, number];
  /** How gladly. */
  gladly?: number;
  /** Which movement one sees. */
  pose: Pose;
  /** Of marks: how they lie. Of shots: how many. */
  kind?: "feet" | "lanes" | "cross" | "circle" | "rows" | "fan";
}
export type Pose =
  | "swing"
  | "back"
  | "slam"
  | "thrust"
  | "sweep"
  | "leap"
  | "ring"
  | "cast"
  | "charge"
  | "guard";

export type Kind =
  | "verger"
  | "choirling"
  | "sexton"
  | "wader"
  | "canon"
  | "buoy"
  | "sally"
  | "precentor"
  | "hound"
  | "stray"
  | "osmund"
  | "merrow"
  | "prime"
  | "compline"
  | "cantor"
  | "ashlar";

export interface FoeRow {
  name: string;
  /** For the book of bells: what one hears, and what to do. */
  says: string;
  life: number;
  /** What a blow has to outweigh to break off what it does. Comes back. */
  poise: number;
  /** Stills until it is hushed. */
  stills: number;
  speed: number;
  /** Metres it likes to keep. */
  keeps: number;
  /** Half its width. */
  size: number;
  /** The height of its bell. */
  bell: number;
  bronze: number;
  /** Its bell's strike note, hertz. */
  note: number;
  sees: number;
  blows: readonly Blow[];
  boss?: {
    title: string;
    phases: readonly { below: number; blows: readonly number[]; tempo: number }[];
  };
}

const blow = (b: Blow): Blow => b;

export const FOES: Readonly<Record<Kind, FoeRow>> = {
  verger: {
    name: "Verger",
    says: "Two strokes, then the crook. Its count never changes: answer on three.",
    life: 60,
    poise: 22,
    stills: 1,
    speed: 2.3,
    keeps: 2.1,
    size: 0.42,
    bell: 1.72,
    bronze: 22,
    note: 392,
    sees: 11,
    blows: [
      blow({
        beats: [0, 25, 50],
        shape: "arc",
        reach: 2.4,
        wide: 0.95,
        hurt: 20,
        dash: 1.3,
        rest: 48,
        from: [0, 3.4],
        pose: "swing",
      }),
      blow({
        beats: [0, 22, 44],
        shape: "arc",
        reach: 2.3,
        wide: 0.95,
        hurt: 15,
        dash: 1.1,
        rest: 14,
        from: [0, 3.2],
        pose: "swing",
        follow: [2, 1],
      }),
      blow({
        beats: [0, 26],
        shape: "arc",
        reach: 2.4,
        wide: 0.95,
        hurt: 17,
        dash: 0.8,
        rest: 56,
        from: [9, 9],
        pose: "back",
      }),
    ],
  },
  choirling: {
    name: "Choirling",
    says: "A jingle and a hop. Alone it is nothing. It is never alone.",
    life: 20,
    poise: 6,
    stills: 1,
    speed: 3.5,
    keeps: 1.7,
    size: 0.3,
    bell: 1.05,
    bronze: 8,
    note: 988,
    sees: 10,
    blows: [
      blow({
        beats: [0, 17, 34],
        shape: "arc",
        reach: 1.6,
        wide: 0.7,
        hurt: 10,
        dash: 2,
        rest: 46,
        from: [0, 3],
        pose: "leap",
      }),
    ],
  },
  sexton: {
    name: "Sexton",
    says: "Three slow strokes from the bell on its back. When it sounds cracked the spade goes all the way round: step out.",
    life: 210,
    poise: 75,
    stills: 2,
    speed: 1.6,
    keeps: 2.4,
    size: 0.75,
    bell: 2.2,
    bronze: 95,
    note: 147,
    sees: 10,
    blows: [
      blow({
        beats: [0, 28, 56, 84],
        shape: "slam",
        reach: 1.9,
        wide: 1.5,
        hurt: 42,
        dash: 0.9,
        rest: 72,
        from: [0, 3.6],
        pose: "slam",
        gladly: 2,
      }),
      blow({
        beats: [0, 30, 60],
        shape: "arc",
        reach: 3.3,
        wide: 3.2,
        hurt: 32,
        cracked: true,
        rest: 64,
        from: [0, 3.4],
        pose: "sweep",
      }),
    ],
  },
  wader: {
    name: "Wader",
    says: "Little bells at the knees. Slow, slow, and then it is already here.",
    life: 74,
    poise: 24,
    stills: 1,
    speed: 2.9,
    keeps: 4.2,
    size: 0.4,
    bell: 1.9,
    bronze: 34,
    note: 587,
    sees: 13,
    blows: [
      blow({
        beats: [0, 26, 52],
        shape: "arc",
        reach: 2,
        wide: 0.55,
        hurt: 24,
        dash: 5.2,
        rest: 58,
        from: [2.6, 7],
        pose: "leap",
        gladly: 2,
      }),
      blow({
        beats: [0, 20, 32],
        shape: "arc",
        reach: 2.7,
        wide: 0.5,
        hurt: 16,
        dash: 0.6,
        rest: 40,
        from: [0, 3.3],
        pose: "thrust",
      }),
    ],
  },
  canon: {
    name: "Canon",
    says: "Behind half a bell nothing gets through. It has to lower it to strike.",
    life: 130,
    poise: 55,
    stills: 1,
    speed: 1.9,
    keeps: 2.2,
    size: 0.5,
    bell: 1.95,
    bronze: 58,
    note: 262,
    sees: 10,
    blows: [
      blow({
        beats: [0, 27, 54],
        shape: "arc",
        reach: 2.5,
        wide: 0.7,
        hurt: 28,
        dash: 1.4,
        rest: 58,
        from: [0, 3.6],
        pose: "slam",
        gladly: 2,
      }),
      blow({
        beats: [0, 22, 44],
        shape: "arc",
        reach: 1.9,
        wide: 0.8,
        hurt: 14,
        dash: 2,
        rest: 12,
        from: [0, 3.6],
        pose: "charge",
        follow: [2, 1],
      }),
      blow({
        beats: [0, 30],
        shape: "arc",
        reach: 2.6,
        wide: 0.6,
        hurt: 24,
        dash: 0.8,
        rest: 62,
        from: [9, 9],
        pose: "slam",
      }),
    ],
  },
  buoy: {
    name: "Buoy",
    says: "Throws its toll across the water. Tap the toll when it arrives, and it goes home.",
    life: 55,
    poise: 30,
    stills: 1,
    speed: 0.6,
    keeps: 9,
    size: 0.6,
    bell: 1.5,
    bronze: 40,
    note: 330,
    sees: 17,
    blows: [
      blow({
        beats: [0, 30, 60],
        shape: "shot",
        reach: 18,
        wide: 0.5,
        hurt: 22,
        rest: 80,
        from: [0, 18],
        pose: "ring",
        kind: "feet",
      }),
    ],
  },
  sally: {
    name: "Sally",
    says: "Hangs on its own rope and waits overhead. Listen for the creak.",
    life: 52,
    poise: 16,
    stills: 1,
    speed: 2.2,
    keeps: 3.4,
    size: 0.4,
    bell: 1.45,
    bronze: 36,
    note: 466,
    sees: 7,
    blows: [
      blow({
        beats: [0, 24, 48],
        shape: "arc",
        reach: 1.6,
        wide: 0.9,
        hurt: 21,
        dash: 4.4,
        rest: 52,
        from: [0, 6],
        pose: "charge",
        gladly: 2,
      }),
      blow({
        beats: [0, 20, 40],
        shape: "arc",
        reach: 1.6,
        wide: 0.9,
        hurt: 15,
        dash: 3,
        rest: 10,
        from: [0, 5],
        pose: "charge",
        follow: [2, 1],
      }),
      blow({
        beats: [0, 28],
        shape: "arc",
        reach: 1.6,
        wide: 0.9,
        hurt: 17,
        dash: 3.5,
        rest: 60,
        from: [9, 9],
        pose: "charge",
      }),
    ],
  },
  precentor: {
    name: "Precentor",
    says: "Beats time for the others, and they hurry. Get to it first.",
    life: 82,
    poise: 26,
    stills: 1,
    speed: 2.2,
    keeps: 8,
    size: 0.4,
    bell: 2.05,
    bronze: 70,
    note: 523,
    sees: 15,
    blows: [
      blow({
        beats: [0, 32, 64],
        shape: "marks",
        reach: 14,
        wide: 1.7,
        hurt: 26,
        cracked: true,
        rest: 80,
        from: [3, 14],
        pose: "cast",
        kind: "feet",
        gladly: 2,
      }),
      blow({
        beats: [0, 24, 48],
        shape: "call",
        reach: 16,
        wide: 0,
        hurt: 0,
        rest: 90,
        from: [4, 16],
        pose: "cast",
      }),
      blow({
        beats: [0, 23, 46],
        shape: "arc",
        reach: 2.6,
        wide: 0.7,
        hurt: 18,
        dash: 0.5,
        rest: 60,
        from: [0, 3],
        pose: "swing",
        gladly: 4,
      }),
    ],
  },
  hound: {
    name: "Clapper hound",
    says: "Quick and twice. Still the first and the second never comes.",
    life: 56,
    poise: 14,
    stills: 1,
    speed: 5.2,
    keeps: 3.6,
    size: 0.45,
    bell: 0.95,
    bronze: 32,
    note: 740,
    sees: 14,
    blows: [
      blow({
        beats: [0, 15, 30],
        shape: "arc",
        reach: 1.6,
        wide: 0.7,
        hurt: 15,
        dash: 3.4,
        rest: 8,
        from: [1, 5.4],
        pose: "leap",
        follow: [1, 1],
      }),
      blow({
        beats: [0, 24],
        shape: "arc",
        reach: 1.6,
        wide: 0.7,
        hurt: 15,
        dash: 1.8,
        rest: 58,
        from: [9, 9],
        pose: "leap",
      }),
    ],
  },
  stray: {
    name: "Cold cradle",
    says: "A cradle without warmth is no cradle.",
    life: 150,
    poise: 60,
    stills: 2,
    speed: 2.4,
    keeps: 1.9,
    size: 0.6,
    bell: 1.3,
    bronze: 160,
    note: 208,
    sees: 2.2,
    blows: [
      blow({
        beats: [0, 24, 48],
        shape: "arc",
        reach: 2.2,
        wide: 0.8,
        hurt: 34,
        dash: 2,
        rest: 56,
        from: [0, 4],
        pose: "leap",
        gladly: 2,
      }),
      blow({
        beats: [0, 26, 52],
        shape: "arc",
        reach: 2.4,
        wide: 3.2,
        hurt: 26,
        cracked: true,
        rest: 60,
        from: [0, 2.6],
        pose: "sweep",
      }),
    ],
  },
  osmund: {
    name: "Osmund",
    says: "The tenor of Tolmere, carried by the one who rang him. Slow, and in earnest.",
    life: 1150,
    poise: 230,
    stills: 3,
    speed: 1.75,
    keeps: 3,
    size: 1.05,
    bell: 2.9,
    bronze: 600,
    note: 98,
    sees: 40,
    blows: [
      blow({
        beats: [0, 30, 60],
        shape: "arc",
        reach: 3.5,
        wide: 1.1,
        hurt: 34,
        dash: 1.4,
        rest: 62,
        from: [0, 5],
        pose: "swing",
        gladly: 3,
      }),
      blow({
        beats: [0, 30, 60, 90],
        shape: "slam",
        reach: 2.4,
        wide: 2.1,
        hurt: 53,
        dash: 1.6,
        rest: 84,
        from: [0, 5.5],
        pose: "slam",
        gladly: 2,
      }),
      blow({
        beats: [0, 34, 68],
        shape: "wave",
        reach: 13,
        wide: 0.7,
        hurt: 30,
        cracked: true,
        rest: 74,
        from: [0, 16],
        pose: "ring",
        gladly: 1,
      }),
      blow({
        beats: [0, 26, 52],
        shape: "arc",
        reach: 3.3,
        wide: 1.1,
        hurt: 28,
        dash: 1.4,
        rest: 12,
        from: [0, 5],
        pose: "swing",
        follow: [4, 1],
        gladly: 3,
      }),
      blow({
        beats: [0, 32],
        shape: "arc",
        reach: 3.5,
        wide: 1.2,
        hurt: 32,
        dash: 1,
        rest: 16,
        from: [99, 99],
        pose: "back",
        follow: [5, 0.6],
      }),
      blow({
        beats: [0, 22, 44],
        shape: "slam",
        reach: 2.4,
        wide: 2.1,
        hurt: 46,
        dash: 1.2,
        rest: 88,
        from: [99, 99],
        pose: "slam",
      }),
      blow({
        beats: [0, 30, 60],
        shape: "arc",
        reach: 2.4,
        wide: 0.9,
        hurt: 39,
        dash: 9,
        rest: 70,
        from: [5, 14],
        pose: "charge",
        gladly: 3,
      }),
    ],
    boss: {
      title: "Osmund, the Tenor",
      phases: [
        { below: 1, blows: [0, 1, 6], tempo: 1 },
        { below: 0.55, blows: [1, 2, 3, 6], tempo: 0.92 },
      ],
    },
  },
  merrow: {
    name: "Merrow",
    says: "Swallowed the storm bell. It sounds under water before it sounds above.",
    life: 1500,
    poise: 500,
    stills: 3,
    speed: 5,
    keeps: 0,
    size: 0.95,
    bell: 1.5,
    bronze: 1100,
    note: 123,
    sees: 40,
    blows: [
      blow({
        beats: [0, 28, 56],
        shape: "arc",
        reach: 2.4,
        wide: 0.9,
        hurt: 54,
        dash: 15,
        rest: 105,
        from: [0, 40],
        pose: "charge",
        gladly: 4,
      }),
      blow({
        beats: [0, 26, 52],
        shape: "shot",
        reach: 20,
        wide: 0.55,
        hurt: 38,
        rest: 46,
        from: [0, 40],
        pose: "cast",
        kind: "fan",
        gladly: 2,
      }),
      blow({
        beats: [0, 32, 64],
        shape: "wave",
        reach: 24,
        wide: 0.7,
        hurt: 40,
        cracked: true,
        rest: 60,
        from: [0, 40],
        pose: "ring",
        gladly: 1,
      }),
      blow({
        beats: [0, 24, 48],
        shape: "arc",
        reach: 2.4,
        wide: 0.9,
        hurt: 44,
        dash: 15,
        rest: 6,
        from: [0, 40],
        pose: "charge",
        follow: [4, 1],
        gladly: 4,
      }),
      blow({
        beats: [0, 36],
        shape: "arc",
        reach: 2.6,
        wide: 1.2,
        hurt: 47,
        dash: 7,
        rest: 118,
        from: [99, 99],
        pose: "sweep",
      }),
    ],
    boss: {
      title: "Merrow, who swallowed the storm bell",
      phases: [
        { below: 1, blows: [0, 1], tempo: 1 },
        { below: 0.6, blows: [0, 1, 2, 3], tempo: 0.93 },
      ],
    },
  },
  prime: {
    name: "Prime",
    says: "Rings the first hour. She calls.",
    life: 820,
    poise: 170,
    stills: 2,
    speed: 2.6,
    keeps: 3.2,
    size: 0.7,
    bell: 1.0,
    bronze: 800,
    note: 349,
    sees: 40,
    blows: [
      blow({
        beats: [0, 24, 48],
        shape: "arc",
        reach: 2.9,
        wide: 1.1,
        hurt: 31,
        dash: 3.4,
        rest: 58,
        from: [0, 7],
        pose: "swing",
        gladly: 3,
      }),
      blow({
        beats: [0, 27, 54],
        shape: "slam",
        reach: 2,
        wide: 1.7,
        hurt: 40,
        dash: 3.6,
        rest: 66,
        from: [0, 7],
        pose: "slam",
        gladly: 2,
      }),
      blow({
        beats: [0, 26, 52],
        shape: "shot",
        reach: 20,
        wide: 0.5,
        hurt: 24,
        rest: 56,
        from: [5, 20],
        pose: "cast",
        kind: "feet",
        gladly: 2,
      }),
      blow({
        beats: [0, 22, 44],
        shape: "arc",
        reach: 2.9,
        wide: 1.1,
        hurt: 28,
        dash: 3.4,
        rest: 4,
        from: [0, 7],
        pose: "swing",
        follow: [4, 1],
        gladly: 4,
      }),
      blow({
        beats: [0, 22],
        shape: "arc",
        reach: 2.9,
        wide: 1.1,
        hurt: 28,
        dash: 2,
        rest: 4,
        from: [99, 99],
        pose: "back",
        follow: [5, 0.7],
      }),
      blow({
        beats: [0, 34],
        shape: "slam",
        reach: 2,
        wide: 1.9,
        hurt: 40,
        dash: 2.6,
        rest: 84,
        from: [99, 99],
        pose: "slam",
      }),
      blow({
        beats: [0, 30, 60],
        shape: "wave",
        reach: 16,
        wide: 0.7,
        hurt: 28,
        cracked: true,
        rest: 60,
        from: [0, 16],
        pose: "ring",
        gladly: 2,
      }),
    ],
    boss: { title: "Prime, who calls", phases: [{ below: 1, blows: [0, 1, 2], tempo: 1 }] },
  },
  compline: {
    name: "Compline",
    says: "Rings the last hour. She answers.",
    life: 820,
    poise: 170,
    stills: 2,
    speed: 2.6,
    keeps: 3.6,
    size: 0.7,
    bell: 1.0,
    bronze: 800,
    note: 233,
    sees: 40,
    blows: [
      blow({
        beats: [0, 26, 52],
        shape: "arc",
        reach: 2.9,
        wide: 1.1,
        hurt: 31,
        dash: 3.4,
        rest: 58,
        from: [0, 7],
        pose: "back",
        gladly: 3,
      }),
      blow({
        beats: [0, 28, 56],
        shape: "arc",
        reach: 3.2,
        wide: 3.2,
        hurt: 31,
        cracked: true,
        dash: 2,
        rest: 62,
        from: [0, 5],
        pose: "sweep",
        gladly: 2,
      }),
      blow({
        beats: [0, 30, 60],
        shape: "marks",
        reach: 16,
        wide: 1.8,
        hurt: 28,
        cracked: true,
        rest: 60,
        from: [4, 20],
        pose: "cast",
        kind: "feet",
        gladly: 2,
      }),
      blow({
        beats: [0, 22, 44],
        shape: "arc",
        reach: 2.9,
        wide: 1.1,
        hurt: 28,
        dash: 3.4,
        rest: 4,
        from: [0, 7],
        pose: "back",
        follow: [4, 1],
        gladly: 4,
      }),
      blow({
        beats: [0, 22],
        shape: "arc",
        reach: 2.9,
        wide: 1.1,
        hurt: 28,
        dash: 2,
        rest: 4,
        from: [99, 99],
        pose: "swing",
        follow: [5, 0.7],
      }),
      blow({
        beats: [0, 34],
        shape: "slam",
        reach: 2,
        wide: 1.9,
        hurt: 40,
        dash: 2.6,
        rest: 84,
        from: [99, 99],
        pose: "slam",
      }),
      blow({
        beats: [0, 30, 60],
        shape: "marks",
        reach: 16,
        wide: 1.6,
        hurt: 28,
        cracked: true,
        rest: 60,
        from: [0, 20],
        pose: "cast",
        kind: "circle",
        gladly: 2,
      }),
    ],
    boss: { title: "Compline, who answers", phases: [{ below: 1, blows: [0, 1, 2], tempo: 1 }] },
  },
  cantor: {
    name: "The Cantor",
    says: "Nine throats and one breath. It plays the floor. Walk between the notes.",
    life: 2500,
    poise: 700,
    stills: 3,
    speed: 0,
    keeps: 0,
    size: 2.1,
    bell: 3.4,
    bronze: 1900,
    note: 73,
    sees: 60,
    blows: [
      blow({
        beats: [0, 30, 60],
        shape: "marks",
        reach: 40,
        wide: 1.9,
        hurt: 55,
        cracked: true,
        rest: 37,
        from: [0, 60],
        pose: "cast",
        kind: "lanes",
        gladly: 3,
      }),
      blow({
        beats: [0, 30, 60],
        shape: "marks",
        reach: 40,
        wide: 2,
        hurt: 55,
        cracked: true,
        rest: 37,
        from: [0, 60],
        pose: "cast",
        kind: "rows",
        gladly: 2,
      }),
      blow({
        beats: [0, 28, 56],
        shape: "slam",
        reach: 4,
        wide: 3,
        hurt: 74,
        rest: 64,
        from: [0, 7.5],
        pose: "slam",
        gladly: 9,
      }),
      blow({
        beats: [0, 25, 50],
        shape: "arc",
        reach: 6.6,
        wide: 1.5,
        hurt: 55,
        rest: 11,
        from: [0, 7.5],
        pose: "swing",
        follow: [2, 1],
        gladly: 5,
      }),
      blow({
        beats: [0, 34, 68],
        shape: "wave",
        reach: 32,
        wide: 0.7,
        hurt: 55,
        cracked: true,
        rest: 43,
        from: [0, 60],
        pose: "ring",
        gladly: 2,
      }),
      blow({
        beats: [0, 28, 56],
        shape: "shot",
        reach: 34,
        wide: 0.55,
        hurt: 47,
        rest: 40,
        from: [8, 60],
        pose: "cast",
        kind: "fan",
        gladly: 3,
      }),
      blow({
        beats: [0, 30, 60],
        shape: "marks",
        reach: 40,
        wide: 2,
        hurt: 55,
        cracked: true,
        rest: 32,
        from: [0, 60],
        pose: "cast",
        kind: "cross",
        gladly: 3,
      }),
    ],
    boss: {
      title: "The Cantor Ninefold",
      phases: [
        { below: 1, blows: [0, 2, 5], tempo: 1 },
        { below: 0.66, blows: [0, 1, 2, 3, 5], tempo: 0.95 },
        { below: 0.33, blows: [0, 1, 2, 3, 4, 6], tempo: 0.88 },
      ],
    },
  },
  ashlar: {
    name: "Ashlar",
    says: "Cast every bell in Tolmere, and taught you to. Knows what you are about to do.",
    life: 2500,
    poise: 260,
    stills: 3,
    speed: 3,
    keeps: 3,
    size: 0.5,
    bell: 1.15,
    bronze: 3000,
    note: 165,
    sees: 60,
    blows: [
      blow({
        beats: [0, 24, 48],
        shape: "arc",
        reach: 2.8,
        wide: 1,
        hurt: 44,
        dash: 2.6,
        rest: 6,
        from: [0, 5],
        pose: "swing",
        follow: [1, 0.8],
        gladly: 4,
      }),
      blow({
        beats: [0, 24],
        shape: "arc",
        reach: 2.8,
        wide: 1,
        hurt: 44,
        dash: 1.4,
        rest: 8,
        from: [99, 99],
        pose: "back",
        follow: [2, 0.6],
      }),
      blow({
        beats: [0, 42],
        shape: "slam",
        reach: 2,
        wide: 1.7,
        hurt: 73,
        dash: 1.8,
        rest: 78,
        from: [99, 99],
        pose: "slam",
      }),
      blow({
        beats: [0, 20, 40, 78],
        shape: "slam",
        reach: 2,
        wide: 1.8,
        hurt: 79,
        dash: 3.2,
        rest: 82,
        from: [0, 7],
        pose: "slam",
        gladly: 3,
      }),
      blow({
        beats: [0, 50],
        shape: "guard",
        reach: 0,
        wide: 0,
        hurt: 43,
        rest: 10,
        from: [0, 5],
        pose: "guard",
        gladly: 2,
      }),
      blow({
        beats: [0, 26, 52],
        shape: "arc",
        reach: 2.6,
        wide: 0.7,
        hurt: 50,
        dash: 9,
        rest: 62,
        from: [5, 16],
        pose: "charge",
        gladly: 4,
      }),
      blow({
        beats: [0, 28, 56],
        shape: "wave",
        reach: 20,
        wide: 0.7,
        hurt: 46,
        cracked: true,
        rest: 58,
        from: [0, 20],
        pose: "ring",
        gladly: 2,
      }),
      blow({
        beats: [0, 30, 60],
        shape: "marks",
        reach: 20,
        wide: 1.9,
        hurt: 46,
        cracked: true,
        rest: 50,
        from: [4, 20],
        pose: "cast",
        kind: "circle",
        gladly: 2,
      }),
      blow({
        beats: [0, 20, 40],
        shape: "arc",
        reach: 2.8,
        wide: 1,
        hurt: 43,
        dash: 3,
        rest: 4,
        from: [0, 6],
        pose: "swing",
        follow: [9, 1],
        gladly: 4,
      }),
      blow({
        beats: [0, 20],
        shape: "arc",
        reach: 2.8,
        wide: 1,
        hurt: 43,
        dash: 1.4,
        rest: 4,
        from: [99, 99],
        pose: "back",
        follow: [10, 1],
      }),
      blow({
        beats: [0, 20],
        shape: "arc",
        reach: 2.8,
        wide: 1,
        hurt: 43,
        dash: 1.4,
        rest: 90,
        from: [99, 99],
        pose: "swing",
      }),
    ],
    boss: {
      title: "Ashlar, who cast them all",
      phases: [
        { below: 1, blows: [0, 3, 4, 5], tempo: 1 },
        { below: 0.66, blows: [0, 3, 5, 6, 7], tempo: 0.95 },
        { below: 0.33, blows: [3, 5, 6, 8], tempo: 0.95 },
      ],
    },
  },
};
export const KINDS = Object.keys(FOES) as Kind[];
export const BOSSES = ["osmund", "merrow", "prime", "cantor", "ashlar"] as const;
export type Boss = (typeof BOSSES)[number];

/** The founder's own movements. */
export const FOUNDER = {
  size: 0.36,
  life: 100,
  breath: 100,
  walk: 3.5,
  run: 5.8,
  /** Metres a second, while a foe is held in view. */
  strafe: 3,
  /** Breath a tick: at once after an effort, and once one has been calm for `calm` ticks. */
  regain: [0.28, 1.15],
  calm: 70,
  /** Ticks after an effort without any. */
  gasp: 22,
  runs: 0.16,
  dodge: { ticks: 30, metres: 3.9, from: 2, to: 15, breath: 20 },
  draughts: 3,
  drink: { ticks: 58, at: 36, share: 0.5 },
  hurt: 26,
  spared: 34,
  /** Notes that one's own bell can hold. */
  notes: 4,
} as const;

export type Move = "light" | "light2" | "light3" | "heavy" | "tap";
export interface Swing {
  wind: number;
  hits: number;
  rest: number;
  /** From this tick of the rest on something else may begin. */
  free: number;
  hurt: number;
  /** Against poise. */
  weight: number;
  breath: number;
  reach: number;
  wide: number;
  step: number;
}
export const SWINGS: Readonly<Record<Move, Swing>> = {
  light: {
    wind: 15,
    hits: 5,
    rest: 20,
    free: 9,
    hurt: 20,
    weight: 14,
    breath: 15,
    reach: 2.35,
    wide: 1.1,
    step: 0.75,
  },
  light2: {
    wind: 14,
    hits: 5,
    rest: 21,
    free: 10,
    hurt: 21,
    weight: 15,
    breath: 15,
    reach: 2.35,
    wide: 1.1,
    step: 0.7,
  },
  light3: {
    wind: 20,
    hits: 5,
    rest: 28,
    free: 17,
    hurt: 32,
    weight: 28,
    breath: 19,
    reach: 2.45,
    wide: 0.9,
    step: 0.95,
  },
  heavy: {
    wind: 31,
    hits: 5,
    rest: 34,
    free: 22,
    hurt: 46,
    weight: 46,
    breath: 29,
    reach: 2.6,
    wide: 0.75,
    step: 1,
  },
  tap: {
    wind: 5,
    hits: 6,
    rest: 15,
    free: 10,
    hurt: 4,
    weight: 4,
    breath: 9,
    reach: 2.7,
    wide: 1.45,
    step: 0.15,
  },
};
/** Held on, a heavy blow grows for so many ticks, up to so many times. */
export const CHARGE = { ticks: 46, times: 1.85 } as const;
/** Ticks before the toll in which a blow stills, and after it. */
export const STILL = { before: 11, after: 2, again: 34, softer: 7 } as const;
export const HUSH = { small: 135, boss: 210, more: 1.5, knell: 2.5 } as const;

export type Head = "maul" | "fork" | "anvil" | "clapper" | "crown";
export const HEADS: Readonly<
  Record<
    Head,
    {
      name: string;
      says: string;
      hurt: number;
      weight: number;
      pace: number;
      reach: number;
      breath: number;
      still: number;
      price: number;
    }
  >
> = {
  maul: {
    name: "Founder's maul",
    says: "The one you came with. Does everything it is asked.",
    hurt: 1,
    weight: 1,
    pace: 1,
    reach: 0,
    breath: 1,
    still: 0,
    price: 0,
  },
  fork: {
    name: "Tuning fork",
    says: "Light and quick, and patient with the toll: more time to still.",
    hurt: 0.78,
    weight: 0.6,
    pace: 0.8,
    reach: -0.1,
    breath: 0.78,
    still: 4,
    price: 260,
  },
  anvil: {
    name: "Anvil",
    says: "Slow. What it lands on forgets what it was doing.",
    hurt: 1.42,
    weight: 1.9,
    pace: 1.24,
    reach: 0,
    breath: 1.25,
    still: -1,
    price: 420,
  },
  clapper: {
    name: "Clapper",
    says: "A tenor's tongue on a long haft. Reaches further, and past the one in front.",
    hurt: 1.02,
    weight: 1.05,
    pace: 1.1,
    reach: 0.75,
    breath: 1.08,
    still: 0,
    price: 520,
  },
  crown: {
    name: "Crown",
    says: "Keeps the sound of every toll you still. The next heavy blow lets it out.",
    hurt: 0.95,
    weight: 1,
    pace: 1,
    reach: 0.1,
    breath: 1,
    still: 1,
    price: 760,
  },
};
export const HEAD_NAMES = Object.keys(HEADS) as Head[];
/** What a head gains each time it is recast, and what that costs, times the number. */
export const RECAST = { most: 3, gain: 0.13, price: 340 } as const;

export type Tone = "peal" | "lull" | "drone" | "echo" | "warmth" | "call";
export const TONES: Readonly<
  Record<Tone, { name: string; says: string; notes: number; price: number }>
> = {
  peal: {
    name: "Peal",
    says: "A wave ahead of you that throws small foes down.",
    notes: 2,
    price: 220,
  },
  lull: {
    name: "Lull",
    says: "All tolls near you slow down for five seconds.",
    notes: 3,
    price: 380,
  },
  drone: {
    name: "Drone",
    says: "Hums around you and takes the next blow in your place.",
    notes: 2,
    price: 460,
  },
  echo: {
    name: "Echo",
    says: "For eight seconds each blow of yours lands twice.",
    notes: 3,
    price: 640,
  },
  warmth: { name: "Warmth", says: "Heals slowly while you keep moving.", notes: 2, price: 560 },
  call: {
    name: "Answer",
    says: "Hushes the foe before you if its bell is already sounding.",
    notes: 4,
    price: 900,
  },
};
export const TONE_NAMES = Object.keys(TONES) as Tone[];

export type Stat = "body" | "lungs" | "arm" | "ear";
export const STATS: Readonly<Record<Stat, { name: string; says: string }>> = {
  body: { name: "Body", says: "How much you can take" },
  lungs: { name: "Lungs", says: "For blows and dodges, and how fast it comes back" },
  arm: { name: "Arm", says: "What each blow does" },
  ear: { name: "Ear", says: "Time to still a toll, and one more note at 4 and 8" },
};
export const STAT_NAMES = Object.keys(STATS) as Stat[];
export const MOST = 12;
/** What the next step costs, whichever it is, after so many in all. */
export const price = (steps: number): number =>
  Math.round((70 * 1.115 ** steps + steps * 14) / 5) * 5;

/** The two ways to hear the bells. */
export const VOICES = {
  true: {
    name: "True bells",
    says: "As they were cast: hard, and fair.",
    tempo: 1,
    hurt: 1,
    still: 0,
  },
  soft: {
    name: "Softer bells",
    says: "Longer warnings, half the harm, and nothing is lost by falling. The story is the same, and so is every ending.",
    tempo: 1.35,
    hurt: 0.5,
    still: STILL.softer,
  },
} as const;
export type Voice = keyof typeof VOICES;

/** Each descent after the first. */
export const DEEPER = { life: 1.55, hurt: 1.38, tempo: 0.88, bronze: 2.1 } as const;
