/**
 * What the circuit in the high valley has that no other has: umbrellas of thin concrete over the stadium's steps, a stage in its middle, a
 * gate through which the road leaves it, garlands of cut paper, a hall under folded copper, football pitches, beds of marigolds.
 * All of our own design.
 */
import type { P2, Shape, V3 } from "@vektor/shell/shape";
import { SHELL } from "../bowl";
import { Print, printed } from "../brands";
import { cast, DARK, glass, GREY, type Kit, type Model, paint, print, STEEL, WHITE } from "../kit";
import { dice } from "../plan";

/** The same sheet, seen from its other side. */
const turned = (list: V3[][]): V3[][] => list.map((row) => row.toReversed());

/** A point on the stage's arch: angle, radius, depth. */
const onArch = (t: number, q: number, z: number): V3 => [Math.cos(t) * q, 4.2 + Math.sin(t) * q, z];

const TURN = Math.PI * 2;
/** Of `n` parts of a full circle the `i`th. */
const round = (i: number, n: number): P2 => [Math.cos((i / n) * TURN), Math.sin((i / n) * TURN)];
const THIN = cast([0.56, 0.53, 0.48]);
const CONCRETE = cast([0.4, 0.375, 0.34]);
const PINK = paint([0.66, 0.04, 0.22], 0.75);
const CLAY = paint([0.7, 0.18, 0.03], 0.75);
const GOLD = paint([0.8, 0.46, 0.03], 0.7);
const LAKE = paint([0.02, 0.38, 0.38], 0.75);
const LEAF = paint([0.06, 0.3, 0.08], 0.8);
const VIOLET = paint([0.24, 0.07, 0.42], 0.75);
const COLOURS = [PINK, CLAY, GOLD, LAKE, LEAF, VIOLET];

/** A face for both sides. */
function sheetOf(shape: Shape, points: readonly V3[]): void {
  shape.face(points);
  shape.face(points.toReversed());
}

/** Heights of an umbrella: its lowest point on the column, and its edge behind and before. */
const UMBRELLA = { low: 23.4, back: 26.4, front: 29 } as const;
/** Four panels, each bent both ways out of straight lines, that meet over a column near its back edge. */
const umbrella =
  (n: number) =>
  (kit: Kit): void => {
    const { wide, before, behind, foot } = SHELL;
    const { low, back, front } = UMBRELLA;
    const shape = kit.of(THIN);
    const heart = 26.2;
    const rim = (z: number): number => front + ((back - front) * (z - before)) / (behind - before);
    const thick = 0.14;
    for (const sx of [-1, 1])
      for (const edge of [before, behind]) {
        const [x1, z1] = [(sx * wide) / 2, edge];
        const at = (a: number, b: number): V3 => {
          const [x, z] = [x1 * a, heart + (z1 - heart) * b];
          // Straight along both ways: three corners on the rim, the fourth on the column.
          const over = rim(z) - (rim(heart) - low) * (1 - a) * (1 - b);
          return [x, over, z];
        };
        const rows = Array.from({ length: n + 1 }, (_, k) =>
          Array.from({ length: n + 1 }, (_corner, i) => at(i / n, k / n)),
        );
        const under = rows.map((row) => row.map(([x, y, z]): V3 => [x, y - thick, z]));
        // One of both looks up, whichever way this quarter runs.
        const flip = sx * (edge - heart) > 0;
        shape.grid(flip ? turned(rows) : rows);
        shape.grid(flip ? under : turned(under));
        for (let i = 0; i < n; i++) {
          const [a, b] = [at(i / n, 1), at((i + 1) / n, 1)];
          shape.facing(
            [a, b, [b[0], b[1] - 0.4, b[2]], [a[0], a[1] - 0.4, a[2]]],
            [0, 0, z1 - heart],
          );
        }
      }
    const steel = kit.of(CONCRETE);
    steel.bar([0, -1, foot], [0, low - 3.2, foot], 0.95, 0.95, true);
    steel.bar([0, low - 3.4, foot], [0, low - 0.1, heart], 0.8, 1, true);
  };

