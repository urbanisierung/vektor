/** The tower itself: the wall with its round openings, buttresses, galleries, the roof of beams, stairs in the depth. */
import { breathe, type V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import {
  chain,
  DIALS,
  floorAt,
  hoop,
  knob,
  type P2,
  type Palette,
  slab,
  TAU,
  WALL,
  X,
  Y,
} from "./plan";

const [LEFT, RIGHT, TOP] = [-44, 300, 48];

/** Brick around a round hole, from `l` to `h`. */
function pierced(
  model: Model,
  p: Palette,
  [l, h]: P2,
  { x, y, r }: { x: number; y: number; r: number },
): void {
  const z = WALL - 0.7;
  const [low, high] = [-24, TOP];
  slab(model, p.wall, [l, x - r], [low, high], [z - 0.7, z + 0.7]);
  slab(model, p.wall, [x + r, h], [low, high], [z - 0.7, z + 0.7]);
  const n = 20;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => Math.PI * (1 - k / n)) as [number, number];
    const [ax, bx, ay, by] = [Math.cos(a) * r, Math.cos(b) * r, Math.sin(a) * r, Math.sin(b) * r];
    for (const s of [1, -1])
      model.flat(p.wall).prism(
        [
          [ax, ay * s],
          [bx, by * s],
          [bx, s > 0 ? high - y : low - y],
          [ax, s > 0 ? high - y : low - y],
        ],
        [x, y, z],
        X,
        Y,
        0.7,
      );
  }
}

/** A place by its angle and radius, in the plane of the wall; and on a floor, as x and z. */
const around = (t: number, q: number): P2 => [Math.cos(t) * q, Math.sin(t) * q];
const tread = (q: number, t: number): P2 => [Math.sin(t) * q, Math.cos(t) * q];

/** Wedges of stone around a dial, every fifth of them a longer one. */
function surround(
  model: Model,
  p: Palette,
  x: number,
  y: number,
  r: number,
  rand: () => number,
): void {
  const n = 40;
  for (let i = 0; i < n; i++) {
    const [a, b] = [((i + 0.02) / n) * TAU, ((i + 0.98) / n) * TAU];
    const key = i % 5 === 0;
    const [q0, q1] = [r - 0.08, r + (key ? 1.05 : 0.8)];
    model
      .flat(rand() < 0.7 ? p.dull : p.stone)
      .prism(
        [around(a, q0), around(a, q1), around(b, q1), around(b, q0)],
        [x, y, WALL + (key ? 0.1 : 0) + 0.05 * rand()],
        X,
        Y,
        0.3,
      );
  }
  hoop(model, p.gold, [x, y], [r - 0.16, r - 0.06], [WALL - 0.1, WALL + 0.34], 80);
}

/** An iron stair that winds around a post. */
function stairs(model: Model, p: Palette, x: number, z: number, y0: number, y1: number): void {
  const [r, rise, turn] = [2.3, 0.62, TAU / 14];
  model.round(p.iron).pipe(
    [
      [x, y0, z],
      [x, y1, z],
    ],
    0.24,
    10,
  );
  const rail: V3[] = [];
  const edge: V3[] = [];
  const n = Math.floor((y1 - y0) / rise);
  for (let i = 0; i < n; i++) {
    const [y, a] = [y0 + i * rise, i * turn];
    const [c, d, e, f] = [
      tread(0.2, a - 0.1),
      tread(r, a - 0.02),
      tread(r, a + turn + 0.05),
      tread(0.2, a + turn),
    ];
    const up = (q: P2, h: number): V3 => [x + q[0], y + h, z + q[1]];
    model.flat(p.dark).face([up(c, 0), up(d, 0), up(e, 0), up(f, 0)], [0, 1, 0]);
    model.flat(p.dark).face([up(c, -0.12), up(d, -0.12), up(e, -0.12), up(f, -0.12)], [0, -1, 0]);
    model
      .flat(p.gold)
      .face([up(d, 0), up(e, 0), up(e, -0.12), up(d, -0.12)], [d[0] + e[0], 0, d[1] + e[1]]);
    model
      .flat(p.dark)
      .face([up(c, 0), up(d, 0), up(d, -0.12), up(c, -0.12)], [-Math.cos(a), 0, Math.sin(a)]);
    const post = tread(r - 0.06, a + turn / 2);
    model.round(p.iron).pipe([up(post, -0.1), up(post, 1.9)], 0.045, 5);
    rail.push(up(post, 1.95));
    edge.push(up(tread(r - 0.02, a + turn / 2), -0.16));
  }
  model.round(p.old).pipe(rail, 0.085, 7);
  model.round(p.iron).pipe(edge, 0.09, 6);
}

