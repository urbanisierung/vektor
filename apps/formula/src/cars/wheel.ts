/** Wheels, brakes, suspension. A wheel turns about its x, its outer side is +x; left wheels are turned round. Built for the front: rear ones are wider. */
import type { MeshData } from "@vektor/engine";
import { glyphs, type V3 } from "@vektor/shell";
import { type P2, Shape } from "@vektor/shell/shape";
import { type Level, strut } from "./body";
import { inside, ISLAND } from "./atlas";

/** Half the track and the distance from the centre of mass, front and rear: `FORMULA` in crates/racing/src/sheet.rs. Front left, front right, rear left, rear right. */
export const WHEELS: readonly V3[] = [
  [-0.8, 0.06, -1.84],
  [0.8, 0.06, -1.84],
  [-0.77, 0.06, 1.56],
  [0.77, 0.06, 1.56],
];
export const RADIUS = 0.355;
const HALF = 0.14;
/** How much wider the rear tyres are. */
export const WIDER = 1.34;
const RIM = 0.236;

const lathe = (
  shape: Shape,
  profile: readonly P2[],
  n: number,
  uv?: (row: number, i: number) => P2,
): void => {
  shape.grid(
    profile.map(([x, r]) =>
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const a = (i / n) * Math.PI * 2;
        return [x, r * Math.cos(a), r * Math.sin(a)];
      }),
    ),
    uv,
  );
};
/** x of the outer sidewall at radius `r`: it bulges. */
const wall = (r: number): number => {
  const t = (r - RIM) / (RADIUS - 0.012 - RIM);
  return (
    HALF +
    0.012 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.9 + 0.05))) -
    0.006 * Math.max(0, t) ** 4
  );
};

/** `side`: the tyre's walls; `tread`: what touches the road, uv once around and across. */
export function tyre(level: Level): { side: Shape; tread: Shape } {
  const [side, tread] = [new Shape([1, 1]), new Shape([1, 1])];
  const n = [56, 26, 12][level]!;
  const walls = [RIM - 0.004, RIM + 0.012, 0.265, 0.295, 0.322, RADIUS - 0.012].filter(
    (_, i) => level === 0 || (level === 1 ? i !== 1 && i !== 3 : i === 0 || i === 5),
  );
  const outer = walls.map((r): P2 => [wall(r), r]);
  lathe(side, [[HALF - 0.02, RIM - 0.006] as P2, ...outer].toReversed(), n);
  lathe(
    side,
    [[HALF - 0.02, RIM - 0.006] as P2, ...outer].map(([x, r]): P2 => [-x, r]),
    n,
  );
  const edge = wall(RADIUS - 0.012);
  const shoulder: P2[] =
    level === 0
      ? [
          [edge, RADIUS - 0.012],
          [HALF - 0.004, RADIUS - 0.005],
          [HALF - 0.014, RADIUS - 0.0012],
          [HALF - 0.03, RADIUS],
        ]
      : [
          [edge, RADIUS - 0.012],
          [HALF - 0.022, RADIUS],
        ];
  const profile = [...shoulder, ...shoulder.map(([x, r]): P2 => [-x, r]).toReversed()];
  lathe(tread, profile.toReversed(), n, (r, i) => [(i / n) * 4, r / (profile.length - 1)]);
  return { side, tread };
}

/** A ring on the outer sidewall between two radii, from angle to angle, a hair over the rubber. */
function band(
  shape: Shape,
  r0: number,
  r1: number,
  from: number,
  to: number,
  n: number,
  lift = 0.0016,
): void {
  const rows = [r1, (r0 + r1) / 2, r0].map((r) =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = from + ((to - from) * i) / n;
      return [wall(r) + lift, r * Math.cos(a), r * Math.sin(a)];
    }),
  );
  shape.grid(rows);
}
/** Marks of a compound: how many strokes, what share of the ring they cover, and their radii. */
export interface Mark {
  strokes: number;
  cover: number;
  band: P2;
}
/** `fast`: the wheel turns so quickly that the strokes become one ring. */
export function mark(
  { strokes, cover: share, band: [r0, r1] }: Mark,
  fast: boolean,
  level: Level,
): Shape {
  const s = new Shape([1, 1]);
  const round = [56, 26, 12][level]!;
  const turn = Math.PI * 2;
  if (fast || level === 2) band(s, r0, r1, 0, turn, round);
  else
    for (let k = 0; k < strokes; k++) {
      const a = (k / strokes) * turn;
      band(
        s,
        r0,
        r1,
        a,
        a + (turn / strokes) * share,
        Math.max(2, Math.ceil((round / strokes) * share)),
      );
    }
  return s;
}
/** The maker's name, twice, bent around the tyre. */
export function lettering(word: string): Shape {
  const s = new Shape([1, 1]);
  const text = glyphs(word, 0.034);
  for (const turn of [0.25, Math.PI + 0.25])
    for (const piece of text)
      s.facing(
        piece.map(([x, y]): V3 => {
          const r = 0.258 + y;
          // Seen from outside, z runs to the left on the right side of the car.
          const a = turn - x / 0.275;
          return [wall(r) + 0.0015, r * Math.cos(a), r * Math.sin(a)];
        }),
        [1, 0, 0],
      );
  return s;
}

