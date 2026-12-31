/** Everything that can be tuned. Metres, ticks of 1/60 s. */

export const HZ = 60;
/** The half minute that comes again and again. */
export const LOOP = 1800;
export const LOOPS = 8;
/** Radius of the clock face, of the flame's stand, and where foes come in. */
export const ARENA = 11;
export const STAND = 1.05;
export const EDGE = 13.4;
export const SPRINGS = 3;
export const FLAME = 100;

export const WALK = 5.4 / HZ;
export const DASH = { speed: 17 / HZ, ticks: 11, safe: 16, rest: 84 } as const;
/** After a bite nobody bites the living one for so long. */
export const SPARED = 78;
/** The big hand goes round once a loop. Who it brushes is wound up. */
export const HAND = { reach: 10.2, width: 0.75, wound: 150, faster: 2 } as const;
/** Within this ring one is dazzled by the flame and hits less hard: whoever stays at home does not hold the night. */
export const GLARE = { radius: 3, force: 0.4 } as const;
/** How near one must come to one who fell. */
export const RESCUE = 1.5;

export const WEAPONS = [
  "needle",
  "pendulum",
  "bell",
  "spark",
  "mortar",
  "winter",
  "trap",
  "thread",
  "lantern",
  "music",
] as const;
export type Weapon = (typeof WEAPONS)[number];

export interface Arm {
  name: string;
  says: string;
  /** What it hits with, how often, how far. */
  harm: number;
  every: number;
  reach: number;
  /** Radius of what it does around the place that it hits. */
  area: number;
}
export const ARMS: Readonly<Record<Weapon, Arm>> = {
  needle: { name: "Needles", says: "Quick shots at whoever is nearest.", harm: 7, every: 13, reach: 4.3, area: 0 }, // prettier-ignore
  pendulum: { name: "Pendulum", says: "Swings around you and throws them back.", harm: 34, every: 42, reach: 2.6, area: 2.6 }, // prettier-ignore
  bell: { name: "Bell", says: "A ring that hurts a little and slows a lot.", harm: 15, every: 62, reach: 3.3, area: 3.3 }, // prettier-ignore
  spark: { name: "Spark", says: "Jumps from one to the next, four in all.", harm: 13, every: 36, reach: 3.9, area: 2.3 }, // prettier-ignore
  mortar: { name: "Clock weight", says: "Falls far away, where they are thickest.", harm: 32, every: 86, reach: 6.4, area: 1.8 }, // prettier-ignore
  winter: { name: "Winter key", says: "A cold breath ahead. Chills all that it meets.", harm: 5, every: 10, reach: 3.7, area: 0 }, // prettier-ignore
  trap: { name: "Spring traps", says: "Left where you walk. They wait.", harm: 60, every: 44, reach: 0.9, area: 1.7 }, // prettier-ignore
  thread: { name: "Thread", says: "Taut between you and the self nearest to you. It cuts.", harm: 14, every: 6, reach: 8, area: 0.6 }, // prettier-ignore
  lantern: { name: "Lens", says: "One steady ray, hotter the longer it stays on one.", harm: 1.8, every: 4, reach: 4.6, area: 0 }, // prettier-ignore
  music: { name: "Music box", says: "All selves near you work faster. Its notes seek.", harm: 13, every: 32, reach: 4.4, area: 3.2 }, // prettier-ignore
};
export const TUNE = 1.35;
export const TRAPS = 7;
export const TRAP_LIFE = 1200;
export const CHILL = 80;

export const KINDS = [
  "moth",
  "beetle",
  "wasp",
  "spider",
  "mother",
  "stag",
  "louse",
  "queen",
  "midnight",
] as const;
export type Kind = (typeof KINDS)[number];
export interface Foe {
  name: string;
  many: string;
  says: string;
  life: number;
  speed: number;
  size: number;
  /** What it takes from the flame when it gets there. */
  bite: number;
  /** What a party pays for it, and from which loop on it comes. */
  price: number;
  from: number;
}
export const FOES: Readonly<Record<Kind, Foe>> = {
  moth: { name: "moth", many: "moths", says: "Flies straight into the flame.", life: 14, speed: 2.1 / HZ, size: 0.34, bite: 7, price: 1, from: 0 }, // prettier-ignore
  beetle: { name: "beetle", many: "beetles", says: "Slow, and hard to stop.", life: 85, speed: 1.05 / HZ, size: 0.62, bite: 24, price: 4, from: 1 }, // prettier-ignore
  wasp: { name: "wasp", many: "wasps", says: "Wants you, not the flame.", life: 18, speed: 3.3 / HZ, size: 0.34, bite: 4, price: 1.8, from: 2 }, // prettier-ignore
  louse: { name: "woodlouse", many: "woodlice", says: "Armoured in front. Hit it from the side.", life: 48, speed: 1.35 / HZ, size: 0.52, bite: 14, price: 3, from: 2 }, // prettier-ignore
  spider: { name: "spider", many: "spiders", says: "Stops halfway and spits at the flame.", life: 34, speed: 1.7 / HZ, size: 0.44, bite: 9, price: 3, from: 3 }, // prettier-ignore
  mother: { name: "moth mother", many: "moth mothers", says: "Bursts into four moths.", life: 44, speed: 1.4 / HZ, size: 0.56, bite: 16, price: 4.5, from: 4 }, // prettier-ignore
  stag: { name: "stag beetle", many: "stag beetles", says: "Takes aim at you, then charges.", life: 70, speed: 1.6 / HZ, size: 0.6, bite: 18, price: 5, from: 5 }, // prettier-ignore
  queen: { name: "the Moth Queen", many: "Moth Queens", says: "Circles, and sends her children.", life: 820, speed: 1.0 / HZ, size: 1.15, bite: 45, price: 0, from: 99 }, // prettier-ignore
  midnight: { name: "Midnight", many: "Midnights", says: "Walks slowly. Do not stand near when it strikes.", life: 2400, speed: 0.62 / HZ, size: 1.7, bite: 100, price: 0, from: 99 }, // prettier-ignore
};
/** What a party may spend, by loop. */
export const PURSE = [14, 23, 31, 26, 48, 60, 72, 60] as const;

