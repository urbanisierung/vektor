/** The wagons: coaches with lit windows, goods wagons, the tender, what hangs between them. */
import type { V3 } from "@vektor/shell";
import type { Ledge, Level, Solid } from "../../core/level";
import { ball } from "../../look/forms";
import type { Kit, Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { limb } from "../foes/shape";
import {
  axle,
  BED,
  type Car,
  HALF,
  lantern,
  lining,
  type P2,
  type Palette,
  planksOf,
  RAIL,
  roofing,
  slab,
  slack,
  tea,
  TAU,
  WHEEL,
} from "./plan";
import { Model as Shape } from "../../look/kit";

/** A window with a round head, its curtains, and what stands on the table behind it. */
function pane(
  m: Model,
  p: Palette,
  x: number,
  [y0, y1]: P2,
  half: number,
  z: number,
  r: ReturnType<typeof dice>,
): void {
  const lit = r();
  const glass = lit < 0.66 ? p.pane : lit < 0.86 ? p.low : p.glass;
  const bow = 0.3;
  const outline = (d: number): P2[] => {
    const [h, top] = [half + d, y1 + d];
    return [
      [-h, y0 - d],
      [h, y0 - d],
      [h, top - bow],
      [h * 0.72, top - bow * 0.32],
      [h * 0.3, top],
      [-h * 0.3, top],
      [-h * 0.72, top - bow * 0.32],
      [-h, top - bow],
    ];
  };
  m.flat(p.brass).face(
    outline(0.09).map(([a, b]): V3 => [x + a, b, z + 0.03]),
    [0, 0, 1],
  );
  m.flat(glass === p.pane ? p.deep : glass).face(
    outline(0).map(([a, b]): V3 => [x + a, b, z + 0.04]),
    [0, 0, 1],
  );
  slab(m, p.brass, [x - half - 0.16, x + half + 0.16], [y0 - 0.2, y0 - 0.09], [z, z + 0.16], 0.02);
  if (glass === p.glass) return;
  // The room behind it: the wall gets brighter towards the lamp, under the ceiling it is dim.
  const inside = [p.pane, p.warm, p.low];
  if (glass === p.pane)
    for (let k = 0; k < 5; k++) {
      const [u, v] = [half * (0.94 - k * 0.15), (y1 - y0) * (0.8 - k * 0.12)];
      m.flat(k < 2 ? inside[1]! : inside[0]!).face(
        Array.from({ length: 14 }, (_, i): V3 => {
          const a = (i / 14) * TAU;
          return [
            x + Math.cos(a) * u,
            y0 + (y1 - y0) * 0.36 + Math.sin(a) * v * 0.72,
            z + 0.042 + k * 0.002,
          ];
        }).map(([a, b, c]): V3 => [a, Math.max(y0, Math.min(y1 - 0.02, b)), c]),
        [0, 0, 1],
      );
    }
  // A luggage net under the ceiling.
  slab(m, p.dusk, [x - half * 0.8, x + half * 0.8], [y1 - 0.62, y1 - 0.55], [z + 0.05, z + 0.06]);
  // Curtains, drawn aside, in folds.
  const tones = [p.curtain, p.fold, p.curtain, p.shade];
  const rows = 5;
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < rows; k++) {
        const at = (u: number, v: number): V3 => {
          const wide = half * (0.52 - 0.24 * Math.sin(Math.min(1, (1 - v) * 1.5) * Math.PI * 0.5));
          return [x + s * (half - wide * u), y0 + (y1 - 0.14 - y0) * v, z + 0.075];
        };
        const [u0, u1, v0, v1] = [i / 8, (i + 1) / 8, k / rows, (k + 1) / rows];
        m.flat(tones[i % 4]!).face([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], [0, 0, 1]);
      }
  for (let i = 0; i < 18; i++) {
    const [a, b] = [-half + (2 * half * i) / 18, -half + (2 * half * (i + 1)) / 18];
    const hang = 0.24 + 0.05 * Math.sin((i / 18) * TAU * 3);
    m.flat(i % 2 ? p.lace : p.warm).face(
      [
        [x + a, y1 - 0.12 - hang, z + 0.09],
        [x + b, y1 - 0.12 - hang, z + 0.09],
        [x + b, y1 - 0.1 - (Math.abs(b) > half * 0.8 ? 0.12 : 0), z + 0.09],
        [x + a, y1 - 0.1 - (Math.abs(a) > half * 0.8 ? 0.12 : 0), z + 0.09],
      ],
      [0, 0, 1],
    );
  }
  if (r() < 0.6) {
    // A lamp on the table.
    const at = x + r(-0.2, 0.2);
    const y = y0 + (y1 - y0) * 0.42;
    slab(m, p.soot, [at - 0.03, at + 0.03], [y0, y], [z + 0.045, z + 0.06]);
    m.flat(p.lamp).face(
      [
        [at - 0.24, y, z + 0.06],
        [at + 0.24, y, z + 0.06],
        [at + 0.12, y + 0.3, z + 0.06],
        [at - 0.12, y + 0.3, z + 0.06],
      ],
      [0, 0, 1],
    );
  } else if (r() < 0.75) {
    // Somebody who reads, or sleeps.
    const [at, y] = [x + r(-0.35, 0.35), y0 + (y1 - y0) * r(0.36, 0.52)];
    traveller(m, p, at, y - 0.45, z + 0.05, r() < 0.5 ? -1 : 1, r() < 0.5);
  }
}