/** The disc over the rim, with the team's picture. `fast`: its blades run into one another. */
export function cover(level: Level, fast: boolean): Shape {
  const s = new Shape([1, 1]);
  const blades = 11;
  const n = level === 2 ? 10 : level === 1 ? 22 : fast ? 44 : blades * 8;
  const radii =
    level === 2
      ? [0.226, 0.03]
      : level === 1
        ? [0.23, 0.205, 0.09, 0.03]
        : [0.232, 0.224, 0.205, 0.198, 0.17, 0.135, 0.1, 0.07, 0.045];
  const at = (r: number, i: number): V3 => {
    const a = (i / n) * Math.PI * 2;
    // Dished towards the hub; the blades are steps that lean into the turn.
    const dish = HALF - 0.004 - 0.03 * (1 - (r / 0.232) ** 2);
    const lean = ((((a * blades) / (Math.PI * 2) + (r - 0.07) * 7) % 1) + 1) % 1;
    const cut =
      level === 0 && !fast && r < 0.2 && r > 0.06
        ? 0.014 * lean * Math.sin(((r - 0.06) / 0.14) * Math.PI) ** 0.5
        : 0;
    return [dish - cut, r * Math.cos(a), r * Math.sin(a)];
  };
  const [ring, inner] = [
    inside(ISLAND.third, 0.5, 0.5) as P2,
    inside(ISLAND.second, 0.5, 0.5) as P2,
  ];
  // Outer edge in the third colour, the blades in the second.
  const split = level === 0 ? 3 : 1;
  const row = (r: number): V3[] => Array.from({ length: n + 1 }, (_, i) => at(r, i));
  if (level < 2) s.grid(radii.slice(0, split + 1).map(row), () => ring);
  s.grid(radii.slice(level < 2 ? split : 0).map(row), () => inner);
  return s;
}
/** Slits between the blades, for the slow one. */
export function slits(): Shape {
  const s = new Shape([1, 1]);
  const blades = 11;
  for (let k = 0; k < blades; k++) {
    const rows = Array.from({ length: 9 }, (_, j) => {
      const r = 0.192 - 0.108 * (j / 8);
      const from = ((k - (r - 0.07) * 7) / blades) * Math.PI * 2;
      // Wide outside, a point towards the hub.
      const wide = (0.016 * Math.sin(((j + 0.6) / 8.6) * Math.PI) ** 0.6 * (1.25 - j / 12)) / r;
      const x = HALF - 0.0025 - 0.03 * (1 - (r / 0.232) ** 2);
      return [0, 0.5, 1].map((t): V3 => [
        x,
        r * Math.cos(from - wide * t),
        r * Math.sin(from - wide * t),
      ]);
    });
    s.grid(rows.map((row) => row.toReversed()));
  }
  return s;
}
/** Rim, nut, spokes behind: what is metal. */
export function rim(level: Level): Shape {
  const s = new Shape([1, 1]);
  const n = [40, 20, 10][level]!;
  lathe(
    s,
    [
      [HALF - 0.012, RIM - 0.003],
      [HALF - 0.006, 0.232],
      [HALF - 0.02, 0.228],
    ],
    n,
  );
  // The inner side: a drum that one sees between tyre and duct.
  lathe(
    s,
    [
      [-HALF + 0.03, 0.2],
      [-HALF + 0.012, 0.226],
      [-HALF + 0.016, RIM - 0.003],
    ],
    n,
  );
  if (level < 2)
    lathe(
      s,
      [
        [HALF - 0.036, 0.058],
        [HALF - 0.012, 0.05],
        [HALF - 0.004, 0.036],
        [HALF + 0.004, 0.026],
        [HALF + 0.004, 0.001],
      ],
      level ? 8 : 16,
    );
  return s;
}
/** What glows when it is hot: seen from behind and around the cover. */
export function disc(level: Level): Shape {
  const s = new Shape([1, 1]);
  const n = [32, 16, 10][level]!;
  lathe(
    s,
    [
      [-HALF + 0.022, 0.15],
      [-HALF + 0.02, 0.205],
    ],
    n,
  );
  lathe(
    s,
    [
      [HALF - 0.021, 0.2275],
      [HALF - 0.022, 0.2],
    ],
    n,
  );
  return s;
}

