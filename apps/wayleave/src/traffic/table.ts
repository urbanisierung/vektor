/** What moves in the streets: the things made of `Shape`s, and the lanes they keep to, in steps of speed and crowd. */
import type { CrowdLane, CrowdThing, Rgb } from "@vektor/engine";
import { Shape } from "./shapes";

/** As on Europe's streets: grey, white, black, a dark blue and one red. Eight, which is all the engine takes. */
const PAINT: readonly Rgb[] = [
  [0.76, 0.76, 0.75],
  [0.55, 0.56, 0.57],
  [0.022, 0.023, 0.025],
  [0.045, 0.047, 0.05],
  [0.13, 0.135, 0.145],
  [0.3, 0.31, 0.32],
  [0.03, 0.05, 0.12],
  [0.17, 0.025, 0.025],
];
const CLOTHES: readonly Rgb[] = [
  [0.1, 0.11, 0.14],
  [0.52, 0.13, 0.1],
  [0.14, 0.22, 0.42],
  [0.66, 0.6, 0.5],
  [0.78, 0.78, 0.76],
  [0.24, 0.34, 0.24],
  [0.72, 0.5, 0.16],
];
const WHITE: readonly Rgb[] = [[0.9, 0.9, 0.9]];
const lamp = { shape: Shape.lamp, to: 5000 };

const car = (shape: number, tints = PAINT): CrowdThing => ({
  levels: [
    { shape, to: 170 },
    { shape: Shape.carMid, to: 620 },
    { shape: Shape.carFar, to: 2400 },
  ],
  lamp,
  tints,
});
const long = (shape: number, tints: readonly Rgb[]): CrowdThing => ({
  levels: [
    { shape, to: 520 },
    { shape: Shape.longFar, to: 2600 },
  ],
  lamp,
  tints,
});
const van = (tints: readonly Rgb[]): CrowdThing => ({
  levels: [
    { shape: Shape.van, to: 300 },
    { shape: Shape.vanFar, to: 2400 },
  ],
  lamp,
  tints,
});
const walker = (shape: number): CrowdThing => ({
  levels: [
    { shape, to: 130 },
    { shape: Shape.walkerFar, to: 480 },
  ],
  tints: CLOTHES,
});
const near = (shape: number, to: number, tints: readonly Rgb[] = CLOTHES): CrowdThing => ({
  levels: [{ shape, to }],
  tints,
});
const parked = (thing: CrowdThing): CrowdThing => ({ levels: thing.levels, tints: thing.tints });

export const BUS: Rgb = [0.72, 0.12, 0.09];
export const TRAM: Rgb = [0.78, 0.7, 0.5];

const KINDS = {
  hatch: car(Shape.hatch),
  estate: car(Shape.estate),
  suv: car(Shape.suv),
  van: van([
    [0.88, 0.88, 0.86],
    [0.2, 0.3, 0.5],
    [0.8, 0.62, 0.1],
  ]),
  truck: long(Shape.truck, [
    [0.75, 0.2, 0.1],
    [0.15, 0.3, 0.5],
    [0.3, 0.42, 0.3],
  ]),
  lorry: long(Shape.lorry, [
    [0.6, 0.12, 0.1],
    [0.12, 0.2, 0.36],
    [0.8, 0.8, 0.78],
  ]),
  walkerA: walker(Shape.walkerA),
  walkerB: walker(Shape.walkerB),
  child: walker(Shape.child),
  dogWalker: near(Shape.dogWalker, 320),
  cyclist: near(Shape.cyclist, 420),
  sitter: near(Shape.sitter, 260),
  parkedHatch: parked(car(Shape.hatch)),
  parkedEstate: parked(car(Shape.estate)),
  parkedSuv: parked(car(Shape.suv)),
  parkedVan: parked(van(WHITE)),
  shelter: near(Shape.shelter, 700, [BUS]),
  // In the order of `VehicleKind`.
  bus: long(Shape.bus, [BUS]),
  tramHead: long(Shape.tramHead, [TRAM]),
  fire: long(Shape.fireEngine, [[0.7, 0.03, 0.02]]),
  ambulance: long(Shape.ambulance, WHITE),
  police: long(Shape.police, WHITE),
  refuse: long(Shape.refuse, [[0.85, 0.42, 0.05]]),
  plough: long(Shape.plough, [[0.9, 0.4, 0.04]]),
  tram: parked(long(Shape.tram, [TRAM])),
} satisfies Record<string, CrowdThing>;

type Name = keyof typeof KINDS;
const NAMES = Object.keys(KINDS) as Name[];
/** Numbers of the things. */
export const Thing = Object.fromEntries(NAMES.map((name, i) => [name, i])) as Record<Name, number>;
export const THINGS: readonly CrowdThing[] = NAMES.map((name) => KINDS[name]);

