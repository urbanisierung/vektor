/** Quays of granite with setts on top, and jetties on their piles. */
import type { V3 } from "@vektor/shell";
import type { Ledge, Level, Ramp } from "../../core/level";
import { ball } from "../../look/forms";
import type { Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { limb } from "../foes/shape";
import {
  BACK,
  coil,
  FOOT,
  FRONT,
  type P2,
  type Palette,
  SEA,
  planksOf,
  slab,
  strands,
  TAU,
  X,
  Y,
} from "./plan";

/** How thick the stones along the edge are. */
const COPING = 0.44;
const COURSE = 0.92;

/** What is left of a rectangle below a line: `top` is its height at x. */
function below([x0, x1]: P2, [y0, y1]: P2, top: (x: number) => number): P2[] {
  const box: P2[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  const out: P2[] = [];
  box.forEach((a, i) => {
    const b = box[(i + 1) % 4]!;
    const [da, db] = [top(a[0]) - a[1], top(b[0]) - b[1]];
    if (da >= 0) out.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}

/** A wall of blocks from x0 to x1 under a line that may rise. */
function stones(
  m: Model,
  p: Palette,
  [x0, x1]: P2,
  top: (x: number) => number,
  seed: number,
  ends: readonly number[],
): void {
  const r = dice(seed);
  const high = Math.max(top(x0), top(x1)) - COPING;
  const under = (x: number): number => top(x) - COPING - 0.02;
  const n = Math.ceil((high - FOOT) / COURSE);
  for (let i = 0; i < n; i++) {
    const y: P2 = [high - COURSE * (i + 1) + 0.022, high - COURSE * i - 0.022];
    const wet = y[1] < SEA + 1.15;
    const of = (): Palette["core"] => (wet ? p.tide : p.granite[Math.floor(r(0, 4))]!);
    let x = x0;
    let first = r(1, 2.2);
    while (x < x1 - 0.01) {
      let to = x + first;
      first = r(1.7, 3);
      if (x1 - to < 0.9) to = x1;
      const [a, b] = [x + (x > x0 ? 0.022 : 0.02), to - 0.022];
      const front = FRONT - r(0, 0.07);
      const shape = below([a, b], y, under);
      if (shape.length > 2) {
        const flat = shape.length === 4 && under(a) >= y[1] && under(b) >= y[1];
        if (flat) slab(m, of(), [a, b], y, [front - 1.1, front], 0.055);
        else m.flat(of()).prism(shape, [0, 0, front - 0.55], X, Y, 0.55);
      }
      x = to;
    }
    // The sides, seen when one flies past.
    for (const side of ends) {
      const edge = side < 0 ? x0 : x1;
      if (under(edge) < y[1]) continue;
      const s: P2 = side < 0 ? [edge + 0.02, edge + 1] : [edge - 1, edge - 0.02];
      const cut = i % 2 ? -0.6 : -1.9;
      slab(m, of(), s, y, [cut + 0.02, 0.62], 0.05);
      slab(m, of(), s, y, [BACK, cut - 0.02], 0.05);
    }
  }
}

export function quay(
  m: Model,
  p: Palette,
  x0: number,
  x1: number,
  top: number,
  seed: number,
): void {
  const r = dice(seed * 7 + 1);
  stones(m, p, [x0, x1], () => top, seed, [-1, 1]);
  slab(m, p.core, [x0 + 0.1, x1 - 0.1], [FOOT, top - 0.3], [BACK + 0.1, FRONT - 0.3]);
  slab(m, p.setts, [x0 + 0.62, x1 - 0.62], [top - 0.3, top], [BACK, FRONT - 0.66]);
  // Coping: long stones along the front, others along the sides.
  for (let x = x0; x < x1 - 0.01;) {
    let to = x + r(2, 3.2);
    if (x1 - to < 1.2) to = x1;
    slab(
      m,
      p.coping[Math.floor(r(0, 2))]!,
      [x + (x > x0 ? 0.015 : 0), to - (to < x1 ? 0.015 : 0)],
      [top - COPING, top],
      [FRONT - 0.65, FRONT + 0.1],
      0.055,
    );
    x = to;
  }
  for (const x of [x0, x1 - 0.61])
    for (const z of [
      [-1.5, FRONT - 0.67],
      [BACK, -1.53],
    ] as const)
      slab(m, p.coping[1]!, [x, x + 0.61], [top - COPING, top], z, 0.05);
  puddles(m, p, [x0 + 0.7, x1 - 0.7], top, [BACK + 0.3, FRONT - 0.8], seed);
  // Rings, fenders of rope, a ladder, weed.
  for (let x = x0 + 3.4; x < x1 - 1.5; x += r(7, 10)) ring(m, p, [x, top - 1.3, FRONT]);
  for (let x = x0 + 6.6; x < x1 - 2; x += r(8, 13)) fender(m, p, x, top);
  if (x1 - x0 > 15) ladder(m, p, x0 + (x1 - x0) * r(0.4, 0.62), top);
  weeds(m, p, x0, x1, seed);
}

function weeds(m: Model, p: Palette, x0: number, x1: number, seed: number): void {
  strands(
    m,
    p,
    Math.round((x1 - x0) * 9),
    (r) => [r(x0 + 0.1, x1 - 0.1), SEA + 0.2 + 0.7 * r() * r(), FRONT + 0.005],
    seed + 90,
  );
}

function ring(m: Model, p: Palette, [x, y, z]: V3): void {
  slab(m, p.iron, [x - 0.17, x + 0.17], [y + 0.1, y + 0.46], [z - 0.1, z + 0.05], 0.03);
  ball(m.round(p.iron), [x, y + 0.3, z + 0.1], [0.09, 0.09, 0.12], 10);
  limb(
    m.round(p.iron),
    Array.from({ length: 23 }, (_, i): V3 => {
      const a = (i / 22) * TAU;
      return [x + Math.sin(a) * 0.32, y + Math.cos(a) * 0.32, z + 0.13 - 0.03 * Math.cos(a)];
    }),
    () => 0.05,
    8,
  );
}

/** A sausage of old rope that keeps boats off the stones. */
function fender(m: Model, p: Palette, x: number, top: number): void {
  const [y, z] = [top - 1.6, FRONT + 0.27];
  ball(m.round(p.net), [x, y, z], [0.27, 0.78, 0.25], 16, 0.8, ([a, b, c]) => {
    const k = 1 + 0.07 * Math.sin(b * 22 + Math.atan2(c, a) * 2);
    return [a * k, b, c * k];
  });
  for (const s of [-1, 1])
    limb(
      m.round(p.rope),
      [
        [x, y + 0.72, z],
        [x + s * 0.1, y + 1.1, FRONT + 0.16],
        [x + s * 0.17, top - 0.05, FRONT + 0.14],
        [x + s * 0.17, top + 0.03, FRONT - 0.05],
        [x + s * 0.17, top + 0.01, FRONT - 0.35],
      ],
      () => 0.04,
      6,
    );
}

function ladder(m: Model, p: Palette, x: number, top: number): void {
  const z = FRONT + 0.2;
  for (const s of [-0.4, 0.4])
    limb(
      m.round(p.iron),
      [
        [x + s, top - 0.12, FRONT],
        [x + s, top - 0.16, z],
        [x + s, top - 0.4, z],
        [x + s, FOOT, z],
      ],
      () => 0.05,
      7,
    );
  for (let y = top - 0.55; y > FOOT; y -= 0.55)
    limb(
      m.round(y < SEA + 0.5 ? p.weed : p.iron),
      [
        [x - 0.4, y, z],
        [x + 0.4, y, z],
      ],
      () => 0.042,
      6,
    );
}

/** Between two depths: the middle and half of the way. */
const middle = (z0: number, z1: number): [V3, number] => [[0, 0, (z0 + z1) / 2], (z1 - z0) / 2];

/** The slip: setts that climb between two strips of coping. */
export function slip(m: Model, p: Palette, ramp: Ramp, seed: number): void {
  const { x, w, y0, y1 } = ramp;
  const top = (at: number): number => y0 + ((y1 - y0) * (at - x)) / w;
  stones(m, p, [x, x + w], top, seed, [1]);
  const wedge = (a: number, b: number, thick: number, foot = 0): P2[] => [
    [a, foot || top(a) - thick],
    [b, foot || top(b) - thick],
    [b, top(b)],
    [a, top(a)],
  ];
  m.flat(p.core).prism(
    wedge(x + 0.02, x + w - 0.1, 0, FOOT).map(([a, b], i): P2 => [a, i > 1 ? b - 0.2 : b]),
    [0, 0, (BACK + FRONT) / 2 - 0.1],
    X,
    Y,
    (FRONT - BACK) / 2 - 0.2,
  );
  const [at, half] = middle(BACK, FRONT - 0.66);
  m.flat(p.setts).prism(wedge(x, x + w, 0.3), at, X, Y, half);
  const n = 3;
  for (let i = 0; i < n; i++) {
    const [a, b] = [x + (w * i) / n + 0.012, x + (w * (i + 1)) / n - 0.012];
    const [mid, deep] = middle(FRONT - 0.65, FRONT + 0.1);
    m.flat(p.coping[i % 2]!).prism(wedge(a, b, COPING), mid, X, Y, deep);
  }
  // Slats of iron across it: a cart would slide else.
  for (let i = 1; i < 6; i++) {
    const a = x + (w * i) / 6;
    m.flat(p.iron).prism(
      [
        [a - 0.05, top(a - 0.05) - 0.05],
        [a + 0.05, top(a + 0.05) - 0.05],
        [a + 0.05, top(a + 0.05) + 0.018],
        [a - 0.05, top(a - 0.05) + 0.018],
      ],
      at,
      X,
      Y,
      half - 0.3,
    );
  }
  weeds(m, p, x, x + w, seed);
}

/** Rain that stands on it and mirrors the lamps. `free`: from, to in depth. */
export function puddles(
  m: Model,
  p: Palette,
  [x0, x1]: P2,
  y: number,
  free: P2,
  seed: number,
): void {
  const r = dice(seed + 300);
  for (let x = x0 + r(0.8, 2); x < x1 - 1; x += r(1.6, 3.4)) {
    const [w, d] = [r(0.6, 1.5), r(0.28, 0.6)];
    const z = r(free[0] + d, free[1] - d);
    const [a1, a2] = [r(0, 6), r(0, 6)];
    const n = 30;
    const rim = Array.from({ length: n }, (_, i): V3 => {
      const a = (i / n) * TAU;
      const q =
        1 + 0.2 * Math.sin(a * 2 + a1) + 0.12 * Math.sin(a * 5 + a2) + 0.05 * Math.sin(a * 9);
      return [
        Math.min(x1 - 0.1, Math.max(x0 + 0.1, x + Math.cos(a) * w * q)),
        y + 0.006,
        Math.min(free[1], Math.max(free[0], z + Math.sin(a) * d * q)),
      ];
    });
    for (let i = 0; i < n; i++)
      m.flat(p.wet).face([[x, y + 0.006, z], rim[i]!, rim[(i + 1) % n]!], Y);
  }
}

/** A pile in the water: dark where the tide reaches, a band of iron at its head. */
export function pile(m: Model, p: Palette, x: number, z: number, top: number, r = 0.2): void {
  const from = Math.min(SEA + 0.8, top - 0.3);
  m.round(p.slime).lathe(
    [
      [FOOT, r * 0.98],
      [from, r * 1.02],
    ],
    14,
    [x, 0, z],
    "y",
  );
  m.round(p.pile).lathe(
    [
      [from, r * 1.02],
      [top - 0.04, r],
      [top, r * 0.85],
      [top, 0],
    ],
    14,
    [x, 0, z],
    "y",
  );
  m.round(p.iron).lathe(
    [
      [top - 0.3, r],
      [top - 0.29, r + 0.022],
      [top - 0.16, r + 0.022],
      [top - 0.15, r],
    ],
    16,
    [x, 0, z],
    "y",
  );
  strands(
    m,
    p,
    8,
    (d) => {
      const a = d(-1.4, 1.4);
      return [x + Math.sin(a) * r, SEA + d(0.2, 0.75), z + Math.cos(a) * r];
    },
    Math.round(x * 31 + z * 7),
  );
}

/** `hung`: on the posts of a lower one, so that the way below stays open. */
export function jetty(m: Model, p: Palette, l: Ledge, seed: number, hung: boolean): void {
  const z: P2 = [-1.35, 1.25];
  planksOf(m, p.plank, [l.x, l.x + l.w], l.y, z, seed);
  for (const q of [-0.95, 0.9])
    slab(
      m,
      p.pile,
      [l.x + 0.05, l.x + l.w - 0.05],
      [l.y - 0.42, l.y - 0.15],
      [q - 0.1, q + 0.1],
      0.03,
    );
  const posts = [l.x + 0.35, ...(l.w > 4.5 ? [l.x + l.w / 2] : []), l.x + l.w - 0.35];
  for (const x of posts) {
    slab(m, p.pile, [x - 0.13, x + 0.13], [l.y - 0.62, l.y - 0.4], [-1.5, 1.35], 0.03);
    pile(m, p, x, -1.55, l.y + (hung ? 0.55 : 0.4), 0.17);
    if (hung)
      m.flat(p.pile).prism(
        [
          [-1.5, l.y - 0.6],
          [-1.5, l.y - 1.75],
          [-1.3, l.y - 1.75],
          [0.7, l.y - 0.62],
        ],
        [x, 0, 0],
        [0, 0, 1],
        Y,
        0.07,
      );
    else pile(m, p, x, 0.92, l.y - 0.4, 0.17);
  }
  if (hung) return;
  coil(m, p, [l.x + l.w - 1, l.y, -0.95], 0.36, 3);
  // Braces below, a rope from pile to pile.
  for (let i = 0; i + 1 < posts.length; i++)
    limb(
      m.round(p.pile),
      [
        [posts[i]!, l.y - 0.5, 0.92],
        [posts[i + 1]!, SEA - 0.6, 0.92],
      ],
      () => 0.075,
      6,
    );
}

/** A bollard of cast iron, behind the way. */
export function bollard(m: Model, p: Palette, x: number, y: number, z: number): void {
  m.round(p.iron).lathe(
    [
      [0, 0.44],
      [0.07, 0.44],
      [0.11, 0.3],
      [0.5, 0.24],
      [0.66, 0.3],
      [0.72, 0.4],
      [0.82, 0.41],
      [0.92, 0.3],
      [0.95, 0],
    ],
    26,
    [x, y, z],
    "y",
  );
  for (let k = 0; k < 3; k++)
    limb(
      m.round(p.rope),
      Array.from({ length: 21 }, (_, i): V3 => {
        const a = (i / 20) * TAU;
        const q = 0.32;
        return [x + Math.sin(a) * q, y + 0.2 + k * 0.11, z + Math.cos(a) * q];
      }),
      () => 0.058,
      6,
    );
}

/** Whether a jetty hangs over another one. */
export const isHung = (level: Level, l: Ledge): boolean =>
  level.ledges.some(
    (o) => o !== l && o.stuff === l.stuff && o.y < l.y && o.x < l.x + l.w && o.x + o.w > l.x,
  );