/** Somebody of the kettle's kind against the light: a pot with a spout, a handle and a lid, perhaps a hat. */
export function traveller(
  m: Model,
  p: Palette,
  x: number,
  y: number,
  z: number,
  look: number,
  hat: boolean,
  size = 1,
): void {
  const soot = m.round(p.soot);
  const at = (a: number, b: number): V3 => [x + look * a * size, y + b * size, z];
  ball(soot, at(0, 0), [0.4 * size, 0.36 * size, 0.02], 18);
  ball(soot, at(0, -0.22), [0.44 * size, 0.24 * size, 0.02], 16);
  // The spout is its nose.
  limb(
    soot,
    [at(0.3, -0.12), at(0.5, 0), at(0.56, 0.16), at(0.68, 0.24)],
    [0.1 * size, 0.075 * size, 0.055 * size, 0.045 * size],
    6,
  );
  limb(
    soot,
    Array.from({ length: 8 }, (_, i): V3 => {
      const a = Math.PI * (0.35 + (i / 7) * 1.25);
      return at(-0.36 + Math.cos(a) * 0.24, 0 + Math.sin(a) * 0.24);
    }),
    () => 0.036 * size,
    6,
  );
  ball(soot, at(0, 0.34), [0.24 * size, 0.07 * size, 0.02], 12);
  if (hat) {
    ball(soot, at(0, 0.42), [0.42 * size, 0.045 * size, 0.02], 14);
    ball(soot, at(0, 0.54), [0.23 * size, 0.17 * size, 0.02], 14);
  } else ball(soot, at(0, 0.45), [0.07 * size, 0.07 * size, 0.02], 10);
}

/** What carries a wagon: beams, springs, a box for tools. */
function frame(m: Model, p: Palette, { x, w }: Car): void {
  const [x0, x1] = [x, x + w];
  for (const z of [-1.9, 1.9]) {
    slab(m, p.black, [x0 + 0.1, x1 - 0.1], [-0.5, 0.05], [z - 0.12, z + 0.12], 0.03);
    // A truss underneath.
    limb(
      m.round(p.iron),
      [
        [x0 + 7, -0.4, z],
        [x0 + 10, -1.5, z],
        [x1 - 10, -1.5, z],
        [x1 - 7, -0.4, z],
      ],
      () => 0.07,
      6,
    );
  }
  slab(m, p.soot, [x0 + 0.1, x1 - 0.1], [-0.4, 0.02], [-1.8, 1.8]);
  for (const c of axles({ x, w }))
    for (const z of [-1.95, 1.95]) {
      slab(m, p.black, [c - 0.3, c + 0.3], [RAIL + WHEEL - 0.3, -0.5], [z - 0.1, z + 0.14], 0.04);
      for (let k = 0; k < 4; k++)
        slab(
          m,
          p.iron,
          [c - 0.95 + k * 0.16, c + 0.95 - k * 0.16],
          [-1.02 - k * 0.11, -0.93 - k * 0.11],
          [z - 0.09, z + 0.16],
          0.015,
        );
    }
}
/** Where the axles of a wagon are. */
export const axles = ({ x, w }: { x: number; w: number }): number[] => [
  x + 2.6,
  x + 5.8,
  x + w - 5.8,
  x + w - 2.6,
];