/** The stage in the infield: steps for three, a wall of cut paper behind them, towers of loudspeakers. */
function stage(kit: Kit, near: boolean): void {
  const deck = kit.of(DARK);
  deck.box([0, 0.7, 0], [26, 1.4, 14]);
  for (let i = 0; i < 4; i++) kit.of(GREY).box([0, 0.15 + i * 0.3, -8.4 + i * 0.4], [9, 0.3, 0.5]);
  for (const [x, h, stuff] of [
    [0, 1.3, GOLD],
    [-2.6, 0.9, LAKE],
    [2.6, 0.6, PINK],
  ] as const)
    kit.of(stuff).box([x, 1.4 + h / 2, 0], [2.5, h, 2.4]);
  // A sun of folded sheets, its rays by turns in all colours.
  const back = 5.5;
  const n = near ? 40 : 20;
  const heart: V3 = [0, 4.2, back - 0.6];
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI];
    const r = i % 2 ? 11.5 : 9.6;
    const m = (a + b) / 2;
    const shape = kit.of(COLOURS[i % COLOURS.length]!);
    sheetOf(shape, [heart, onArch(m, r, back - 0.5), onArch(a, r * 0.93, back)]);
    sheetOf(shape, [heart, onArch(b, r * 0.93, back), onArch(m, r, back - 0.5)]);
  }
  kit.of(DARK).box([0, 2.8, back + 0.2], [23, 2.9, 0.4]);
  for (const x of [-8.2, 0, 8.2])
    kit.of(print).face(
      [
        [x + 3.8, 1.9, back - 0.03],
        [x - 3.8, 1.9, back - 0.03],
        [x - 3.8, 3.8, back - 0.03],
        [x + 3.8, 3.8, back - 0.03],
      ],
      printed(Print.sponsor(x < 0 ? 2 : x > 0 ? 4 : 1)),
    );
  const steel = kit.of(STEEL);
  for (const side of [-1, 1]) {
    for (const [dx, dz] of [
      [-0.9, -0.9],
      [0.9, -0.9],
      [0.9, 0.9],
      [-0.9, 0.9],
    ] as const)
      steel.bar([side * 15.5 + dx, 0, 3 + dz], [side * 15.5 + dx, 14, 3 + dz], 0.14);
    if (near)
      for (let y = 1; y < 14; y += 2)
        steel.bar([side * 15.5 - 0.9, y, 2.1], [side * 15.5 + 0.9, y + 2, 2.1], 0.08);
    kit.of(DARK).box([side * 15.5, 10.4, 1.6], [2.4, 5.6, 1]);
  }
  steel.bar([-15.5, 14, 3], [15.5, 14, 3], 0.7);
}

/** The road leaves the stadium through it: a flat arch of concrete with painted fields. `span` between its feet. */
export const GATE = { span: 53, clear: 8 } as const;
function gate(kit: Kit, near: boolean): void {
  const half = GATE.span / 2;
  const n = near ? 24 : 12;
  const inner = (x: number): number => 11.5 - 6.4 * (x / half) ** 4 - 1.6 * (x / half) ** 2;
  const outer = (x: number): number => 15.6 + 1.8 * Math.cos((x / half) * Math.PI * 0.5);
  const body = kit.of(CONCRETE);
  const deep = 1.7;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => -half + (k * GATE.span) / n) as [number, number];
    for (const z of [-deep, deep]) {
      body.facing(
        [
          [a, inner(a), z],
          [b, inner(b), z],
          [b, outer(b), z],
          [a, outer(a), z],
        ],
        [0, 0, z],
      );
      // Slats of colour, set before the concrete.
      const [c, d] = [a + (b - a) * 0.12, b - (b - a) * 0.12];
      const m = z * 1.06;
      const low = (x: number): number => inner(x) + 0.9 + 1.1 * Math.abs(Math.sin(i * 1.7));
      kit.of(COLOURS[(i * 5) % 6]!).facing(
        [
          [c, low(c), m],
          [d, low(d), m],
          [d, outer(d) - 0.8, m],
          [c, outer(c) - 0.8, m],
        ],
        [0, 0, z],
      );
    }
    body.facing(
      [
        [a, inner(a), -deep],
        [b, inner(b), -deep],
        [b, inner(b), deep],
        [a, inner(a), deep],
      ],
      [0, -1, 0],
    );
    body.facing(
      [
        [a, outer(a), -deep],
        [b, outer(b), -deep],
        [b, outer(b), deep],
        [a, outer(a), deep],
      ],
      [0, 1, 0],
    );
  }
  for (const s of [-1, 1]) body.box([s * (half + 1.6), 6.8, 0], [3.4, 17.6, 5.2]);
}

