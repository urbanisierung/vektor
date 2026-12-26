/** The driver: helmet, shoulders, arms, hands on the wheel; and the steering wheel itself. */
import type { V3 } from "@vektor/shell";
import { type P2, Shape } from "@vektor/shell/shape";
import { inside, ISLAND } from "./atlas";
import { type Level, SIDES, sheet, tube } from "./body";
import { GROUND } from "./skin";

/** About which the head turns: the neck. */
export const NECK: V3 = [0, 0.615 + GROUND, 0.075];
/** The middle of the helmet over the neck. */
const MIDDLE = 0.105;
/** Of the steering wheel, and how far it leans back at the top, rad. */
export const HUB: V3 = [0, 0.585 + GROUND, -0.415];
export const LEAN = 0.3;
/** Where the elbows rest; the left one is mirrored. */
export const ELBOW: V3 = [0.235, 0.47 + GROUND, -0.02];
/** Of the right hand's wrist, in the steering wheel's own axes. */
export const WRIST: V3 = [0.15, -0.045, 0.045];

const shell = (azimuth: number, up: number, lift = 0): V3 => {
  // 0 is ahead. The chin reaches forward, the back of the head is round, the crown a little flat.
  const [s, c] = [Math.sin(azimuth), Math.cos(azimuth)];
  const [e, f] = [Math.sin(up), Math.cos(up)];
  const chin = c > 0 && up < 0 ? 0.022 * c * Math.sin(Math.min(1, -up / 0.7) * Math.PI * 0.5) : 0;
  const neck = up < -0.5 ? (up + 0.5) * 0.03 : 0;
  const ridge =
    c < 0 && up > 0.3 && up < 1.1
      ? 0.008 * Math.max(0, -c) ** 6 * Math.sin(((up - 0.3) / 0.8) * Math.PI)
      : 0;
  return [
    (0.122 + lift + neck) * s * f ** 0.92,
    MIDDLE + (0.131 + lift) * e,
    -(0.143 + lift + chin + ridge + neck) * c * f ** 0.92,
  ];
};
/** A part of the shell between two angles around and two up. */
const patch = (
  shape: Shape,
  a0: number,
  a1: number,
  e0: number,
  e1: number,
  nn: number,
  mm: number,
  lift: number,
  uv?: (a: number, e: number) => P2,
): void => {
  const row = (j: number): number => e1 + ((e0 - e1) * j) / mm;
  const col = (i: number): number => a0 + ((a1 - a0) * i) / nn;
  const rows = Array.from({ length: mm + 1 }, (_row, j) =>
    Array.from({ length: nn + 1 }, (_, i) => shell(col(i), row(j), lift)),
  );
  sheet(shape, rows, uv && ((r, i) => uv(col(i), row(r))));
};
/** `paint` with the team's picture, `visor` dark and glossy. */
export function helmet(which: "helmetA" | "helmetB", level: Level): { paint: Shape; visor: Shape } {
  const [paint, visor] = [new Shape([1, 1]), new Shape([1, 1])];
  const [n, m] = [
    [40, 22],
    [20, 11],
    [9, 5],
  ][level] as [number, number];
  const [lo, hi] = [-0.95, Math.PI / 2];
  patch(
    paint,
    -Math.PI,
    Math.PI,
    lo,
    hi,
    n,
    m,
    0,
    (a, e) => inside(ISLAND[which], 0.5 + a / (2 * Math.PI), (hi - e) / (hi - lo)) as P2,
  );
  patch(visor, -1.35, 1.35, -0.2, 0.33, [22, 12, 5][level]!, [8, 4, 2][level]!, 0.006);
  if (level === 0)
    // A small wing at the back, and the pivots of the visor.
    for (const side of SIDES)
      tube(
        visor,
        [
          [side * 0.117, MIDDLE + 0.012, -0.02],
          [side * 0.128, MIDDLE + 0.012, -0.02],
        ],
        () => 0.016,
        () => 0.016,
        12,
      );
  return { paint, visor };
}

const above = (h: number): number => h + GROUND;