function buffers(m: Model, p: Palette, x: number, s: number): void {
  for (const z of [-1.35, 1.35])
    m.round(p.steel).lathe(
      (
        [
          [0, 0.26],
          [0.35, 0.22],
          [0.36, 0.13],
          [0.8, 0.13],
          [0.82, 0.42],
          [0.9, 0.42],
          [0.96, 0.25],
          [0.97, 0],
        ] as const
      )
        .map(([a, r]): P2 => [a * s, r])
        .toSorted((a, b) => (s > 0 ? 0 : a[0] - b[0])),
      16,
      [x, -0.25, z],
      "x",
    );
}

/** Between two wagons: buffers, the coupling, hoses. */
export function coupling(m: Model, p: Palette, x0: number, x1: number): void {
  buffers(m, p, x0, 1);
  buffers(m, p, x1, -1);
  const y = -0.35;
  slack(m, p.iron, [x0, y, 0], [x1, y, 0], 0.35, 0.09);
  const c = (x0 + x1) / 2;
  for (let i = -2; i <= 2; i++)
    ball(
      m.round(p.iron),
      [c + i * 0.4, y - 0.34 + 0.05 * i * i * 0.4, 0],
      [0.24, 0.16, i % 2 ? 0.07 : 0.17],
      10,
    );
  for (const z of [-0.6, 0.62]) slack(m, p.rubber, [x0, 0.2, z], [x1, 0.2, z], 1.1, 0.085);
}

/** Torpedoes on a roof that draw the bad air out. */
function vent(m: Model, p: Palette, x: number, y: number, z: number): void {
  m.round(p.rib).lathe(
    [
      [y - 0.2, 0.13],
      [y + 0.16, 0.12],
    ],
    12,
    [x, 0, z],
    "y",
  );
  m.round(p.rib).lathe(
    [
      [-0.5, 0],
      [-0.48, 0.1],
      [-0.3, 0.17],
      [-0.12, 0.2],
      [0.12, 0.2],
      [0.3, 0.17],
      [0.48, 0.1],
      [0.5, 0],
    ],
    14,
    [x, y + 0.3, z],
    "x",
  );
}

