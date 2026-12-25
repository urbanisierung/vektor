/** Small things that rows of houses in town are made of. */
import { Tree } from "../order";
import {
  boxOf,
  CityThing,
  CityWall,
  Ground,
  HEDGES,
  type Lot,
  of,
  type Point,
  Shape,
  WOODS,
  type Yard,
} from "./kit";

export const AWNINGS = [0xa83a30, 0x2f5a78, 0x2e5a40, 0xd8c8a0, 0x7a2a3a, 0xc8702a] as const;
export const SIGNS = [0x1c2a44, 0x5a1f1f, 0x1f3a2a, 0x2a2a2e, 0x8a6a20] as const;

/** u of the window bay nearest to `at` (0 right .. 1 left) on a wall that begins at `right`. */
export function bayAt(right: number, width: number, metres: number, at: number): number {
  const bays = Math.max(1, Math.floor(width / metres + 0.5));
  return right - ((Math.min(bays - 1, Math.floor(at * bays)) + 0.5) * width) / bays;
}

export const chimney = (y: Yard, u: number, v: number, top: number, hex: number): void => {
  y.box(CityThing.wall, [u, v, 0.6, 1.3], top - 2.5, top + 1, hex);
  y.box(CityThing.stack, [u, v, 0.3, 0.3], top + 1, top + 1.45, 0x8a4a34);
};

/** A window in a roof, looking at the street; `v`: where its front stands. */
export const dormer = (y: Yard, u: number, v: number, low: number, hex: number): void =>
  y.thing(CityThing.dormer, boxOf(u, v + 1.1, 1.5, 2.2), low, low + 2.3, hex, {
    shape: Shape.gabled,
    rise: 0.7,
  });

export const awning = (y: Yard, u: number, v: number, w: number, hex: number): void =>
  y.box(CityThing.awning, [u, v - 0.65, w, 1.3], 2.7, 3.3, hex, {
    shape: Shape.skillion,
    rise: 0.5,
  });

/** A table under a parasol. */
export const cafe = (y: Yard, u: number, v: number, hex: number): void => {
  y.box(CityThing.wood, [u, v, 0.9, 0.9], 0.6, 0.74, 0x6a4a30);
  y.box(CityThing.awning, [u, v, 2, 2], 2.1, 2.6, hex, { shape: Shape.pyramidal, rise: 0.5 });
};

/** A box with one corner at the street cut off; `side` 1 the right one, -1 the left one. */
export function chamfered(
  [left, right, front, back]: readonly [number, number, number, number],
  cut: number,
  side: number,
  party: number,
): { points: Point[]; edges: number[] } {
  const face = CityWall.front | CityWall.shops;
  const shops = CityWall.shops;
  return side > 0
    ? {
        points: [
          [right - cut, front],
          [left, front],
          [left, back],
          [right, back],
          [right, front + cut],
        ],
        edges: [face, party, 0, shops, shops],
      }
    : {
        points: [
          [right, front],
          [left + cut, front],
          [left, front + cut],
          [left, back],
          [right, back],
        ],
        edges: [face, shops, shops, 0, party],
      };
}

/** Whether nobody of the same style stands against that side. */
export const open = (lot: Lot, next: Lot | null, same: (l: Lot) => boolean): boolean =>
  !(next && next.zone === lot.zone && !next.item && next.built >= 1) || !same(next);

export function bounds(y: Yard, from: number, hex: number): void {
  const h = y.wide / 2 - 0.35;
  const back = y.deep - 0.35;
  y.line(CityThing.wall, [h, from], [h, back], 0.25, 1.6, hex);
  y.line(CityThing.wall, [h, back], [-h, back], 0.25, 1.6, hex);
  if (!y.lot.left) y.line(CityThing.wall, [-h, back], [-h, from], 0.25, 1.6, hex);
}

const CLOTHES = [0xe8e6e0, 0xd8dce4, 0x9a3a34, 0x4a6a8c, 0xd8c890, 0xe8e6e0] as const;
/** Sheets and shirts on a line of `long` metres. */
export function washing(y: Yard, u: number, v: number, long: number): void {
  const { roll } = y;
  for (const s of [-1, 1])
    y.box(CityThing.iron, [u + (s * long) / 2, v, 0.07, 0.07], -0.2, 1.9, 0x8a8e90);
  for (let at = u - long / 2 + 0.3; at < u + long / 2 - 0.9;) {
    const wide = 0.4 + 0.7 * roll();
    const from = 1.3 - 0.6 * roll();
    y.box(CityThing.plain, [at + wide / 2, v, wide, 0.04], from, 1.8, of(CLOTHES, roll()));
    at += wide + 0.12;
  }
}