/** Shoulders, collar, belts: fixed in the car. */
export function torso(level: Level): { suit: Shape; belts: Shape } {
  const [suit, belts] = [new Shape([1, 1]), new Shape([1, 1])];
  const n = level ? 8 : 18;
  const rows = [
    [0.625, 0.055, 0.06, 0.08],
    [0.6, 0.085, 0.075, 0.075],
    [0.575, 0.165, 0.095, 0.06],
    [0.53, 0.205, 0.115, 0.03],
    [0.42, 0.2, 0.13, 0.0],
    [0.25, 0.17, 0.13, -0.02],
  ].map(([h, w, d, z]) =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = (i / n) * Math.PI * 2;
      return [Math.sin(a) * w!, above(h!), z! - Math.cos(a) * d!];
    }),
  );
  sheet(suit, rows);
  for (const side of SIDES) {
    // Upper arms.
    tube(
      suit,
      [
        [side * 0.165, above(0.555), 0.05],
        [side * 0.215, above(0.52), 0.045],
        [side * ELBOW[0], ELBOW[1], ELBOW[2]],
      ],
      (t) => 0.056 - 0.012 * t,
      (t) => 0.056 - 0.012 * t,
      level ? 6 : 12,
    );
    if (!level)
      sheet(
        belts,
        [
          [-0.03, 0.03],
          [-0.03, 0.03],
        ].map((w, k) =>
          w.map((x): V3 => [
            side * (0.095 - 0.02 * k) + x,
            above(0.605 - 0.17 * k),
            k ? -0.118 : -0.035,
          ]),
        ),
        undefined,
        false,
      );
  }
  return { suit, belts };
}

/** From the origin one metre along -z, thicker at the elbow: put between elbow and wrist, squeezed to its length. */
export function forearm(level: Level): Shape {
  const s = new Shape([1, 1]);
  const z = [0, 0.12, 0.4, 0.8, 1];
  tube(
    s,
    z.map((t): V3 => [0, 0, -t]),
    (t) => 0.046 - 0.016 * t,
    (t) => 0.046 - 0.013 * t,
    level ? 6 : 14,
  );
  return s;
}

/** A gloved right hand around the grip, in the steering wheel's axes. */
export function hand(level: Level): Shape {
  const s = new Shape([1, 1]);
  const round = level ? 5 : 9;
  const [gx, r] = [0.142, 0.023];
  // Four fingers from the back of the hand around the grip and over its front.
  for (let k = 0; k < 4; k++) {
    const y = 0.042 - k * 0.0225;
    const reach = [1, 1.06, 1, 0.86][k]!;
    const path: V3[] = [];
    for (let i = 0; i <= (level ? 4 : 8); i++) {
      const a = 0.25 + (i / (level ? 4 : 8)) * 3.5 * reach;
      path.push([
        gx + Math.cos(a - 0.35) * (r + 0.011),
        y - 0.004 * i * 0.3,
        0.004 - Math.sin(a - 0.35) * (r + 0.011) * 1.15 + 0.006,
      ]);
    }
    tube(
      s,
      path,
      (t) => 0.0112 - 0.0022 * t,
      (t) => 0.0112 - 0.0022 * t,
      round,
    );
  }
  // Palm, down to the wrist.
  tube(
    s,
    [
      [gx + 0.03, 0.045, 0.01],
      [gx + 0.036, 0.02, 0.02],
      [gx + 0.034, -0.012, 0.03],
      [WRIST[0] + 0.012, WRIST[1], WRIST[2]],
      [WRIST[0] + 0.016, WRIST[1] - 0.02, WRIST[2] + 0.03],
    ],
    (t) => 0.019 + 0.013 * Math.sin(t * Math.PI * 0.8),
    (t) => 0.014 + 0.018 * t,
    round + 3,
  );
  // The thumb lies along the rim, over the buttons.
  tube(
    s,
    [
      [gx + 0.024, 0.0, 0.03],
      [gx + 0.004, 0.024, 0.036],
      [gx - 0.022, 0.04, 0.03],
      [gx - 0.034, 0.047, 0.024],
    ],
    (t) => 0.0135 - 0.003 * t,
    (t) => 0.0135 - 0.003 * t,
    round,
  );
  return s;
}