export function coach(m: Model, p: Palette, car: Car, level: Level, seed: number): void {
  const { x, w, top } = car;
  const [x0, x1] = [x, x + w];
  const r = dice(seed * 7 + 2);
  const body = seed % 2 ? p.wine : p.green;
  roofing(m, p, [x0, x1], top, 0);
  const z = HALF;
  slab(m, body, [x0, x1], [0, top - 0.55], [-z, z], 0.03);
  // Boards over the windows, a waist, a foot; between them gold.
  slab(m, p.cream, [x0, x1], [top - 0.86, top - 0.62], [z, z + 0.05], 0.015);
  slab(m, p.gold, [x0, x1], [top - 0.92, top - 0.87], [z, z + 0.06]);
  const sill = top - 3.6;
  slab(m, p.gold, [x0, x1], [sill - 0.5, sill - 0.42], [z, z + 0.05]);
  slab(m, p.black, [x0, x1], [0, 0.3], [z, z + 0.05], 0.02);
  const n = Math.floor((w - 2.6) / 2.65);
  const step = (w - 2.6) / n;
  for (let i = 0; i < n; i++) {
    const c = x0 + 1.3 + step * (i + 0.5);
    pane(m, p, c, [sill, top - 1.1], 0.86, z, r);
    lining(m, p.gold, [c - step / 2 + 0.14, c + step / 2 - 0.14], [0.55, sill - 0.75], z);
  }
  // Doors at both ends, with a handle and steps.
  for (const c of [x0 + 0.72, x1 - 0.72]) {
    lining(m, p.gold, [c - 0.5, c + 0.5], [0.4, top - 1.05], z, 0.02);
    slab(m, p.low, [c - 0.32, c + 0.32], [sill + 0.2, top - 1.3], [z, z + 0.035]);
    m.round(p.brass).pipe(
      [
        [c + 0.42, sill - 0.3, z + 0.12],
        [c + 0.42, sill + 0.7, z + 0.12],
      ],
      0.04,
      6,
    );
    for (const y of [-0.8, -1.7])
      slab(m, p.iron, [c - 0.5, c + 0.5], [y, y + 0.09], [z - 0.3, z + 0.45], 0.02);
  }
  // On its ends a window, and a ladder up to the roof.
  for (const [e, s] of [
    [x0, -1],
    [x1, 1],
  ] as const) {
    slab(m, p.low, [e - 0.03, e + 0.03], [top - 3.2, top - 1.5], [-0.5, 0.5]);
    for (const q of [0.95, 1.6])
      limb(
        m.round(p.iron),
        [
          [e + s * 0.2, 0.2, q],
          [e + s * 0.2, top - 0.35, q],
        ],
        () => 0.045,
        6,
      );
    for (let y = 0.6; y < top - 0.5; y += 0.55)
      m.round(p.iron).pipe(
        [
          [e + s * 0.2, y, 0.95],
          [e + s * 0.2, y, 1.6],
        ],
        0.035,
        5,
      );
  }
  // A low lantern roof behind the way, its panes lit from below.
  const raised = level.solids.filter((s) => s.y >= top && s.x >= x0 && s.x < x1);
  const free = (a: number): boolean => !raised.some((s) => a > s.x - 1.4 && a < s.x + s.w + 1.4);
  for (let a = x0 + 1.6; a < x1 - 3; a += 2.5) {
    if (!free(a) || !free(a + 2.5)) continue;
    const [b0, b1] = [a, a + 2.5];
    slab(m, body, [b0, b1], [top - 0.3, top + 0.5], [-2.2, -1.42]);
    slab(m, p.roof, [b0, b1], [top + 0.5, top + 0.62], [-2.34, -1.28], 0.04);
    slab(m, p.brass, [b0, b1], [top + 0.45, top + 0.5], [-1.44, -1.39]);
    for (const q of [0.66, 1.84])
      slab(
        m,
        r() < 0.75 ? p.low : p.glass,
        [a + q - 0.48, a + q + 0.48],
        [top + 0.08, top + 0.4],
        [-1.44, -1.4],
        0.01,
      );
  }
  for (let a = x0 + 4.1; a < x1 - 2; a += 5) if (free(a)) vent(m, p, a, top + 0.62, -1.85);
  frame(m, p, car);
}

/** The raised roof in the middle of a coach: two units of lit glass. */
export function clerestory(m: Model, p: Palette, s: Solid): void {
  const [x0, x1, top] = [s.x, s.x + s.w, s.y + s.h];
  roofing(m, p, [x0, x1], top, s.y - 0.3, 0.68);
  const z = 1.45;
  slab(m, p.wine, [x0, x1], [s.y - 0.3, top - 0.4], [-z, z], 0.02);
  slab(m, p.gold, [x0, x1], [top - 0.62, top - 0.55], [z, z + 0.05]);
  slab(m, p.gold, [x0, x1], [s.y + 0.14, s.y + 0.21], [z, z + 0.05]);
  const n = Math.round(s.w / 1.5);
  const step = s.w / n;
  for (let i = 0; i < n; i++) {
    const c = x0 + step * (i + 0.5);
    slab(m, p.brass, [c - 0.58, c + 0.58], [s.y + 0.32, top - 0.72], [z - 0.02, z + 0.04], 0.02);
    slab(m, p.pane, [c - 0.5, c + 0.5], [s.y + 0.4, top - 0.8], [z, z + 0.055]);
    for (const q of [-0.17, 0.17])
      slab(m, p.brass, [c + q - 0.02, c + q + 0.02], [s.y + 0.4, top - 0.8], [z, z + 0.08]);
  }
  for (const [e, d] of [
    [x0, -1],
    [x1, 1],
  ] as const)
    slab(
      m,
      p.pane,
      [Math.min(e, e + d * 0.03), Math.max(e, e + d * 0.03)],
      [s.y + 0.45, top - 0.75],
      [-0.9, 0.9],
    );
}