/** Cut paper on strings between two poles: `half` its span, `high` the strings, `big` times the usual sheets. */
function garland(kit: Kit, level: number, half = 12, high = 6.4, big = 1): void {
  const roll = dice(23);
  const steel = kit.of(STEEL);
  for (const x of [-half, half]) steel.bar([x, -0.5, 0], [x, high + 0.2, 0], 0.12 * big);
  const n = Math.round(((level ? 1 : 2.2) * half) / big);
  for (let line = 0; line < 2; line++) {
    const top = high - line * 0.15;
    const z = line * 0.9 - 0.45;
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 0.86) / n];
      const y = (t: number): number => top - 0.3 * half * t * (1 - t);
      const x = (t: number): number => (2 * t - 1) * half;
      const lean = (roll() - 0.5) * 0.35;
      const deep = 0.66;
      const shape = kit.of(COLOURS[(i * 5 + line * 2) % 6]!);
      const down = (t: number, d: number): V3 => [x(t), y(t) - d * big, z + lean * d];
      if (level) {
        sheetOf(shape, [down(a, 0), down(a, deep), down(b, deep), down(b, 0)]);
        continue;
      }
      // Two windows cut out of it, and teeth at its lower edge.
      const at = (t: number): number => a + (b - a) * t;
      sheetOf(shape, [down(a, 0), down(a, 0.16), down(b, 0.16), down(b, 0)]);
      sheetOf(shape, [down(a, 0.42), down(a, 0.54), down(b, 0.54), down(b, 0.42)]);
      for (const [p, q] of [
        [0, 0.16],
        [0.42, 0.58],
        [0.84, 1],
      ] as const)
        sheetOf(shape, [
          down(at(p), 0.16),
          down(at(p), 0.42),
          down(at(q), 0.42),
          down(at(q), 0.16),
        ]);
      for (let k = 0; k < 3; k++)
        sheetOf(shape, [
          down(at(k / 3), 0.54),
          down(at((k + 0.5) / 3), 0.72),
          down(at((k + 1) / 3), 0.54),
        ]);
    }
  }
}

/** A round hall 150 m wide under a roof of folded copper plates. */
const COPPER = paint([0.42, 0.17, 0.075], 0.42, 0.8);
const AGED = paint([0.3, 0.13, 0.07], 0.5, 0.75);
function hall(kit: Kit, n: number): void {
  const wall = kit.of(CONCRETE);
  const ring = (r: number, turn = 0): P2[] =>
    Array.from({ length: n }, (_, i): P2 => {
      const [x, z] = round(i + turn, n);
      return [x * r, z * r];
    });
  wall.walls(ring(70), { from: -4, to: 3.4 });
  kit.of(glass).walls(ring(67), { from: 3.4, to: 9.5, top: false });
  // Raking props around it.
  for (let i = 0; i < n; i++) {
    const [x, z] = round(i, n);
    wall.bar([x * 80, -2, z * 80], [x * 71, 13.5, z * 71], 1.2, 1.8, true);
  }
  // Rings of points, each shifted by half a step: the plates between them are folded along both ways.
  const rings: [number, number][] = [
    [78, 12.5],
    [69, 19.5],
    [58, 24.2],
    [45, 28.8],
    [31, 31.6],
    [16, 34.2],
  ];
  const point = (k: number, i: number): V3 => {
    const [r, y] = rings[k]!;
    const [x, z] = round(i + (k % 2) / 2, n);
    const out = i % 2 ? 0.985 : 1;
    return [x * r * out, y + (i % 2 ? -0.9 : 0.9), z * r * out];
  };
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < n; i++) {
      const odd = k % 2;
      const [a, b] = [point(k, i), point(k, i + 1)];
      const [c, d] = [point(k + 1, i + odd), point(k + 1, i + 1)];
      const up: V3 = [0, 1, 0];
      kit.of(COPPER).facing([a, b, odd ? d : c], up);
      kit.of(AGED).facing(odd ? [a, d, point(k + 1, i)] : [b, d, c], up);
    }
  kit.of(COPPER).lathe(
    [0, 0, 0],
    [
      [33.8, 17],
      [36.2, 9],
      [37, 0.1],
    ],
    n,
  );
}

const LINE = paint([0.72, 0.72, 0.68], 0.8);
/** Lines and goals of a pitch, 90 by 56 m. */
function pitch(kit: Kit, near: boolean): void {
  const line = kit.of(LINE);
  const y = 0.12;
  const flat = (x0: number, z0: number, x1: number, z1: number): void =>
    line.facing(
      [
        [x0, y, z0],
        [x1, y, z0],
        [x1, y, z1],
        [x0, y, z1],
      ],
      [0, 1, 0],
    );
  const w = 0.09;
  for (const x of [-45, 0, 45]) flat(x - w, -28, x + w, 28);
  for (const z of [-28, 28]) flat(-45, z - w, 45, z + w);
  for (const s of [-1, 1]) {
    for (const z of [-16, 16])
      flat(Math.min(s * 45, s * 31), z - w, Math.max(s * 45, s * 31), z + w);
    flat(s * 31 - w, -16, s * 31 + w, 16);
    const goal = kit.of(WHITE);
    goal.bar([s * 45, 0, -3.6], [s * 45, 2.4, -3.6], 0.14);
    goal.bar([s * 45, 0, 3.6], [s * 45, 2.4, 3.6], 0.14);
    goal.bar([s * 45, 2.4, -3.6], [s * 45, 2.4, 3.6], 0.14);
  }
  const n = near ? 28 : 14;
  for (let i = 0; i < n; i++) {
    const [[a, b], [c, d]] = [round(i, n), round(i + 1, n)];
    line.facing(
      [
        [a * 8, y, b * 8],
        [c * 8, y, d * 8],
        [c * 8.2, y, d * 8.2],
        [a * 8.2, y, b * 8.2],
      ],
      [0, 1, 0],
    );
  }
}

