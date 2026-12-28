/** The palm house itself: arcades of white cast iron, panes with breath on them, a gallery, ribs that bend over everything. */
import type { MaterialId } from "@vektor/engine";
import { breathe, type V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { limb } from "../foes/shape";
import { BAY, COLUMNS, type Stock, WALL } from "./stock";

type P2 = readonly [number, number];
/** A box by its ends. */
export function slab(
  model: Model,
  material: MaterialId,
  [x0, x1]: P2,
  [y0, y1]: P2,
  [z0, z1]: P2,
  bevel = 0,
): void {
  model
    .flat(material)
    .box(
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
      bevel,
    );
}
/** A flat bar bent around a middle, in the plane of the wall. */
function arc(
  model: Model,
  material: MaterialId,
  [x, y, z]: V3,
  r: number,
  [from, to]: P2,
  [wide, deep]: P2,
  n = 20,
): void {
  const rows = [
    [r - wide, z - deep],
    [r - wide, z + deep],
    [r + wide, z + deep],
    [r + wide, z - deep],
    [r - wide, z - deep],
  ].map(([q, d]) =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = from + ((to - from) * i) / n;
      return [x + Math.cos(a) * q!, y + Math.sin(a) * q!, d!];
    }),
  );
  model.round(material).grid(rows.toReversed());
}

/** Where the lower arches begin, the gallery's floor, where the upper ones begin, where the roof begins. */
const SPRING = 7;
const GALLERY = 14.4;
const UPPER = 21;
const EAVES = 28;
const HALF = BAY / 2 - 0.45;

/** One field of the wall between two posts; its left post belongs to it. */
function field(s: Stock): Model {
  const m = new Model();
  // Plinth of brick with a sill of stone; hot pipes run along it.
  slab(m, s.brick, [-6, 6], [-9, 0.3], [-0.9, 0.5]);
  slab(m, s.stone, [-6, 6], [0.3, 0.7], [-1, 0.75], 0.08);
  // The post: a half column with foot, ring and leaf.
  slab(m, s.white, [-6.45, -5.55], [0.7, 2.1], [-0.4, 0.7], 0.1);
  turned(
    m.round(s.white),
    [-6, 0, 0.1],
    [
      [2.1, 0.46],
      [2.25, 0.46],
      [2.4, 0.33],
      [SPRING - 1.1, 0.29],
      [SPRING - 1, 0.42],
      [SPRING - 0.85, 0.42],
      [SPRING - 0.75, 0.32],
      [SPRING - 0.1, 0.55],
      [SPRING, 0.6],
      [SPRING + 0.15, 0.6],
    ],
    14,
  );
  slab(m, s.white, [-6.3, -5.7], [SPRING, UPPER + HALF + 1], [-0.35, 0.3], 0.06);
  const tier = (foot: number, spring: number): void => {
    for (let i = 1; i < 10; i++) {
      const x = -6 + i * 1.2;
      const strong = i % 5 === 0;
      slab(
        m,
        s.white,
        [x - (strong ? 0.12 : 0.055), x + (strong ? 0.12 : 0.055)],
        [foot, spring],
        [-0.1, 0.12],
      );
    }
    for (const y of [foot + (spring - foot) * 0.36, foot + (spring - foot) * 0.72])
      slab(m, s.white, [-5.7, 5.7], [y - 0.07, y + 0.07], [-0.09, 0.14]);
    slab(m, s.white, [-5.7, 5.7], [spring - 0.13, spring + 0.13], [-0.14, 0.2], 0.03);
    // A fan of bars in the arch.
    arc(m, s.white, [0, spring, 0], HALF, [0, Math.PI], [0.17, 0.24], 28);
    arc(m, s.white, [0, spring, 0], 1.5, [0, Math.PI], [0.08, 0.13], 14);
    arc(m, s.white, [0, spring, 0], 3.6, [0, Math.PI], [0.06, 0.1], 20);
    for (let i = 1; i < 10; i++) {
      const a = (i / 10) * Math.PI;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      limb(
        m.round(s.white),
        [
          [c * 1.5, spring + d * 1.5, 0.02],
          [c * HALF, spring + d * HALF, 0.02],
        ],
        [0.06, 0.06],
        4,
      );
    }
    // Rings that get smaller fill the corners.
    for (const side of [-1, 1])
      for (const [x, y, r] of [
        [4.55, 4.55, 0.82],
        [5.25, 3.1, 0.42],
        [3.1, 5.25, 0.42],
      ] as const)
        arc(m, s.white, [side * x, spring + y, 0], r, [0, Math.PI * 2], [0.055, 0.09], 18);
  };
  tier(0.7, SPRING);
  tier(GALLERY + 0.3, UPPER);
  // The gallery: a deck on brackets, a railing of loops.
  slab(m, s.white, [-6, 6], [SPRING + HALF + 0.35, SPRING + HALF + 0.75], [-0.4, 0.45], 0.05);
  slab(m, s.white, [-6, 6], [GALLERY - 0.3, GALLERY], [-0.4, 3.2], 0.05);
  slab(m, s.shade, [-6, 6], [GALLERY - 0.75, GALLERY - 0.3], [2.75, 3], 0.03);
  for (const x of [-6, 0]) {
    limb(
      m.round(s.white),
      Array.from({ length: 9 }, (_, i): V3 => {
        const a = (i / 8) * (Math.PI / 2);
        return [x, GALLERY - 0.4 - 3 * (1 - Math.sin(a)), 0.3 + 2.6 * (1 - Math.cos(a))];
      }),
      () => 0.1,
      6,
    );
    arc(m, s.white, [x, GALLERY - 1.2, 1.2], 0.42, [0, Math.PI * 2], [0.05, 0.05], 12);
  }
  slab(m, s.white, [-6, 6], [GALLERY + 2, GALLERY + 2.16], [2.85, 3.1], 0.05);
  slab(m, s.white, [-6, 6], [GALLERY + 0.3, GALLERY + 0.4], [2.92, 3.04]);
  for (let i = 0; i < 10; i++) {
    const x = -6 + i * 1.2;
    slab(m, s.white, [x - 0.05, x + 0.05], [GALLERY, GALLERY + 2], [2.93, 3.03]);
    arc(m, s.white, [x + 0.6, GALLERY + 1.42, 2.98], 0.5, [0, Math.PI * 2], [0.035, 0.035], 14);
    arc(m, s.white, [x + 0.6, GALLERY + 0.4, 2.98], 0.5, [0, Math.PI], [0.035, 0.035], 8);
  }
  slab(m, s.white, [-6, 6], [EAVES - 0.7, EAVES], [-0.5, 0.6], 0.08);
  return m;
}