/** Boards between iron stanchions, a deck of planks that one walks on. */
export function goods(m: Model, p: Palette, car: Car, seed: number): void {
  const { x, w, top } = car;
  const [x0, x1] = [x, x + w];
  const z = 2.2;
  planksOf(m, p.deck, [x0, x1], top, [-z - 0.05, z + 0.12], seed + 4, 0.56);
  slab(m, p.soot, [x0 + 0.1, x1 - 0.1], [0, top - 0.16], [-z + 0.1, z - 0.1]);
  slab(m, p.iron, [x0, x1], [top - 0.46, top - 0.15], [z - 0.1, z + 0.06], 0.03);
  const wide = 0.52;
  const paint = seed % 2 ? p.red : p.plank;
  for (let y = top - 0.48; y > 0.05; y -= wide)
    slab(m, paint, [x0 + 0.02, x1 - 0.02], [Math.max(0, y - wide + 0.03), y], [-z, z], 0.025);
  const n = Math.round(w / 3.1);
  for (let i = 0; i <= n; i++) {
    const c = Math.max(x0 + 0.13, Math.min(x1 - 0.13, x0 + (w * i) / n));
    slab(m, p.black, [c - 0.12, c + 0.12], [-0.2, top - 0.16], [z, z + 0.14], 0.03);
    for (let y = 0.35; y < top - 0.3; y += 0.7)
      ball(m.round(p.iron), [c, y, z + 0.15], [0.055, 0.055, 0.04], 8);
    if (i < n && i % 2 === 0)
      limb(
        m.round(p.black),
        [
          [c + 0.1, 0.1, z + 0.06],
          [c + w / n - 0.1, top - 0.45, z + 0.06],
        ],
        () => 0.055,
        6,
      );
  }
  // Stakes along the back with a rope from one to the next.
  let last: V3 | null = null;
  for (let c = x0 + 1; c < x1; c += 3.6) {
    limb(
      m.round(p.batten),
      [
        [c, top - 0.4, -z - 0.05],
        [c, top + 1.15, -z - 0.05],
      ],
      [0.085, 0.07],
      8,
    );
    const to: V3 = [c, top + 0.98, -z - 0.05];
    if (last) slack(m, p.rope, last, to, 0.24, 0.045);
    last = to;
  }
  frame(m, p, car);
}

/** Its tank in the engine's colours, and the coal in it. */
export function tender(m: Model, p: Palette, s: Solid): void {
  const [x0, x1, top] = [s.x, s.x + s.w, s.y + s.h];
  const z = 2.15;
  slab(m, p.green, [x0, x1], [s.y, top - 0.62], [-z, z], 0.04);
  lining(m, p.gold, [x0 + 0.4, x1 - 0.4], [s.y + 0.4, top - 1], z);
  lining(m, p.gold, [x0 + 0.55, x1 - 0.55], [s.y + 0.55, top - 1.15], z, 0.012);
  for (const q of [z, -z]) {
    slab(m, p.green, [x0, x1], [top - 0.66, top - 0.12], [q - 0.05, q + 0.05], 0.03);
    m.round(p.brass).pipe(
      [
        [x0, top - 0.12, q],
        [x1, top - 0.12, q],
      ],
      0.075,
      8,
    );
  }
  for (const c of [x0 + 0.12, x1 - 0.12])
    slab(m, p.green, [c - 0.1, c + 0.1], [s.y, top - 0.02], [-z, z], 0.03);
  slab(m, p.coal, [x0 + 0.2, x1 - 0.2], [top - 0.7, top - 0.3], [-z + 0.1, z - 0.1]);
  const r = dice(31);
  for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.46)
    for (let q = -1.66; q < 1.7; q += 0.41) {
      const size = r(0.3, 0.44);
      const heap = q * q * 0.055;
      const [a, b] = [r(0, 6), r(0, 6)];
      ball(
        m.flat(p.coal),
        [x + r(-0.12, 0.12), top - size * 0.8 - heap - r(0, 0.05), q + r(-0.12, 0.12)],
        [size, size * 0.86, size],
        6,
        0.75,
        ([u, v, k]) => [
          u * (1 + 0.24 * Math.sin(a + k * 6)),
          v * (1 + 0.1 * Math.sin(b + u * 5)),
          k * (1 + 0.24 * Math.cos(a + u * 6)),
        ],
      );
    }
}