/** On small devices everything turns simple nearer by: the picture is smaller, and so is its budget of triangles. */
export const thingsFor = (lean: boolean): readonly CrowdThing[] =>
  lean
    ? THINGS.map((thing) => ({
        ...thing,
        levels: thing.levels.map(({ shape, to }) => ({ shape, to: to * (to < 200 ? 0.42 : 0.55) })),
      }))
    : THINGS;

/** Metres a second, share of places taken, and whether many of them are lorries: every mix is a lane of its own. */
export const SPEEDS = [1.4, 2.6, 4.2, 6.5, 9, 11.5, 14, 20, 27] as const;
export const FILLS = [0, 0.05, 0.12, 0.24, 0.42, 0.66, 0.96] as const;
/** Bunches at crossings: none on fast roads. */
const stopAt = (speed: number): number => (speed > 15 ? 0 : speed < 3 ? 0.3 : 0.48);
/** From one place to the next: with room for a car even where they bunch up. */
export const gapAt = (speed: number): number =>
  Math.max(6.5 + 0.8 * speed, 5.7 / (1 - 0.94 * stopAt(speed)));

type Share = readonly [Name, number];
const lane = (
  speed: number,
  gap: number,
  density: number,
  stop: number,
  shares: readonly Share[],
): CrowdLane => ({
  speed,
  gap,
  density,
  stop,
  things: shares.map(([name, share]) => ({ thing: Thing[name], share })),
});
const CARS: readonly (readonly Share[])[] = [
  [
    ["hatch", 0.4],
    ["estate", 0.3],
    ["suv", 0.22],
    ["van", 0.08],
  ],
  [
    ["estate", 0.45],
    ["van", 0.2],
    ["truck", 0.35],
  ],
  // On fast roads there is room for long ones.
  [
    ["estate", 0.4],
    ["suv", 0.2],
    ["truck", 0.12],
    ["lorry", 0.28],
  ],
];
const MIXES = 2;
const FEET: readonly Share[] = [
  ["walkerA", 0.42],
  ["walkerB", 0.42],
  ["child", 0.1],
  ["dogWalker", 0.06],
];
export const WALKS = [0, 0.06, 0.16, 0.34, 0.6] as const;
export const RIDES = [0, 0.08, 0.2, 0.42] as const;

export const LANES: readonly CrowdLane[] = [
  ...SPEEDS.flatMap((speed) =>
    FILLS.slice(1).flatMap((fill) =>
      Array.from({ length: MIXES }, (_, mix) =>
        lane(speed, gapAt(speed), fill, stopAt(speed), CARS[mix && speed > 13 ? 2 : mix]!),
      ),
    ),
  ),
  ...WALKS.slice(1).map((fill) => lane(1.35, 3.1, fill, 0, FEET)),
  ...RIDES.slice(1).map((fill) => lane(4.4, 9, fill, 0.2, [["cyclist", 1]])),
];
const FILLED = FILLS.length - 1;
/** The number of a lane of cars; `fill` from 1. */
export const carLane = (speed: number, fill: number, lorries: boolean): number =>
  (speed * FILLED + fill - 1) * MIXES + Number(lorries);
const FIRST_WALK = SPEEDS.length * FILLED * MIXES;
export const walkLane = (fill: number): number => FIRST_WALK + fill - 1;
export const rideLane = (fill: number): number => FIRST_WALK + WALKS.length - 1 + fill - 1;

/** The step nearest to a value, or the one there was if the value is not clearly nearer to another. `before` -1: none. */
export function step(steps: readonly number[], value: number, before: number): number {
  let best = 0;
  for (let i = 1; i < steps.length; i++)
    if (Math.abs(steps[i]! - value) < Math.abs(steps[best]! - value)) best = i;
  if (before < 0 || best === before) return best;
  const [a, b] = [Math.abs(steps[best]! - value), Math.abs(steps[before]! - value)];
  return a < 0.7 * b ? best : before;
}

const LONG: Partial<Record<Name, number>> = {
  hatch: 4.1,
  estate: 4.7,
  suv: 4.6,
  van: 5.6,
  truck: 8,
  lorry: 16,
};
/** One of the cars of a road, by chance `u` 0..1: its thing and its metres. */
export function drawn(u: number, lorries: boolean, speed: number): [thing: number, long: number] {
  const mix = CARS[lorries ? (speed > 13 ? 2 : 1) : 0]!;
  let left = u;
  const [name] = mix.find(([, share]) => (left -= share) <= 0) ?? mix[0]!;
  return [Thing[name], LONG[name]!];
}
