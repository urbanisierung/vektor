/** What moves or breaks: halves of the front wing with their flaps, the rear flap. */
import { type P2, Shape } from "@vektor/shell/shape";
import { inside, ISLAND } from "./atlas";
import { type Level, plate, REAR, soften, type Stuffs, stuffs, wing } from "./body";
import { GROUND } from "./skin";

const HALF = 0.9;
/** The flaps turn about this line across the car: y, z. Added to what they are built with. */
export const FLAP = {
  front: [0.165 + GROUND, -2.41],
  rear: [REAR.flap.y + 0.045 + GROUND, REAR.flap.z + 0.11],
} as const;
/** How far they turn from closed to open. */
export const OPEN = { front: -0.3, rear: -0.62 } as const;

const share = (n: number, from: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => from + ((1 - from) * i) / n);
/** 0 in the middle of the car, 1 at the end plate. */
const height = (a: number): number =>
  0.112 - 0.03 * Math.sin(Math.min(1, a * 1.25) * Math.PI) + 0.03 * a ** 3;
const steps = [12, 5, 1];
const around = [8, 5, 3];

/** One half of the main plane with its end plate. `side` 1: right. */
export function frontHalf(side: number, level: Level): Stuffs {
  const s = stuffs();
  const span = share(steps[level]!, 0);
  const at = (a: number) => ({
    x: side * a * HALF,
    y: height(a) + GROUND,
    z: -2.735 + 0.12 * a * a,
    chord: 0.24 - 0.05 * a,
    tilt: 0.05 + 0.05 * a,
  });
  const uv = (across: number, along: number): P2 =>
    inside(
      ISLAND.frontWing,
      0.5 + 0.5 * side * (side > 0 ? across : 1 - across),
      along * 0.42,
    ) as P2;
  wing(
    s.paint,
    { span: side > 0 ? span : span.toReversed(), at, thick: 0.09, camber: 0.05 },
    around[level]!,
    uv,
  );
  const [z0, z1, h0, h1] = [-2.7, -2.18, 0.05, 0.36];
  const outline = soften(
    [
      [-2.66, 0.075],
      [-2.62, 0.17],
      [-2.36, 0.33],
      [-2.2, 0.335],
      [-2.215, 0.2],
      [-2.19, 0.06],
    ],
    0.05,
    level === 2 ? 1 : level ? 2 : 5,
  );
  // It turns the air out around the tyre.
  const x = (z: number, h: number): number =>
    side * (HALF - 0.004 + 0.02 * Math.max(0, z + 2.45) * 4 * (h - 0.05) * 3);
  plate(s.paint, outline, x, 0.011, (z, h, d) => {
    const a = (z - z0) / (z1 - z0);
    return inside(ISLAND.frontPlate, d > 0 ? 1 - a : a, (h1 - h) / (h1 - h0)) as P2;
  });
  if (level < 2) {
    s.carbon.box([side * (HALF - 0.05), 0.062 + GROUND, -2.41], [0.09, 0.008, 0.42]);
    s.carbon.box([side * (HALF + 0.02), 0.1 + GROUND, -2.3], [0.045, 0.006, 0.17]);
  }
  if (level === 0)
    for (const a of [0.34, 0.66])
      plate(
        s.carbon,
        [
          [-2.52, 0.1],
          [-2.5, 0.15],
          [-2.33, 0.25],
          [-2.28, 0.23],
          [-2.44, 0.12],
        ],
        () => side * a * HALF,
        0.005,
        () => [0, 0],
      );
  return s;
}

/** The two flaps of one half, measured from their axis `FLAP.front`. */
export function frontFlaps(side: number, level: Level): Shape {
  const s = new Shape([1, 1]);
  const [ay, az] = FLAP.front;
  const from = 0.135 / HALF;
  const outer = 0.965;
  for (const [k, z, up, chord, tilt] of [
    [0, -2.515, 0.045, 0.15, 0.34],
    [1, -2.392, 0.1, 0.128, 0.56],
  ] as const) {
    const all = share(steps[level]!, from).map((a) => Math.min(a, outer));
    const span = side > 0 ? all : all.toReversed();
    wing(
      s,
      {
        span,
        at: (a) => {
          // Lower beside the nose and at the plate, highest in the middle.
          const load =
            0.62 +
            0.38 *
              Math.sin(Math.min(1, Math.max(0, (a - from) / (1 - from)) * 1.15) * Math.PI * 0.86);
          return {
            x: side * a * HALF,
            y: height(a) + up * (0.72 + 0.28 * load) + GROUND - ay,
            z: z + 0.105 * a * a - az,
            chord: chord * (0.86 + 0.14 * load),
            tilt: tilt * load,
          };
        },
        thick: 0.075,
        camber: 0.075,
      },
      around[level]!,
      (across, along) => {
        const a = span[0]! + across * (span.at(-1)! - span[0]!);
        return inside(ISLAND.frontWing, 0.5 + 0.5 * side * a, 0.42 + 0.29 * (k + along)) as P2;
      },
    );
  }
  return s;
}

/** The two upper elements of the rear wing, about `FLAP.rear`. */
export function rearFlap(level: Level): Shape {
  const s = new Shape([1, 1]);
  const [ay, az] = FLAP.rear;
  const n = [6, 2, 1][level]!;
  const span = Array.from({ length: n + 1 }, (_, i) => -1 + (2 * i) / n);
  for (const [k, z, y, chord, tilt] of [
    [0, REAR.z + 0.205, 0.818, 0.12, 0.42],
    [1, REAR.z + 0.295, 0.866, 0.085, 0.74],
  ] as const)
    wing(
      s,
      {
        span,
        at: (a) => ({ x: a * (REAR.half - 0.003), y: y + GROUND - ay, z: z - az, chord, tilt }),
        thick: 0.09,
        camber: 0.08,
      },
      around[level]!,
      (across, along) => inside(ISLAND.rearWing, across, (k + along) / 2) as P2,
    );
  return s;
}

/** Pieces that fly when a front wing breaks, and lie on the road. */
export function shards(): Shape[] {
  return [0, 1, 2].map((k) => {
    const s = new Shape([1, 1]);
    const outline: P2[] = [
      [-0.13, -0.05 - 0.02 * k],
      [0.04, -0.07],
      [0.15 - 0.03 * k, 0.01],
      [0.02, 0.06 + 0.02 * k],
      [-0.09, 0.03],
    ];
    s.plate(
      outline.map(([a, b]): P2 => [a * (1 - 0.22 * k), b * (1 - 0.15 * k)]),
      [],
      [0, 0, 0],
      [1, 0, 0],
      [0, 0, 1],
      0.006,
    );
    return s;
  });
}