/** The roof over it, for the light: it is seldom in the picture. `z` counts from the wall. */
const bend = (t: number): P2 => {
  const a = t * Math.PI * 0.5;
  return [27 * (1 - Math.cos(a)), EAVES + 15 * Math.sin(a)];
};
function vault(s: Stock): Model {
  const m = new Model();
  for (const [x, r] of [
    [-6, 0.3],
    [-2, 0.13],
    [2, 0.13],
  ] as const)
    limb(
      m.round(s.far),
      Array.from({ length: 13 }, (_, i): V3 => {
        const [z, y] = bend(i / 12);
        return [x, y, z];
      }),
      () => r,
      5,
    );
  for (let i = 1; i <= 8; i++) {
    const [z, y] = bend(i / 8);
    m.flat(s.far).box([0, y, z], [6, 0.12, 0.12]);
  }
  return m;
}

/** Slim columns that carry an arcade in the middle of the house. */
function column(s: Stock): Model {
  const m = new Model();
  const top = 17;
  turned(
    m.round(s.white),
    [0, 0, 0],
    [
      [-9, 0.62],
      [0.9, 0.62],
      [1.1, 0.7],
      [1.3, 0.7],
      [1.5, 0.44],
      [1.8, 0.46],
      [2, 0.33],
      [6, 0.31],
      [6.05, 0.42],
      [6.3, 0.42],
      [6.35, 0.3],
      [top - 1.8, 0.27],
      [top - 1.75, 0.4],
      [top - 1.55, 0.4],
      [top - 1.5, 0.3],
      [top - 0.5, 0.62],
      [top - 0.3, 0.74],
      [top, 0.74],
    ],
    16,
  );
  // Leaves of the capital.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    limb(
      m.round(s.white),
      [
        [c * 0.3, top - 1.45, d * 0.3],
        [c * 0.46, top - 0.9, d * 0.46],
        [c * 0.72, top - 0.55, d * 0.72],
        [c * 0.8, top - 0.72, d * 0.8],
      ],
      [0.1, 0.12, 0.08, 0.04],
      5,
    );
  }
  slab(m, s.white, [-6, 6], [top + 5.6, top + 6.2], [-0.3, 0.3], 0.06);
  slab(m, s.white, [-0.25, 0.25], [top, top + 5.7], [-0.25, 0.25]);
  for (const side of [-1, 1]) {
    arc(
      m,
      s.white,
      [side * 6, top, 0],
      5.6,
      side > 0 ? [Math.PI / 2, Math.PI] : [0, Math.PI / 2],
      [0.16, 0.2],
      14,
    );
    for (const [x, y, r] of [
      [1.25, 4.5, 0.95],
      [0.75, 2.9, 0.5],
      [2.75, 5.1, 0.42],
    ] as const)
      arc(m, s.white, [side * x, top + y, 0], r, [0, Math.PI * 2], [0.06, 0.08], 16);
  }
  return m;
}

