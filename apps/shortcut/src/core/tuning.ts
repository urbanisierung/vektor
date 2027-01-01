/** All numbers of the night. Lengths in cells, times in steps of 1/60 s, speeds in cells a second. */
import type { HunterKind } from "./maze";

export const HZ = 60;
export const sec = (s: number): number => Math.round(s * HZ);

export const MOWER = {
  /** Riding, by what lies ahead. */
  long: 1.8,
  short: 3.2,
  /** Through long grass with the blades up. */
  lifted: 1.48,
  /** Factors. */
  wet: 0.78,
  stairs: 0.7,
  /** With freshly sharpened blades. */
  sharp: 1.12,
  /** How late, and how early, a corner is still taken, as a share of a cell. */
  late: 0.38,
  early: 0.3,
  /** How long a wish to turn is remembered after the key was let go. */
  buffer: sec(0.5),
  /** Seen again only so long after the last long blade. */
  cover: sec(0.2),
  /** After a catch nobody can catch again. */
  spared: sec(2.2),
} as const;

/** Vanishing: blades up in grass that still stands. */
export const DEEP = {
  /** Whoever hunts and is nearer than this sees where one dives in, in cells. */
  near: 1.25,
  /** Standing still so long, the engine coughs. */
  coughs: sec(9),
  /** After a cough everybody knows. */
  exposed: sec(2.5),
} as const;
/** How long an animal looks around that has lost somebody. */
export const LOST = sec(1.5);

/** Radius of a contact, and of a miss that is worth something. */
export const TOUCH = 0.46;
export const NEAR = 0.95;

export const NOISE = {
  /** How far the engine is heard. */
  mowing: 4.6,
  riding: 3.6,
  lifted: 1.3,
} as const;
/** Steps that a fresh track smells. */
export const SCENT = sec(9);

export const BLADES = {
  /** What the whetstone gives, and what one clip costs. */
  sharp: sec(9),
  clip: sec(2.4),
  /** The stone works again after so many mown cells, or so much time. */
  rests: 26,
  waits: sec(24),
  /** A clipped animal has to grow out again. */
  ball: sec(11),
  /** Then it stands and stretches before it comes. */
  wakes: sec(1.2),
} as const;

export interface HunterStats {
  name: string;
  /** On short and on long grass. */
  short: number;
  long: number;
  /** When it is after somebody. */
  haste: number;
  /** How it finds one, and what helps. For the garden book. */
  says: string;
  helps: string;
}
export const HUNTERS: Readonly<Record<HunterKind, HunterStats>> = {
  fox: {
    name: "Fox",
    short: 2.21,
    long: 1.4,
    haste: 2.94,
    says: "Follows a fresh track by its smell, whatever lies between you.",
    helps:
      "A track smells for nine seconds. Where you hold the blades up in long grass it ends, and water washes it away.",
  },
  heron: {
    name: "Heron",
    short: 2.35,
    long: 1.4,
    haste: 3.45,
    says: "Stands on a corner and looks down one straight path after another, as far as the grass is short.",
    helps: "Long grass stops its eye. Cross its path when it looks the other way.",
  },
  boar: {
    name: "Boar",
    short: 1.91,
    long: 1.25,
    haste: 6.03,
    says: "Sees you, paws the ground, and charges in a straight line, through a thin hedge if one is there.",
    helps: "Turn the corner when it paws. The hole it makes is a shortcut, for you as well.",
  },
  goose: {
    name: "Goose",
    short: 1.98,
    long: 1.32,
    haste: 2.5,
    says: "Hears your engine in the circle around her and calls the others to that spot.",
    helps:
      "Mowing is loud, riding is less. Blades up in long grass and she hears nothing. After a call, be somewhere else.",
  },
  mole: {
    name: "Mole",
    short: 2.35,
    long: 2.35,
    haste: 2.35,
    says: "Digs under hedges and comes up where the grass is long, a little ahead of you.",
    helps:
      "The ground trembles for a second first. It finds you in long grass, too, and can't come up where it is short.",
  },
};
/** On top of each night's own pace: as quick as it has to be, so that whoever never hides is caught clearly more often. */
export const PACE = 1.08;
export const KINDS = Object.keys(HUNTERS) as HunterKind[];

/** `sprint`, its factor and `rests`: for a fox that a player leads. */
export const FOX = { giveUp: sec(1.4), sprint: sec(1.1), dash: 1.4, rests: sec(5) } as const;
export const HERON = { stands: sec(7), gaze: sec(1.5), sees: 14, looks: sec(1.6) } as const;
export const BOAR = { sees: 7, paws: sec(0.75), dazed: sec(1.7), rests: sec(1.2) } as const;
export const GOOSE = { honks: sec(3.2), calls: 9, hunts: sec(3) } as const;
export const MOLE = { trembles: sec(1.15), up: sec(2.3), down: sec(2.6), reach: 4 } as const;
/** An alarm is forgotten after so long. */
export const ALARM = sec(4);

export const SPRINKLER = { cycle: sec(13), on: sec(4.5), reach: 1.5 } as const;
export const ROCKET = { cycle: sec(17), whistle: sec(1.1), glow: sec(2.2) } as const;

export const DRAGON = { speed: 1.15, angry: 1.75, clip: 4, least: 4, growBack: sec(2), stunned: sec(1.6) } as const; // prettier-ignore
/** Clips that a great animal takes. */
export const GREAT = 3;

export const POINTS = {
  cell: 10,
  /** Every so many cells in a row the chain grows by one. */
  link: 6,
  most: 9,
  /** Steps without mowing until the chain breaks. */
  holds: sec(1.6),
  near: 50,
  clip: 200,
  ball: 150,
  flower: -50,
  dodge: 100,
} as const;

/** What can be done to the mower. Paid with rosettes, taken back whenever one likes. */
export type Part = "engine" | "tyres" | "stone" | "silencer" | "mulcher" | "bumper";
export const PARTS: Readonly<
  Record<Part, { name: string; costs: readonly number[]; says: readonly string[] }>
> = {
  engine: {
    name: "Engine",
    costs: [4, 7, 11],
    says: ["7 % quicker in long grass", "14 % quicker in long grass", "21 % quicker in long grass"],
  },
  tyres: {
    name: "Tyres",
    costs: [4, 9],
    says: [
      "4 % quicker on short grass, stairs and wet ground slow you less",
      "8 % quicker on short grass, stairs and wet ground hardly slow you",
    ],
  },
  stone: {
    name: "Whetstone",
    costs: [5, 8, 12],
    says: ["Blades stay sharp two seconds longer", "Four seconds longer", "Six seconds longer"],
  },
  silencer: {
    name: "Silencer",
    costs: [5, 9],
    says: ["The engine is heard from a quarter less far", "The engine is heard from half as far"],
  },
  mulcher: {
    name: "Mulcher",
    costs: [5, 9],
    says: [
      "Your track smells for six seconds instead of nine",
      "Your track smells for four seconds",
    ],
  },
  bumper: {
    name: "Bumper",
    costs: [14],
    says: ["Once in every garden an animal only bumps you"],
  },
};
export const PART_NAMES = Object.keys(PARTS) as Part[];
export type Fitted = Readonly<Record<Part, number>>;
export const BARE: Fitted = { engine: 0, tyres: 0, stone: 0, silencer: 0, mulcher: 0, bumper: 0 };
export const costOf = (fitted: Fitted): number =>
  PART_NAMES.reduce((sum, p) => sum + PARTS[p].costs.slice(0, fitted[p]).reduce((a, b) => a + b, 0), 0); // prettier-ignore
