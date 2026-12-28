/** What moves in the city: its shapes, the things made of them, and the lanes they keep to. */
import type { CrowdLane, CrowdThing, Rgb } from "@vektor/engine";

/** Order of the meshes of `shapes.ts`. */
export const Shape = {
  sedan: 0,
  carFar: 1,
  bus: 2,
  lorry: 3,
  lamp: 4,
  treeNear: 5,
  treeMid: 6,
  treeFar: 7,
  conifer: 8,
  person: 9,
  train: 10,
  ferry: 11,
  tug: 12,
  sail: 13,
  ship: 14,
  bird: 15,
  wake: 16,
  crane: 17,
} as const;

const PAINT: readonly Rgb[] = [
  [0.82, 0.82, 0.8],
  [0.06, 0.06, 0.07],
  [0.45, 0.47, 0.5],
  [0.2, 0.22, 0.25],
  [0.42, 0.06, 0.05],
  [0.08, 0.14, 0.32],
  [0.55, 0.53, 0.47],
];
/** Leaves by the season are set by `seasonTints`; these are June's. */
const GREEN: readonly Rgb[] = [
  [0.2, 0.33, 0.1],
  [0.27, 0.39, 0.12],
  [0.16, 0.28, 0.11],
  [0.31, 0.4, 0.14],
];
const car = (tints: readonly Rgb[], near: number = Shape.sedan): CrowdThing => ({
  levels: [
    { shape: near, to: 420 },
    { shape: Shape.carFar, to: 2200 },
  ],
  lamp: { shape: Shape.lamp, to: 8500 },
  tints,
});
const one = (shape: number, to: number, tints: readonly Rgb[]): CrowdThing => ({
  levels: [{ shape, to }],
  tints,
});

export const Thing = {
  car: 0,
  cab: 1,
  bus: 2,
  lorry: 3,
  tree: 4,
  conifer: 5,
  person: 6,
  train: 7,
  ferry: 8,
  smallFerry: 9,
  tug: 10,
  sail: 11,
  ship: 12,
  pigeon: 13,
  gull: 14,
  parked: 15,
  wake: 16,
  crane: 17,
  stroller: 18,
} as const;

const FAR_SEEN: ReadonlySet<number> = new Set([
  Thing.ferry,
  Thing.smallFerry,
  Thing.tug,
  Thing.sail,
  Thing.ship,
  Thing.wake,
  Thing.crane,
]);

/** What looks different from city to city. */
export interface Looks {
  cab: Rgb;
  trains: readonly Rgb[];
  /** Barges of the river in place of ships of the sea. */
  barges?: boolean;
  /** Another shade for the leaves of New England. */
  leaves?: (tint: Rgb) => Rgb;
  /** Firs if left out. */
  conifers?: readonly Rgb[];
}
const NEW_YORK: Looks = { cab: [0.95, 0.68, 0.02], trains: [[0.55, 0.57, 0.6]] };