/** A walkway of iron along the wall. */
function gallery(model: Model, p: Palette, [l, h]: P2, y: number): void {
  slab(model, p.dark, [l, h], [y - 0.22, y], [WALL, WALL + 2.2]);
  slab(model, p.iron, [l, h], [y - 0.5, y + 0.06], [WALL + 2.2, WALL + 2.34]);
  const n = Math.round((h - l) / 0.55);
  for (let i = 0; i <= n; i++) {
    const x = l + ((h - l) * i) / n;
    const thick = i % 6 === 0;
    slab(
      model,
      p.iron,
      [x - (thick ? 0.09 : 0.03), x + (thick ? 0.09 : 0.03)],
      [y, y + 1.95],
      [WALL + 2.2, WALL + 2.3],
    );
    if (thick) {
      knob(
        model,
        p.gold,
        [x, y + 2.16],
        [
          [WALL + 2.1, 0],
          [WALL + 2.14, 0.13],
          [WALL + 2.36, 0.13],
          [WALL + 2.4, 0],
        ],
        10,
      );
      model.flat(p.iron).prism(
        [
          [WALL, y - 0.5],
          [WALL, y - 2],
          [WALL + 0.2, y - 2],
          [WALL + 2.2, y - 0.5],
        ],
        [x, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
        0.07,
      );
    }
  }
  for (const [q, w] of [
    [1.95, 0.08],
    [0.35, 0.05],
  ] as const)
    slab(model, p.iron, [l, h], [y + q - w, y + q + w], [WALL + 2.18, WALL + 2.32]);
}

/** A squared oak with straps of iron, along x. */
export function timber(
  model: Model,
  p: Palette,
  [x0, x1]: P2,
  y: number,
  z: number,
  half: number,
  straps: readonly number[],
): void {
  slab(model, p.oak, [x0, x1], [y - half, y + half], [z - half, z + half], 0.07);
  for (const x of straps) {
    slab(
      model,
      p.iron,
      [x - 0.16, x + 0.16],
      [y - half - 0.05, y + half + 0.05],
      [z - half - 0.05, z + half + 0.05],
      0.02,
    );
    for (const d of [-0.5, 0, 0.5])
      knob(
        model,
        p.iron,
        [x, y + d * half * 1.3],
        [
          [z + half + 0.04, 0.07],
          [z + half + 0.1, 0.055],
          [z + half + 0.12, 0],
        ],
        8,
      );
  }
}

const WEIGHTS = [
  [38.4, -8.4, 1.5],
  [62.2, -8.8, -1],
  [80.2, -8, 2.2],
  [113.4, -9, 0.6],
  [134, -8.6, 1.4],
  [156, -9, 2.4],
  [177, -8.4, 0.2],
  [196.4, -8.8, 2.2],
  [210.6, -8.2, -0.6],
  [232, -8.8, 1.8],
] as const;
/** A can of brass filled with lead, with its pulley. */
function weight(model: Model, p: Palette, x: number, y: number, z: number): void {
  turned(
    model.round(p.old),
    [x, y, z],
    [
      [-1.9, 0],
      [-1.86, 0.62],
      [-1.7, 0.74],
      [-1.62, 0.7],
      [1.5, 0.7],
      [1.58, 0.76],
      [1.7, 0.76],
      [1.78, 0.64],
      [1.86, 0.2],
      [2, 0],
    ],
    28,
  );
  model.flat(p.iron).box([x, y + 2.25, z], [0.08, 0.5, 0.16], 0.02);
}

export async function buildTower(kit: Kit, level: Level, p: Palette): Promise<void> {
  const model = new Model();
  const r = random(11);
  const edges = [
    LEFT,
    ...DIALS.slice(1).map((d, i) => (d.x - d.r + DIALS[i]!.x + DIALS[i]!.r) / 2),
    RIGHT,
  ];
  DIALS.forEach((d, i) => {
    pierced(model, p, [edges[i]!, edges[i + 1]!], d);
    surround(model, p, d.x, d.y, d.r, r);
  });
  await breathe();
  // Buttresses where two bays meet, with bands of stone, and a pointed arch from one to the next.
  for (let i = 0; i < edges.length; i++) {
    const x = i === 0 ? -14 : i === edges.length - 1 ? 262 : edges[i]!;
    const y = floorAt(level, x);
    slab(model, p.wall, [x - 1.3, x + 1.3], [-24, TOP], [WALL, WALL + 1.6], 0.05);
    for (let k = 0; k < 3; k++) {
      const at = y - 1.4 + k * 5.2;
      slab(model, p.dull, [x - 1.5, x + 1.5], [at, at + 0.5], [WALL, WALL + 1.85], 0.08);
      slab(model, p.dull, [x - 1.4, x + 1.4], [at - 0.24, at], [WALL, WALL + 1.72], 0.05);
    }
    // Plates that hold the anchors, as an X.
    for (const s of [-1, 1])
      model.flat(p.iron).prism(
        [
          [-0.9, -0.1],
          [0.9, -0.1],
          [0.9, 0.1],
          [-0.9, 0.1],
        ],
        [x, y + 6.4, WALL + 1.66],
        [Math.SQRT1_2, s * Math.SQRT1_2, 0],
        [-s * Math.SQRT1_2, Math.SQRT1_2, 0],
        0.06,
      );
  }
  // Walkways, one flight higher where the way is.
  DIALS.forEach((d, i) => {
    const l = Math.max(edges[i]! + 1.3, -13);
    const h = Math.min(edges[i + 1]! - 1.3, 261);
    gallery(model, p, [l, h], d.y - d.r - 0.7);
  });
  // The roof of beams over the way, and struts to the wall.
  for (let i = 0; i < edges.length - 1; i++) {
    const [l, h] = [Math.max(-20, edges[i]!), Math.min(270, edges[i + 1]!)];
    // Over the dial, too, seen from where the camera is.
    const y = Math.max(floorAt(level, (l + h) / 2) + 9.1, DIALS[i]!.y + DIALS[i]!.r - 0.4);
    timber(model, p, [l - 0.9, h + 0.9], y, -6.4, 0.5, [l + 1, (l + h) / 2, h - 1]);
    for (const x of [l + 0.01, h - 0.01]) {
      slab(model, p.dark, [x - 0.5, x + 0.5], [y + 0.5, y + 1.5], [WALL, -4], 0.08);
      model.flat(p.dark).prism(
        [
          [WALL + 1.6, y - 5],
          [WALL + 1.6, y - 4.1],
          [-6.8, y + 0.5],
          [-7.7, y + 0.5],
        ],
        [x, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
        0.32,
      );
    }
    timber(model, p, [l, h], y + 3.4, -9.6, 0.42, [l + 4, h - 4]);
  }
  await breathe();
  // Out of sight: ends, so that no sun comes around the corner.
  slab(model, p.dim, [-14, -12.4], [-24, TOP], [WALL, 3]);
  slab(model, p.dim, [262, 263.6], [-24, TOP], [WALL, 3]);
  slab(model, p.black, [LEFT, RIGHT], [TOP - 0.5, TOP], [WALL - 1, 14]);
  slab(model, p.black, [LEFT, RIGHT], [-24, -23.5], [WALL - 1, 8]);

  for (const [x, z] of [
    [17.4, -10],
    [50.6, -9.6],
    [87.6, -10],
    [203.6, -9.6],
  ] as const)
    stairs(model, p, x, z, floorAt(level, x) - 9, floorAt(level, x) + 17);
  // Weights on their chains, in the depth: what drives it all.
  for (const [x, z, low] of WEIGHTS) {
    const y = floorAt(level, x) + low;
    chain(model, p.iron, [x, y + 13, z], 13 - 2.6, 1.3);
    weight(model, p, x, y, z);
  }
  await kit.settle(model);
}
