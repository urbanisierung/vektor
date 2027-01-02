/** All numbers that one turns to balance the game, and what the boats, tubs and twists are. Metres and seconds; a boat is some 2.6 m long. */
import type { TubShape } from "./tub";

export const HZ = 60;
export const DT = 1 / HZ;

export const FALL = 15;
/** How high the middle of a hull floats, and rides over a wall. */
export const RIDE = 0.45;
/** Half sizes of every hull as the ball feels it: length, height, width. */
export const HULL = [1.45, 0.55, 0.78] as const;
export const BOAT = {
  /** Metres a second by the clockwork alone, with foam, and at all. */
  drive: 15,
  boost: 24,
  most: 28,
  reverse: 8.5,
  gain: 17,
  brake: 30,
  foamGain: 21,
  turn: 2.9,
  grip: 5.2,
  skidGrip: 1.1,
  hop: 7.6,
  /** Ticks for which holding on makes a hop higher, and by how much. */
  hold: 12,
  holdGain: 20,
  whirl: 7.5,
  whirlTicks: 28,
  dive: 13,
  thumpRest: 64,
  /** Foam a second. */
  burns: 31,
} as const;
export const BALL = {
  radius: 1.4,
  fall: 10.5,
  /** Against that of a boat, 1. */
  weight: 0.16,
  most: 36,
} as const;

export type BoatName = "tug" | "duck" | "wheel" | "sub" | "sponge" | "zip" | "nut" | "dish";
export interface BoatKind {
  name: string;
  says: string;
  /** Times the common numbers: pushes harder, is faster, gets going sooner, turns tighter, hops higher, thumps bigger waves, holds more foam. */
  push: number;
  speed: number;
  gain: number;
  turn: number;
  hop: number;
  thump: number;
  foam: number;
  /** Added to the way up in which the ball leaves the bow. */
  lift: number;
}
export const BOATS: Readonly<Record<BoatName, BoatKind>> = {
  tug: { name: "Bollard", says: "A tug. What it pushes stays pushed.", push: 1.14, speed: 0.96, gain: 1, turn: 0.96, hop: 0.97, thump: 1.06, foam: 1, lift: 0 }, // prettier-ignore
  duck: { name: "Mallard Twin", says: "Two hulls and a bill that scoops the ball up.", push: 0.98, speed: 1, gain: 1, turn: 1, hop: 1.02, thump: 0.96, foam: 1, lift: 0.14 }, // prettier-ignore
  wheel: { name: "Dolly Paddle", says: "A paddle steamer. Turns on a teaspoon.", push: 1.04, speed: 0.95, gain: 1.04, turn: 1.16, hop: 0.98, thump: 1.04, foam: 1, lift: 0 }, // prettier-ignore
  sub: { name: "Periscoop", says: "A submarine. Its thumps are felt at the far end.", push: 1.03, speed: 0.98, gain: 0.96, turn: 0.98, hop: 0.96, thump: 1.24, foam: 1.05, lift: 0.03 }, // prettier-ignore
  sponge: { name: "Squidge", says: "A sponge on a cushion of air. Soaks up foam, hops like a flea.", push: 0.9, speed: 0.99, gain: 1, turn: 1.02, hop: 1.14, thump: 0.92, foam: 1.25, lift: 0.04 }, // prettier-ignore
  zip: { name: "Tin Zipper", says: "A racing boat of tin. Light, and gone.", push: 0.93, speed: 1.07, gain: 1.1, turn: 0.98, hop: 1, thump: 0.9, foam: 0.95, lift: 0 }, // prettier-ignore
  nut: { name: "Walnut", says: "Half a shell with a sail. Small, but always there.", push: 0.92, speed: 1.02, gain: 1.12, turn: 1.12, hop: 1.06, thump: 0.86, foam: 1, lift: 0.04 }, // prettier-ignore
  dish: { name: "Lady Lather", says: "A soap dish with a crew. Its foam goes a long way.", push: 1.02, speed: 0.98, gain: 0.98, turn: 1, hop: 0.98, thump: 1, foam: 1.35, lift: 0.02 }, // prettier-ignore
};
export const BOAT_NAMES = Object.keys(BOATS) as BoatName[];