const around = (a: number, r: number): P2 => [Math.sin(a) * r, Math.cos(a) * r];

/** An iron stair that winds up to the gallery. */
function stair(s: Stock, high: number): Model {
  const m = new Model();
  const steps = Math.round(high / 0.75);
  const turn = 0.42;
  limb(
    m.round(s.white),
    [
      [0, -3, 0],
      [0, high + 2.4, 0],
    ],
    [0.24, 0.24],
    12,
  );
  ball(m.round(s.brass), [0, high + 2.6, 0], [0.32, 0.32, 0.32], 14);
  const rail: V3[] = [];
  const hem: V3[] = [];
  for (let i = 0; i <= steps; i++) {
    const [a0, a1] = [i * turn, (i + 1.08) * turn];
    const y = (i / steps) * high;
    const outline = [
      around(a0, 0.2),
      around(a0, 2.7),
      around((a0 + a1) / 2, 2.76),
      around(a1, 2.7),
      around(a1, 0.2),
    ];
    m.flat(s.white).prism(
      outline.map(([x, z]) => [x, -z] as P2),
      [0, y - 0.05, 0],
      [1, 0, 0],
      [0, 0, -1],
      0.05,
    );
    const [px, pz] = around(a0 + 0.1, 2.62);
    limb(
      m.round(s.white),
      [
        [px, y, pz],
        [px, y + 2.2, pz],
      ],
      [0.045, 0.045],
      5,
    );
    rail.push([px, y + 2.2, pz]);
    hem.push([px, y - 0.14, pz]);
  }
  limb(m.round(s.brass), rail, () => 0.08, 7);
  limb(m.round(s.white), hem, () => 0.1, 6);
  return m;
}

export const STAIRS = [104, 214] as const;

export async function buildHouse(
  kit: Kit,
  level: Level,
  s: Stock,
  floor: (x: number) => number,
): Promise<void> {
  const [from, to] = [Math.floor((level.left - 26) / BAY), Math.ceil((level.right + 26) / BAY)];
  const fields = Array.from({ length: to - from + 1 }, (_, i) => (from + i) * BAY);
  const spots = fields.map((x) => [x, 0, WALL, 0, 1] as const);
  kit.many(field(s), spots, { crease: 45 });
  await breathe();
  kit.many(vault(s), spots, { crease: 60 });
  await breathe();
  kit.many(
    column(s),
    fields.map((x) => [x + 6, 0, COLUMNS, 0, 1] as const),
    { crease: 45 },
  );
  await breathe();
  kit.many(
    stair(s, GALLERY + 3.6),
    STAIRS.map((x) => [x, floor(x), WALL + 6.2, 0.6, 1] as const),
    { crease: 45 },
  );

  await breathe();
  // Panes: clear, with breath on them where they are cold.
  const glass = new Model();
  const luck = random(77);
  const last = fields.at(-1)! + 6;
  const first = fields[0]! - 6;
  const quad = (m: MaterialId, x0: number, x1: number, y0: number, y1: number, z: number): void =>
    glass.flat(m).face(
      [
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z],
      ],
      [0, 0, 1],
    );
  quad(s.pane, first, last, 0.7, EAVES, WALL - 0.02);
  for (const x of fields)
    for (let i = 0; i < 10; i++) {
      const [x0, x1] = [x - 6 + i * 1.2, x - 4.8 + i * 1.2];
      for (const [foot, step] of [
        [0.7, 2.27],
        [GALLERY + 0.3, 2.27],
      ] as const) {
        const k = luck();
        quad(s.thin, x0, x1, foot, foot + step * (k < 0.4 ? 2 : 1), WALL + 0.02);
        quad(s.mist, x0, x1, foot, foot + step * (0.35 + 0.5 * luck()), WALL + 0.04);
        if (luck() < 0.18) quad(s.thin, x0, x1, foot + step, foot + step * 2, WALL + 0.05);
      }
    }
  kit.place(glass, false);
}