/** The air duct inside the wheel, for the right side. It steers, but does not turn. */
export function duct(level: Level, front: boolean): Shape {
  const s = new Shape([1, 1]);
  const wide = front ? 1 : WIDER;
  lathe(
    s,
    [
      [-HALF * wide - 0.012, 0.03],
      [-HALF * wide - 0.012, 0.14],
      [-HALF * wide + 0.02, 0.162],
    ],
    [28, 14, 8][level]!,
  );
  if (level < 2) {
    // Its mouth, and small wings around it.
    s.box([-HALF * wide - 0.03, 0.02, -0.14], [0.055, 0.17, 0.07]);
    if (!level)
      for (const y of [-0.1, -0.02, 0.12])
        s.box([-HALF * wide - 0.05, y, 0.02], [0.08, 0.005, 0.16]);
  }
  return s;
}

/** Where the arms of the right wheels are fixed to the car: they turn about a line along the car through it. */
export const HINGE = { front: [0.15, 0.06, -1.84], rear: [0.1, 0.06, 1.56] } as const;
/** From the hinge to the wheel. */
export const REACH = { front: 0.5, rear: 0.5 } as const;
export function arms(front: boolean, level: Level): Shape {
  const s = new Shape([1, 1]);
  const round = [8, 4, 3][level]!;
  const [hx] = front ? HINGE.front : HINGE.rear;
  const end = (front ? 0.8 - 0.155 : 0.77 - 0.2) - hx;
  const out = (y: number, z: number): V3 => [end, y, z];
  const bars: readonly (readonly [V3, V3, number, number])[] = front
    ? [
        [[-0.005, 0.115, -0.16], out(0.13, 0.0), 0.062, 0.017],
        [[0.03, 0.105, 0.3], out(0.13, 0.02), 0.062, 0.017],
        [[-0.02, -0.075, -0.2], out(-0.12, -0.01), 0.066, 0.018],
        [[0.03, -0.08, 0.36], out(-0.12, 0.02), 0.066, 0.018],
        // Push rod, steering.
        [[0.02, 0.17, 0.06], out(-0.1, 0.02), 0.042, 0.02],
        [[-0.01, 0.06, -0.1], out(0.06, -0.11), 0.05, 0.016],
      ]
    : [
        [[0.02, 0.17, -0.36], out(0.14, -0.02), 0.075, 0.018],
        [[-0.02, 0.15, 0.2], out(0.14, 0.02), 0.075, 0.018],
        [[0.05, -0.06, -0.4], out(-0.11, -0.02), 0.075, 0.019],
        [[-0.02, -0.08, 0.24], out(-0.11, 0.03), 0.075, 0.019],
        [[0.03, 0.2, -0.12], out(-0.09, 0), 0.042, 0.022],
        [[0, -0.02, 0.0], out(0, 0), 0.05, 0.05],
      ];
  for (const [a, b, chord, thick] of level === 2 ? [bars[0]!, bars[3]!] : bars)
    strut(s, a, b, chord, thick, round);
  return s;
}
/** The same for the left side. */
export function mirrored({ vertices, indices }: MeshData): MeshData {
  const [v, i] = [vertices.slice(), indices.slice()];
  for (let k = 0; k < v.length; k += 8) {
    v[k] = -v[k]!;
    v[k + 3] = -v[k + 3]!;
  }
  for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2]!, i[k + 1]!];
  return { vertices: v, indices: i };
}