export const GEARS = {
  mainspring: { name: "Mainspring", says: "All selves work 15% faster." },
  whetstone: { name: "Whetstone", says: "All selves hit 20% harder." },
  longhand: { name: "Long hand", says: "Everything reaches 20% further." },
  ruby: { name: "Ruby bearing", says: "One heart more in every loop." },
  wick: { name: "Thicker wick", says: "The flame bears 40 more." },
  oil: { name: "Fine oil", says: "You walk 12% faster and dash sooner." },
  coldsteel: { name: "Cold steel", says: "The chilled take half as much again." },
  shatter: { name: "Shatter", says: "The chilled burst when they fall, and chill others." },
  echo: { name: "Echo", says: "Your earlier selves hit 25% harder." },
  lonehand: { name: "Lone hand", says: "The self you play hits 80% harder." },
  company: { name: "Good company", says: "8% harder for every other self within three steps." },
  thorns: { name: "Hot glass", says: "The flame burns all around it when it is bitten." },
  blade: { name: "Sharp heels", says: "Your dash cuts, in every loop to come." },
  dusk: { name: "Early shift", says: "The first eight seconds: everyone twice as fast." },
  dawn: { name: "Late shift", says: "The last eight seconds: everyone twice as fast." },
  splinter: { name: "Splinters", says: "Every fallen foe throws three splinters." },
  copper: { name: "Copper", says: "Spark, thread and lens hit 45% harder." },
  brass: { name: "Brass", says: "Bell, pendulum and music box: 45% harder, wider." },
  powder: { name: "Powder", says: "Clock weights and traps: 45% harder, wider." },
  steel: { name: "Blued steel", says: "Needles and winter key hit 45% harder." },
  patience: { name: "Patience", says: "Who stands still for a second hits 45% harder." },
  handshake: { name: "Handshake", says: "What the big hand winds up stays so twice as long." },
} as const;
export type Gear = keyof typeof GEARS;
export const GEAR_NAMES = Object.keys(GEARS) as Gear[];

export interface Keeper {
  name: string;
  says: string;
  hearts: number;
  /** Factors. */
  walk: number;
  rest: number;
  living: number;
  shades: number;
  flame: number;
}
export const KEEPERS = {
  ines: { name: "Ines", says: "Has kept this clock for years. Good at everything.", hearts: 3, walk: 1, rest: 1, living: 1, shades: 1, flame: 1 }, // prettier-ignore
  bram: { name: "Bram", says: "Slow, with five hearts and a flame that bears more.", hearts: 5, walk: 0.86, rest: 1.2, living: 1, shades: 1, flame: 1.3 }, // prettier-ignore
  odile: { name: "Odile", says: "Two hearts. Quick, and dashes twice as often.", hearts: 2, walk: 1.16, rest: 0.5, living: 1.15, shades: 1, flame: 1 }, // prettier-ignore
  tock: { name: "Tock", says: "Clockwork. Weak alone, but its earlier selves hit a third harder.", hearts: 3, walk: 1, rest: 1, living: 0.7, shades: 1.33, flame: 1 }, // prettier-ignore
} as const satisfies Record<string, Keeper>;
export type KeeperName = keyof typeof KEEPERS;

/** The hours one can play, I to XII: each one keeps what the ones before it brought. */
export const HOURS = 12;
export const HARDER: readonly string[] = [
  "As the clock was made.",
  "Foes bear more.",
  "Foes are faster.",
  "Parties are larger.",
  "One spring less.",
  "Foes bear more still.",
  "The flame is smaller.",
  "Parties are larger still.",
  "Foes are faster still.",
  "Two hours open in the last loop.",
  "Another spring less.",
  "The Queen comes with Midnight.",
];
export interface Rules {
  life: number;
  speed: number;
  purse: number;
  springs: number;
  flame: number;
  twice: boolean;
  both: boolean;
}
export const rulesOf = (hour: number): Rules => ({
  life: 1 + (hour >= 2 ? 0.15 : 0) + (hour >= 6 ? 0.2 : 0) + (hour >= 11 ? 0.1 : 0),
  speed: 1 + (hour >= 3 ? 0.08 : 0) + (hour >= 9 ? 0.08 : 0),
  purse: 1 + (hour >= 4 ? 0.15 : 0) + (hour >= 8 ? 0.15 : 0),
  springs: SPRINGS - (hour >= 5 ? 1 : 0) - (hour >= 11 ? 1 : 0),
  flame: hour >= 7 ? 0.8 : 1,
  twice: hour >= 10,
  both: hour >= 12,
});