/** Behind a closed row every house has a yard of its own, and none is like the next: from `from` to the lot's end. */
export function yards(y: Yard, u0: number, u1: number, from: number): void {
  const { deep, roll } = y;
  const d = deep - from - 0.4;
  if (d < 3) return;
  const many = Math.max(1, Math.round((u1 - u0) / 8));
  const w = (u1 - u0) / many;
  const v = from + d / 2;
  for (let i = 0; i < many; i++) {
    const u = u0 + (i + 0.5) * w;
    if (i) {
      const a: Point = [u - w / 2, from];
      const b: Point = [u - w / 2, deep - 0.4];
      if (roll() < 0.5) y.line(CityThing.wall, a, b, 0.24, 1.7, 0x9a7a66);
      else y.line(CityThing.wood, a, b, 0.08, 1.6, of(WOODS, roll()));
    }
    const kind = roll();
    const hedge = of(HEDGES, roll());
    if (kind < 0.36) {
      // Somebody gardens.
      y.area(Ground.lawn, boxOf(u, v + 0.4, w - 1.8, d - 1.4));
      y.box(CityThing.bed, [u, deep - 0.95, w - 1.6, 0.8], -0.2, 0.7, hedge);
      y.tree(
        roll() < 0.5 ? Tree.fruit : Tree.court,
        u + (roll() - 0.5) * w * 0.4,
        v,
        4 + 4 * roll(),
      );
      if (w > 6) washing(y, u, from + 1, Math.min(4.5, w - 2.5));
    } else if (kind < 0.62) {
      // Garages or sheds along the wall, a car before them.
      const roof = of([0x6a6660, 0x7a4a3a, 0x55585c], roll());
      for (let k = 0; k < Math.floor((w - 0.8) / 3); k++) {
        const at = u - w / 2 + 1.9 + k * 3;
        y.box(CityThing.wood, [at, deep - 2, 2.8, 2.6], -0.2, 2.5, of(WOODS, roll()));
        y.box(CityThing.plain, [at, deep - 2, 3, 2.9], 2.5, 2.62, roof);
      }
      if (d > 7) y.car(u + (roll() - 0.5) * 1.5, from + 2.6, roll() < 0.5);
    } else if (kind < 0.82) {
      // A workshop: gravel, pallets, barrels.
      y.area(Ground.gravel, boxOf(u, v, w - 0.6, d - 0.4));
      y.box(
        CityThing.wood,
        [u - w * 0.22, deep - 1.7, w * 0.42, 2.2],
        -0.2,
        2.6,
        of(WOODS, roll()),
        {
          shape: Shape.gabled,
          rise: 0.6,
        },
      );
      for (let k = 0; k < 4; k++)
        y.box(
          CityThing.wood,
          [u + w * (0.08 + 0.1 * k), deep - 1.4 - roll() * 1.5, 1, 1],
          -0.1,
          0.3 + 1.1 * roll(),
          of(WOODS, roll()),
        );
      y.tree(Tree.bush, u + w * 0.3, from + 1.2, 1.4 + roll());
    } else {
      // Tables under a tree.
      y.area(roll() < 0.5 ? Ground.deck : Ground.paved, boxOf(u, v, w * 0.7, d * 0.55));
      y.tree(Tree.court, u - w * 0.25, v + d * 0.2, 6 + 3 * roll());
      y.box(CityThing.wood, [u, v, 1.7, 0.8], 0.6, 0.72, of(WOODS, roll()));
      for (const s of [-1, 1])
        y.box(CityThing.wood, [u, v + s * 0.8, 1.7, 0.35], 0, 0.45, of(WOODS, roll()));
      for (const s of [-1, 1])
        y.box(CityThing.bed, [u + s * w * 0.4, v, 0.6, d * 0.6], -0.2, 0.6, hedge);
    }
  }
}