const PETALS = paint([0.85, 0.27, 0.01], 0.95);
const BLOSSOM = paint([0.9, 0.44, 0.02], 0.95);
const SOIL = paint([0.05, 0.075, 0.02], 1);
/** A raised bed of marigolds, 10 by 2.4 m: heads of flowers over dark leaves. */
function marigolds(kit: Kit, many: number): void {
  const roll = dice(5);
  kit.of(CONCRETE).box([0, 0.2, 0], [10.4, 0.5, 2.8]);
  kit.of(SOIL).box([0, 0.5, 0], [10, 0.36, 2.4]);
  const heads = [kit.of(PETALS), kit.of(BLOSSOM)];
  const side = Math.sqrt((10 * 2.4) / many);
  for (let i = 0; i < many; i++) {
    const [x, z] = [(roll() - 0.5) * 9.8, (roll() - 0.5) * 2.2];
    const y = 0.7 + roll() * 0.22;
    const r = side * (0.42 + roll() * 0.2);
    const turn = roll();
    const top: V3 = [x, y + r * 0.7, z];
    const ring = Array.from({ length: 5 }, (_, k): V3 => {
      const [a, b] = round(k + turn, 5);
      return [x + a * r, y, z + b * r];
    });
    ring.forEach((p, k) => heads[i % 3 ? 0 : 1]!.facing([p, ring[(k + 1) % 5]!, top], [0, 1, 0]));
  }
}

/** Awnings over a street market: rows of cloth in pink, as the city has them on every other corner. */
function market(kit: Kit): void {
  const roll = dice(77);
  const cloths = [PINK, PINK, CLAY, LAKE, GOLD, PINK].map((s) => kit.of(s));
  for (let i = 0; i < 14; i++)
    for (let k = 0; k < 2; k++) {
      const [x, z] = [(i - 6.5) * 4.1, k * 6.5];
      const y = 2.5 + roll() * 0.4;
      const cloth = cloths[Math.floor(roll() * cloths.length)]!;
      const [a, b] = [1.95, 2.3];
      const top: V3 = [x, y + 0.75, z];
      const c: V3[] = [
        [x - a, y, z - b],
        [x + a, y, z - b],
        [x + a, y, z + b],
        [x - a, y, z + b],
      ];
      c.forEach((p, j) => sheetOf(cloth, [p, c[(j + 1) % 4]!, top]));
      kit.of(GREY).box([x, 0.45, z - 0.6], [3.2, 0.9, 1.1]);
      for (const p of [c[0]!, c[2]!]) kit.of(STEEL).bar([p[0], 0, p[2]], p, 0.06);
    }
}

const levels = (list: readonly (readonly [number, (kit: Kit) => void])[]): Model["levels"] =>
  list.map(([to, build]) => ({ to, build }));
export const ANAHUAC: Readonly<Record<string, Model>> = {
  shell: {
    levels: levels([
      [220, umbrella(6)],
      [600, umbrella(3)],
      [4000, umbrella(1)],
    ]),
  },
  "sun-stage": {
    levels: levels([
      [200, (k) => stage(k, true)],
      [1500, (k) => stage(k, false)],
    ]),
  },
  "stadium-gate": {
    levels: levels([
      [300, (k) => gate(k, true)],
      [2500, (k) => gate(k, false)],
    ]),
  },
  "paper-garland": {
    levels: levels([
      [70, (k) => garland(k, 0)],
      [350, (k) => garland(k, 1)],
    ]),
    castsShadow: false,
  },
  // Over the road, from wall to wall.
  "paper-street": {
    levels: levels([
      [140, (k) => garland(k, 0, 26, 12.4, 2)],
      [900, (k) => garland(k, 1, 26, 12.4, 2)],
    ]),
    castsShadow: false,
  },
  "copper-hall": { levels: levels([[9000, (k) => hall(k, k.lean ? 24 : 36)]]) },
  "football-pitch": {
    levels: levels([
      [150, (k) => pitch(k, true)],
      [900, (k) => pitch(k, false)],
    ]),
    castsShadow: false,
  },
  marigolds: {
    levels: levels([
      [70, (k) => marigolds(k, k.lean ? 90 : 220)],
      [400, (k) => marigolds(k, 24)],
    ]),
    castsShadow: false,
  },
  market: { levels: levels([[600, market]]) },
};
