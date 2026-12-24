/** Small things that rows of houses in town are made of. */
import { boxOf, CityThing, CityWall, type Lot, type Point, Shape, type Yard } from "./kit";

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