/** A cabin over the roof from which the guard looks out along the train; the door that shuts the way goes up into it. */
export function lookout(m: Model, p: Palette, s: Solid, floor: number): void {
  const [x0, x1, z] = [s.x, s.x + s.w, 1.6];
  for (const x of [x0 + 0.18, x1 - 0.18]) {
    slab(m, p.iron, [x - 0.15, x + 0.15], [floor - 0.4, s.y], [-z - 0.32, -z - 0.02], 0.03);
    slab(m, p.iron, [x - 0.32, x + 0.32], [floor - 0.4, floor + 0.12], [-z - 0.5, -z + 0.1], 0.03);
    m.flat(p.iron).prism(
      [
        [-z, s.y],
        [-z, s.y - 1.7],
        [-z + 0.2, s.y - 1.7],
        [z - 0.2, s.y - 0.16],
        [z - 0.2, s.y],
      ],
      [x, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      0.07,
    );
  }
  slab(m, p.wine, [x0, x1], [s.y, s.y + s.h], [-z, z], 0.05);
  slab(m, p.brass, [x0 - 0.1, x1 + 0.1], [s.y, s.y + 0.26], [-z - 0.1, z + 0.1], 0.05);
  for (let k = 0; k * 3.1 < s.h - 2.4; k++) {
    const y = s.y + 0.62 + k * 3.1;
    for (const c of [x0 + 0.8, x1 - 0.8]) {
      slab(m, p.brass, [c - 0.6, c + 0.6], [y, y + 1.7], [z - 0.02, z + 0.05], 0.03);
      slab(m, p.pane, [c - 0.5, c + 0.5], [y + 0.1, y + 1.6], [z, z + 0.065]);
      slab(m, p.brass, [c - 0.03, c + 0.03], [y, y + 1.7], [z, z + 0.1]);
      slab(m, p.brass, [c - 0.5, c + 0.5], [y + 1.08, y + 1.13], [z, z + 0.1]);
    }
    slab(m, p.gold, [x0, x1], [y + 1.98, y + 2.06], [z, z + 0.05]);
    slab(m, p.gold, [x0, x1], [y + 2.36, y + 2.44], [z, z + 0.05]);
  }
  for (const e of [x0 - 0.03, x1 + 0.03])
    slab(m, p.pane, [e - 0.02, e + 0.02], [s.y + 0.8, s.y + 2.2], [-0.8, 0.8]);
}

/** A rack of brass with boards on it; cases lie at its back. */
export function rack(m: Model, p: Palette, l: Ledge, level: Level, seed: number): void {
  const [x0, x1, y] = [l.x, l.x + l.w, l.y];
  const footAt = (x: number): number =>
    Math.max(
      ...level.solids
        .filter((s) => x > s.x - 0.01 && x < s.x + s.w && s.y + s.h < y)
        .map((s) => s.y + s.h),
      -0.2,
    );
  const r = dice(seed + 60);
  const [z0, z1] = [-1.2, 1.1];
  const n = 5;
  const d = (z1 - z0) / n;
  for (let i = 0; i < n; i++)
    slab(
      m,
      i % 2 ? p.deck : p.batten,
      [x0, x1],
      [y - 0.13, y],
      [z0 + d * i + 0.035, z0 + d * (i + 1) - 0.035],
      0.03,
    );
  for (const x of [x0 + 0.06, x1 - 0.06])
    slab(m, p.brass, [x - 0.07, x + 0.07], [y - 0.2, y + 0.008], [z0 - 0.04, z1 + 0.05], 0.03);
  for (const x of [x0 + 0.3, x1 - 0.3]) {
    const foot = footAt(x);
    const z = z0 - 0.12;
    m.round(p.brass).lathe(
      [
        [foot - 0.12, 0.28],
        [foot + 0.1, 0.26],
        [foot + 0.16, 0.11],
        [foot + 0.5, 0.085],
        [y - 0.95, 0.075],
        [y - 0.9, 0.13],
        [y - 0.8, 0.13],
        [y - 0.75, 0.075],
        [y + 0.72, 0.06],
        [y + 0.75, 0.11],
        [y + 0.86, 0.12],
        [y + 0.95, 0],
      ],
      14,
      [x, 0, z],
      "y",
    );
    // An arm to the front, with a curl under it.
    limb(
      m.round(p.brass),
      Array.from({ length: 12 }, (_, i): V3 => {
        const t = i / 11;
        return [x, y - 0.2 - 0.85 * (1 - Math.sin((t * Math.PI) / 2)), z + (z1 - z - 0.1) * t];
      }),
      () => 0.05,
      7,
    );
  }
  for (const h of [0.36, 0.7])
    m.round(p.brass).pipe(
      [
        [x0 + 0.3, y + h, z0 - 0.12],
        [x1 - 0.3, y + h, z0 - 0.12],
      ],
      0.035,
      6,
    );
  // Cases, flat enough to be scenery only.
  let x = x0 + 0.5;
  while (x < x1 - 1.4) {
    const w = r(0.8, 1.35);
    if (r() < 0.62) {
      const h = r(0.4, 0.62);
      const kind = r();
      const skin = kind < 0.4 ? p.leather : kind < 0.7 ? p.green : p.wine;
      slab(m, skin, [x, x + w], [y, y + h], [z0 + 0.02, z0 + 0.36], 0.05);
      for (const q of [0.22, 0.78])
        slab(
          m,
          p.batten,
          [x + w * q - 0.045, x + w * q + 0.045],
          [y, y + h + 0.012],
          [z0 + 0.01, z0 + 0.375],
          0.01,
        );
      slab(
        m,
        p.brass,
        [x + w / 2 - 0.07, x + w / 2 + 0.07],
        [y + h * 0.6, y + h * 0.78],
        [z0 + 0.36, z0 + 0.39],
      );
      limb(
        m.round(p.leather),
        [-1, -0.6, 0.6, 1].map((t, i): V3 => [
          x + w / 2 + t * 0.17,
          y + h + (i % 3 ? 0.13 : 0),
          z0 + 0.19,
        ]),
        () => 0.028,
        6,
      );
    }
    x += w + r(0.15, 0.7);
  }
}

/** Posts with lanterns at the back edge of what has no light of its own. Returns where the flames are. */
export function lanterns(m: Model, p: Palette, spots: readonly P2[]): V3[] {
  return spots.map(([x, y]) => {
    const z = -2.15;
    limb(
      m.round(p.iron),
      [
        [x, y - 0.3, z],
        [x, y + 2.6, z],
        [x + 0.08, y + 2.95, z + 0.06],
        [x + 0.38, y + 3.08, z + 0.2],
        [x + 0.62, y + 2.9, z + 0.3],
      ],
      () => 0.06,
      8,
    );
    lantern(m, tea(p), [x + 0.62, y + 2.88, z + 0.3], 1.1);
    return [x + 0.62, y + 2.2, z + 0.75];
  });
}

/** All wheels under the wagons, and how they turn. */
export function wheels(kit: Kit, p: Palette, cars: readonly Car[]) {
  const shape = new Shape();
  axle(shape, p, WHEEL, 1.55, 8);
  const at = cars.filter((c) => c.kind !== "engine").flatMap(axles);
  const first = kit.mover(shape, at.length);
  return (turn: number, cx: number, reach: number): void => {
    for (let i = 0; i < at.length; i++) {
      if (Math.abs(at[i]! - cx) > reach) kit.hide(first + i);
      else kit.put(first + i, at[i]!, RAIL + WHEEL, 0, 0, 0, -(turn / WHEEL) % TAU);
    }
  };
}

/** Under everything, from end to end: the rails of our track and of the one beside it. */
export function rails(m: Model, p: Palette, x0: number, x1: number): void {
  for (const c of [0, -9.6])
    for (const z of [c - 1.55, c + 1.55]) {
      slab(m, p.steel, [x0, x1], [RAIL - 0.12, RAIL], [z - 0.13, z + 0.13], 0.04);
      slab(m, p.iron, [x0, x1], [BED + 0.1, RAIL - 0.1], [z - 0.05, z + 0.05]);
      slab(m, p.iron, [x0, x1], [BED + 0.1, BED + 0.24], [z - 0.24, z + 0.24]);
    }
}
