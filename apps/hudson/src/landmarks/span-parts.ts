/** What the arches, cantilevers and lift bridges share: trusses of changing depth, deck slabs, plain piers, rows of lamps. */
import type { Deck } from "./kit/bridge";
import type { Kit } from "./kit/model";
import { type P2, rank, rect, type V3 } from "./kit/shape";
import type { LineName, StuffName } from "./kit/stuffs";

export type Curve = (z: number) => number;

/** `n` equal panels from `from` to `to`: the places between them. */
export const panels = (from: number, to: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

export interface Web {
  x: number;
  stations: readonly number[];
  low: Curve;
  high: Curve;
  /** Radii of the chords and of the members between. */
  chord: number;
  member: number;
  /** Diagonal of a panel by its middle: 1 rises with z, -1 falls, 0 both. */
  lean(z: number): number;
}

/** One side of a truss: two chords, posts and diagonals. */
export function web(kit: Kit, stuff: LineName, w: Web): void {
  const { x, stations: zs, low, high } = w;
  const at = (z: number, of: Curve): V3 => [x, of(z), z];
  for (const of of [low, high]) {
    kit.near(stuff).line(
      zs.map((z) => at(z, of)),
      w.chord,
      0,
      5,
    );
    const few = zs.filter((_, i) => i % 3 === 0 || i === zs.length - 1);
    kit.far(stuff).line(
      few.map((z) => at(z, of)),
      w.chord * 1.3,
    );
  }
  zs.forEach((z, i) => {
    if (high(z) - low(z) > 0.8) {
      kit.near(stuff).line([at(z, low), at(z, high)], w.member, 0);
      if (i % 3 === 0) kit.far(stuff).line([at(z, low), at(z, high)], w.member * 1.4);
    }
    const next = zs[i + 1];
    if (next === undefined) return;
    const lean = w.lean((z + next) / 2);
    if (lean >= 0) kit.near(stuff).line([at(z, low), at(next, high)], w.member * 0.85);
    if (lean <= 0) kit.near(stuff).line([at(z, high), at(next, low)], w.member * 0.85);
  });
}

/** Struts and crosses between the two sides at a height. */
export function laterals(
  kit: Kit,
  stuff: LineName,
  x: number,
  zs: readonly number[],
  y: Curve,
  radius: number,
): void {
  zs.forEach((z, i) => {
    kit.near(stuff).line(
      [
        [-x, y(z), z],
        [x, y(z), z],
      ],
      radius,
      rank(i, 14),
    );
    const next = zs[i + 1];
    if (next === undefined) return;
    for (const side of [-1, 1])
      kit.near(stuff).line(
        [
          [side * x, y(z), z],
          [-side * x, y(next), next],
        ],
        radius * 0.6,
        14,
      );
  });
}

/** The body under a roadway: its top just below the deck's height. */
export function slab(
  kit: Kit,
  stuff: StuffName,
  deck: Deck,
  [from, to]: P2,
  wide: number,
  high: number,
  drop = 0,
  x = 0,
  far = true,
): void {
  const y = -0.05 - drop - high / 2;
  kit.near(stuff).bars(deck.path(from, to, 16, x, y), wide, high);
  if (far) kit.far(stuff).bars(deck.path(from, to, 180, x, y), wide, high);
}

/** A concrete pier of two columns and a cap, from below the water to `top`. */
export function columns(
  kit: Kit,
  stuff: StuffName,
  [x, z]: P2,
  top: number,
  [half, wide, deep]: readonly [number, number, number],
  far = true,
): void {
  if (top < 1) return;
  for (const side of [-half, half]) {
    const at = rect(x + side, z, wide, deep);
    kit.near(stuff).walls(at, { from: -5, to: top - 2 });
    if (far) kit.far(stuff).walls(at, { from: -5, to: top - 2, top: false });
  }
  kit.both(stuff).walls(rect(x, z, 2 * half + wide + 1.2, deep + 0.6), {
    from: top - 2,
    to: top,
    bottom: true,
  });
}

/** Lamps along a line over the sides, every `gap` metres. */
export function lampRow(
  kit: Kit,
  x: readonly number[],
  [from, to]: P2,
  y: Curve,
  gap: number,
  stuff: LineName = "lineLamp",
  radius = 0.22,
): void {
  const n = Math.max(1, Math.round((to - from) / gap));
  for (let i = 0; i <= n; i++) {
    const z = from + ((to - from) * i) / n;
    for (const side of x) {
      kit.near(stuff).lamp([side, y(z), z], radius);
      if (i % 12 === 0) kit.far(stuff).lamp([side, y(z), z], radius);
    }
  }
}

/** Straight bars an aircraft can touch along a curve. */
export function touchAlong(
  kit: Kit,
  x: number,
  zs: readonly number[],
  y: Curve,
  wide: number,
  high: number,
): void {
  for (let i = 1; i < zs.length; i++)
    kit.solid([x, y(zs[i - 1]!), zs[i - 1]!], [x, y(zs[i]!), zs[i]!], wide, high);
}