/** The display's half size and middle, in the wheel's axes. */
export const DISPLAY = { half: [0.049, 0.029], at: [0, 0.018, 0.0205] } as const;
export const LEDS = 15;
export const ledAt = (i: number): V3 => {
  const x = (i / (LEDS - 1) - 0.5) * 0.118;
  return [x, 0.0635 - x * x * 1.1, 0.02];
};
/** The steering wheel, about its hub: x right, y up along it, z towards the driver. */
export function steeringWheel(level: Level): {
  shell: Shape;
  grip: Shape;
  knobs: Shape[];
  screen: Shape;
} {
  const [plate, grip, screen] = [new Shape([1, 1]), new Shape([1, 1]), new Shape([1, 1])];
  const half: P2[] = [
    [0, 0.082],
    [0.06, 0.08],
    [0.098, 0.07],
    [0.118, 0.052],
    [0.113, 0.02],
    [0.105, -0.01],
    [0.112, -0.045],
    [0.1, -0.068],
    [0.06, -0.074],
    [0.03, -0.062],
    [0, -0.06],
  ];
  const outline = [
    ...half,
    ...half
      .slice(1, -1)
      .map(([x, y]): P2 => [-x, y])
      .toReversed(),
  ].toReversed();
  plate.plate(outline, [], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.026);
  if (level === 0)
    plate.plate(
      outline.map(([x, y]): P2 => [x * 0.93, y * 0.91]),
      [],
      [0, 0, 0.0145],
      [1, 0, 0],
      [0, 1, 0],
      0.004,
    );
  for (const side of SIDES) {
    tube(
      grip,
      [
        [side * 0.104, 0.07, 0],
        [side * 0.128, 0.064, 0],
        [side * 0.143, 0.03, 0.002],
        [side * 0.143, -0.02, 0.004],
        [side * 0.134, -0.056, 0.004],
        [side * 0.106, -0.064, 0],
      ],
      () => 0.0165,
      (t) => 0.0165 + 0.004 * Math.sin(t * Math.PI),
      level ? 6 : 14,
    );
    // Paddles behind: gears above, clutch below.
    if (level === 0) {
      plate.box([side * 0.088, 0.02, -0.036], [0.07, 0.05, 0.004]);
      plate.box([side * 0.08, -0.045, -0.03], [0.06, 0.026, 0.004]);
    }
  }
  tube(
    plate,
    [
      [0, -0.005, -0.2],
      [0, -0.005, -0.012],
    ],
    () => 0.032,
    () => 0.032,
    level ? 6 : 16,
  );
  const [w, h] = DISPLAY.half;
  const [x, y, z] = DISPLAY.at;
  plate.box([x, y, z - 0.004], [w * 2 + 0.01, h * 2 + 0.01, 0.007]);
  screen.face(
    [
      [x - w, y - h, z],
      [x + w, y - h, z],
      [x + w, y + h, z],
      [x - w, y + h, z],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
  );
  // Buttons by colour, two rotary switches.
  const knobs = [new Shape([1, 1]), new Shape([1, 1]), new Shape([1, 1]), new Shape([1, 1])];
  if (level === 0) {
    const button = (k: number, bx: number, by: number, r = 0.0068): void => {
      tube(
        plate,
        [
          [bx, by, 0.014],
          [bx, by, 0.0185],
        ],
        () => r * 1.35,
        () => r * 1.35,
        14,
      );
      tube(
        knobs[k]!,
        [
          [bx, by, 0.015],
          [bx, by, 0.0225],
          [bx, by, 0.0235],
        ],
        (t) => (t > 0.9 ? r * 0.7 : r),
        (t) => (t > 0.9 ? r * 0.7 : r),
        14,
      );
      knobs[k]!.facing(
        Array.from({ length: 14 }, (_, i): V3 => [
          bx + Math.sin((i / 7) * Math.PI) * r * 0.71,
          by + Math.cos((i / 7) * Math.PI) * r * 0.71,
          0.0235,
        ]),
        [0, 0, 1],
      );
    };
    [
      [0, 0.072, 0.05],
      [1, 0.088, 0.03],
      [2, 0.072, 0.012],
      [3, 0.09, -0.005],
    ].forEach(([k, bx, by]) => {
      button(k!, bx!, by!);
      button((k! + 2) % 4, -bx!, by!);
    });
    for (const [bx, k] of [
      [-0.05, 3],
      [0, 1],
      [0.05, 3],
    ] as const) {
      tube(
        plate,
        [
          [bx, -0.037, 0.014],
          [bx, -0.037, 0.02],
        ],
        () => 0.0165,
        () => 0.0165,
        20,
      );
      tube(
        grip,
        [
          [bx, -0.037, 0.02],
          [bx, -0.037, 0.031],
          [bx, -0.037, 0.0325],
        ],
        (t) => (t > 0.9 ? 0.0095 : 0.0115),
        (t) => (t > 0.9 ? 0.0095 : 0.0115),
        12,
      );
      grip.facing(
        Array.from({ length: 12 }, (_, i): V3 => [
          bx + Math.sin((i / 6) * Math.PI) * 0.0096,
          -0.037 + Math.cos((i / 6) * Math.PI) * 0.0096,
          0.0325,
        ]),
        [0, 0, 1],
      );
      knobs[k]!.box([bx, -0.031, 0.033], [0.0022, 0.011, 0.0015]);
    }
  }
  return { shell: plate, grip, knobs, screen };
}