/** `near`: what is small in the picture is given up this much earlier; boats and cranes stay. */
export function things(
  leaves: readonly Rgb[] = GREEN,
  near = 1,
  looks = NEW_YORK,
): readonly CrowdThing[] {
  const all: readonly CrowdThing[] = [
    car(PAINT),
    car([looks.cab]),
    { ...car([[0.75, 0.77, 0.8]], Shape.bus), levels: [{ shape: Shape.bus, to: 2200 }] },
    {
      ...car(
        [
          [0.8, 0.8, 0.78],
          [0.3, 0.2, 0.12],
          [0.1, 0.2, 0.35],
        ],
        Shape.lorry,
      ),
      levels: [{ shape: Shape.lorry, to: 2200 }],
    },
    {
      levels: [
        { shape: Shape.treeNear, to: 260 },
        { shape: Shape.treeMid, to: 1100 },
        { shape: Shape.treeFar, to: 3600 },
      ],
      tints: looks.leaves ? leaves.map(looks.leaves) : leaves,
    },
    {
      levels: [
        { shape: Shape.conifer, to: 1100 },
        { shape: Shape.treeFar, to: 3600 },
      ],
      tints: looks.conifers ?? [[0.09, 0.19, 0.1]],
    },
    one(Shape.person, 450, [
      [0.1, 0.1, 0.12],
      [0.5, 0.1, 0.08],
      [0.12, 0.2, 0.4],
      [0.6, 0.55, 0.45],
      [0.75, 0.75, 0.75],
    ]),
    one(Shape.train, 4000, looks.trains),
    one(Shape.ferry, 14000, [[0.93, 0.36, 0.03]]),
    one(Shape.ferry, 9000, [[0.92, 0.92, 0.9]]),
    one(Shape.tug, 9000, [[0.45, 0.08, 0.05]]),
    one(Shape.sail, 6000, [[0.95, 0.95, 0.92]]),
    one(Shape.ship, 20000, [
      [0.35, 0.05, 0.04],
      [0.04, 0.08, 0.16],
      [0.05, 0.05, 0.05],
    ]),
    one(Shape.bird, 500, [
      [0.25, 0.27, 0.31],
      [0.42, 0.43, 0.45],
    ]),
    one(Shape.bird, 900, [[0.9, 0.9, 0.88]]),
    { levels: car(PAINT).levels, tints: PAINT },
    one(Shape.wake, 7000, [[1, 1, 1]]),
    one(Shape.crane, 12000, [
      [0.1, 0.25, 0.5],
      [0.8, 0.82, 0.8],
      [0.55, 0.12, 0.08],
    ]),
    one(Shape.person, 450, [
      [0.55, 0.12, 0.1],
      [0.15, 0.25, 0.5],
      [0.75, 0.72, 0.65],
    ]),
  ];
  if (near === 1) return all;
  return all.map((thing, i) =>
    FAR_SEEN.has(i)
      ? thing
      : {
          ...thing,
          levels: thing.levels.map((level) => ({ ...level, to: level.to * near })),
          ...(thing.lamp && { lamp: { ...thing.lamp, to: thing.lamp.to * near } }),
        },
  );
}

export const Lane = {
  motorway: 0,
  avenue: 1,
  street: 2,
  small: 3,
  train: 4,
  walk: 5,
  ferry: 6,
  smallFerry: 7,
  tug: 8,
  sail: 9,
  ship: 10,
  ferryWake: 11,
  smallFerryWake: 12,
  tugWake: 13,
  shipWake: 14,
} as const;

/** A boat's `gap` is the length of its route over the number of boats: see `boats.ts`. */
export const LANES: readonly CrowdLane[] = [
  lane(22, 34, 0.6, 0, [Thing.car, 0.78], [Thing.lorry, 0.16], [Thing.cab, 0.06]),
  lane(
    11,
    14,
    0.6,
    0.85,
    [Thing.car, 0.55],
    [Thing.cab, 0.33],
    [Thing.bus, 0.06],
    [Thing.lorry, 0.06],
  ),
  lane(8, 19, 0.45, 0.8, [Thing.car, 0.72], [Thing.cab, 0.22], [Thing.lorry, 0.06]),
  lane(6, 40, 0.35, 0, [Thing.car, 0.95], [Thing.lorry, 0.05]),
  // Eight cars a train, about one every kilometre.
  { ...lane(14, 19, 0.2, 0, [Thing.train, 1]), row: 8 },
  lane(1.2, 3.2, 0.55, 0, [Thing.person, 1]),
  lane(8, 2600, 1, 0, [Thing.ferry, 1]),
  lane(7, 2200, 1, 0, [Thing.smallFerry, 1]),
  lane(3, 3100, 1, 0, [Thing.tug, 1]),
  lane(2.5, 420, 0.7, 0, [Thing.sail, 1]),
  lane(5, 3900, 1, 0, [Thing.ship, 1]),
  // Wakes run under their boats: the same speed, gap and share of places.
  lane(8, 2600, 1, 0, [Thing.wake, 1]),
  lane(7, 2200, 1, 0, [Thing.wake, 1]),
  lane(3, 3100, 1, 0, [Thing.wake, 1]),
  lane(5, 3900, 1, 0, [Thing.wake, 1]),
];

function lane(
  speed: number,
  gap: number,
  density: number,
  stop: number,
  ...shares: readonly (readonly [number, number])[]
): CrowdLane {
  return { speed, gap, density, stop, things: shares.map(([thing, share]) => ({ thing, share })) };
}