export type TubName = "rolltop" | "boiler" | "hotel" | "sink" | "pond";
export type Weather = "tap" | "boil" | "jets" | "drip" | "gust";
export interface Tub {
  name: string;
  says: string;
  shape: TubShape;
  weather: Weather;
  /** Ticks from one to the next, and how long one lasts. */
  every: readonly [number, number];
  lasts: number;
  /** What the water swallows of a wave, a second. */
  calm: number;
}
export const TUBS: Readonly<Record<TubName, Tub>> = {
  rolltop: {
    name: "The Roll-Top",
    says: "White enamel, morning sun. Now and then somebody turns on the tap.",
    shape: { long: 24, wide: 15.5, corner: 9.5, curve: 5.8, deep: 1.4, rim: 6.4, top: 15 },
    weather: "tap",
    every: [1300, 1900],
    lasts: 300,
    calm: 0.5,
  },
  boiler: {
    name: "The Copper",
    says: "A wash boiler over the fire. It bubbles, and where it bubbles things fly.",
    shape: { long: 23, wide: 17, corner: 14.5, curve: 6.4, deep: 1.4, rim: 6.4, top: 15 },
    weather: "boil",
    every: [420, 760],
    lasts: 90,
    calm: 0.55,
  },
  hotel: {
    name: "Hotel Neon",
    says: "Tiles, night, rain on the glass. Its jets drive the water round and round.",
    shape: { long: 26, wide: 15, corner: 7, curve: 5.2, deep: 1.4, rim: 6, top: 15 },
    weather: "jets",
    every: [900, 1300],
    lasts: 480,
    calm: 0.5,
  },
  sink: {
    name: "The Sink",
    says: "Steel and dirty dishes. The tap drips, and a drop is as big as you.",
    shape: { long: 21.5, wide: 14.5, corner: 6.6, curve: 5, deep: 1.4, rim: 6.6, top: 14.5 },
    weather: "drip",
    every: [360, 620],
    lasts: 80,
    calm: 0.42,
  },
  pond: {
    name: "The Lily Pond",
    says: "Mossy stone under an open sky. The gusts take the ball along.",
    shape: { long: 25, wide: 17.5, corner: 16, curve: 7, deep: 1.4, rim: 5.4, top: 16 },
    weather: "gust",
    every: [800, 1300],
    lasts: 330,
    calm: 0.6,
  },
};
export const TUB_NAMES = Object.keys(TUBS) as TubName[];

export type Twist = "none" | "two" | "soap" | "plug" | "suds" | "storm" | "giant";
export const TWISTS: Readonly<Record<Twist, { name: string; says: string }>> = {
  none: { name: "As always", says: "One ball, two goals." },
  two: { name: "Two balls", says: "Two balls at once. Both count." },
  soap: {
    name: "Soap ball",
    says: "A ball of soap. It gets smaller and quicker until somebody scores.",
  },
  plug: {
    name: "Plug out",
    says: "Somebody pulls the plug. What goes down in the middle comes back from above.",
  },
  suds: { name: "Bubble bath", says: "Foam without end. Nobody comes down." },
  storm: { name: "Rough water", says: "Whatever this tub does, it does three times as often." },
  giant: { name: "Giant ball", says: "It hardly fits the goal, and it takes its time." },
};
export const TWIST_NAMES = Object.keys(TWISTS) as Twist[];

/** Four kinds of computer player. */
export interface Skill {
  name: string;
  says: string;
  /** Ticks between two looks at the ball. */
  look: number;
  /** Of the ways to go at a ball that it knows, how many it thinks of. */
  plans: number;
  /** Radians by which it aims wrong, at most. */
  miss: number;
  /** Share of full speed. */
  pace: number;
  /** 0..1: how readily it uses foam, thumps, hops and flies. */
  foam: number;
  thump: number;
  hop: number;
  air: number;
  /** 0..1: how well it keeps its place while a friend attacks. */
  place: number;
}
export const SKILLS: readonly Skill[] = [
  { name: "Splashing", says: "They are here for the bath.", look: 40, plans: 2, miss: 0.6, pace: 0.52, foam: 0.05, thump: 0.12, hop: 0.2, air: 0, place: 0.35 }, // prettier-ignore
  { name: "Paddling", says: "They know where your goal is.", look: 26, plans: 4, miss: 0.4, pace: 0.68, foam: 0.2, thump: 0.4, hop: 0.55, air: 0.15, place: 0.65 }, // prettier-ignore
  { name: "Thumping", says: "They make waves, and they jump from them.", look: 14, plans: 10, miss: 0.22, pace: 0.84, foam: 0.5, thump: 0.7, hop: 0.8, air: 0.5, place: 0.85 }, // prettier-ignore
  { name: "Roaring", says: "They meet the ball where you cannot see it yet.", look: 8, plans: 26, miss: 0.02, pace: 1, foam: 1, thump: 1, hop: 1, air: 1, place: 1 }, // prettier-ignore
];
