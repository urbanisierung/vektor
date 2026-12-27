/** What takes the kettle over the gaps: platforms on the hook of a small crane, luggage boards that hang from a rail. */
import type { V3 } from "@vektor/shell";
import type { Level, Mover } from "../../core/level";
import { type Kit, Model } from "../../look/kit";
import { limb } from "../foes/shape";
import {
  chain,
  createPalette,
  knob,
  lantern,
  type P2,
  type Palette,
  planksOf,
  slab,
  tea,
} from "./plan";

/** Where the slings meet over a platform, and how high over that the arm of the crane is at least. */
const RING = 3.9;
const SPARE = 1.5;
/** Behind the way, over the board: the rail. */
const [TALL, BEHIND] = [3.6, -1.3];

export function slung(kit: Kit, { w }: Mover): Model {
  const p = createPalette(kit);
  const m = new Model();
  planksOf(m, p.batten, [0, w], 0, [-1.1, 1.1], 5, 0.47);
  for (const z of [-1.06, 1.06])
    slab(m, p.black, [-0.05, w + 0.05], [-0.32, -0.02], [z - 0.07, z + 0.07], 0.03);
  for (const x of [0.02, w - 0.02])
    slab(m, p.brass, [x - 0.06, x + 0.06], [-0.34, 0.006], [-1.14, 1.14], 0.03);
  for (const x of [0.06, w - 0.06])
    for (const z of [-1.06, 1.06])
      limb(
        m.round(p.iron),
        [
          [x, 0, z],
          [w / 2 + (x - w / 2) * 0.05, RING, z * 0.05],
        ],
        () => 0.032,
        6,
      );
  knob(
    m,
    p.brass,
    [w / 2, RING + 0.12],
    [
      [-0.14, 0.05],
      [-0.12, 0.2],
      [0.12, 0.2],
      [0.14, 0.05],
      [0.14, 0],
    ],
    16,
  );
  // Its lamp hangs below, so that one sees the way down.
  lantern(m, tea(p), [w / 2, -0.24, 0.2], 1);
  return m;
}

export function trolley(kit: Kit, { w }: Mover): Model {
  const p = createPalette(kit);
  const m = new Model();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-1.15 + (i * 2.3) / n, -1.15 + ((i + 1) * 2.3) / n];
    slab(m, i % 2 ? p.deck : p.batten, [0, w], [-0.13, 0], [a + 0.03, b - 0.03], 0.03);
  }
  for (const x of [0.04, w - 0.04])
    slab(m, p.brass, [x - 0.07, x + 0.07], [-0.24, 0.006], [-1.2, 1.2], 0.03);
  for (const x of [w / 2 - 0.75, w / 2 + 0.75]) {
    limb(
      m.round(p.brass),
      [
        [x, -0.2, 1],
        [x, -0.24, -0.9],
        [x, -0.1, BEHIND],
        [x, 0.3, BEHIND - 0.06],
        [x, TALL - 0.1, BEHIND - 0.06],
      ],
      () => 0.065,
      8,
    );
  }
  limb(
    m.round(p.brass),
    [
      [w / 2 - 0.75, 1.1, BEHIND - 0.06],
      [w / 2 + 0.75, 1.1, BEHIND - 0.06],
    ],
    () => 0.045,
    7,
  );
  return m;
}
/** The two wheels of a trolley run on a rail that rises: how high it is over the middle, at `d` beside it. */
const riseOf = ({ dx, dy }: Mover): number => dy / dx;

/** Cranes and rails, which stand still. */
export function gallows(m: Model, p: Palette, level: Level): void {
  for (const v of level.movers) {
    const c = v.x + v.w / 2;
    const roofs = level.solids.filter((s) => s.y === 0);
    if (v.stuff === "hook") {
      const from = roofs.findLast((s) => s.x + s.w <= v.x + 0.1)!;
      const [x, foot, z] = [from.x + from.w - 0.9, from.h, -1.7];
      const top = jib(v);
      m.round(p.black).lathe(
        [
          [foot - 0.3, 0.42],
          [foot + 0.14, 0.4],
          [foot + 0.22, 0.2],
          [foot + 3, 0.16],
          [top - 0.3, 0.13],
          [top + 0.3, 0.13],
          [top + 0.34, 0],
        ],
        16,
        [x, 0, z],
        "y",
      );
      limb(
        m.round(p.black),
        [
          [x - 0.7, top + 0.12, z - 0.3],
          [x, top + 0.1, z],
          [c + 0.2, top, 0],
        ],
        [0.1, 0.13, 0.09],
        9,
      );
      limb(
        m.round(p.black),
        [
          [x, top - 2.4, z],
          [x + (c - x) * 0.3, top - 0.9, z * 0.7],
          [x + (c - x) * 0.72, top - 0.05, z * 0.28],
        ],
        () => 0.075,
        8,
      );
      for (const y of [foot + 1, foot + 3.2, top - 2.5])
        m.round(p.brass).lathe(
          [
            [y - 0.1, 0.17],
            [y - 0.06, 0.24],
            [y + 0.06, 0.24],
            [y + 0.1, 0.17],
          ],
          16,
          [x, 0, z],
          "y",
        );
      knob(
        m,
        p.brass,
        [c, top - 0.12],
        [
          [-0.16, 0.1],
          [-0.14, 0.32],
          [0.14, 0.32],
          [0.16, 0.1],
          [0.16, 0],
        ],
        20,
      );
      chain(m, tea(p), [x - 0.66, top + 0.1, z - 0.3], 1.6, 0.9);
      continue;
    }
    const k = riseOf(v);
    const high = (x: number): number => v.y + TALL + (x - c) * k;
    const left = roofs.findLast((s) => s.x < v.x)!;
    const right = roofs.find((s) => s.x > v.x)!;
    const ends: P2[] = [
      [Math.min(v.x - 0.4, left.x + left.w - 0.5), left.h],
      [right.x + 0.8, right.h],
    ];
    const z = BEHIND - 0.06;
    limb(
      m.round(p.brass),
      ends.map(([x]): V3 => [x, high(x) - 0.12, z]),
      () => 0.085,
      10,
    );
    for (const [x, foot] of ends)
      m.round(p.black).lathe(
        [
          [foot - 0.3, 0.32],
          [foot + 0.1, 0.3],
          [foot + 0.18, 0.13],
          [high(x) - 0.2, 0.1],
          [high(x) + 0.1, 0.16],
          [high(x) + 0.2, 0],
        ],
        14,
        [x, 0, z - 0.1],
        "y",
      );
  }
}
/** Height of a crane's arm. */
export const jib = (v: Mover): number => Math.max(v.y, v.y + v.dy) + RING + SPARE;
export const ringOf = RING + 0.3;
