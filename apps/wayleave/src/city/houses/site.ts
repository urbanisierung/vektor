/** A building under way: cleared ground, pit, frame behind scaffolds and a crane, shell. */
import { ITEMS, Zone } from "@vektor/wayleave-wasm";
import { stageOf } from "../order";
import {
  BRICKS,
  boxOf,
  CityThing,
  Ground,
  Kind,
  of,
  type Point,
  Shape,
  Stuff,
  type Yard,
} from "./kit";

const NETS = [0x5f7a58, 0x5a7288, 0xd8d6cc, 0xd0782a] as const;
const GREY = 0xaaa69c;
const YELLOW = 0xe0a820;

/** A bar from a to b in the air. */
function bar(
  y: Yard,
  kind: number,
  a: Point,
  b: Point,
  thick: number,
  from: number,
  to: number,
  hex: number,
): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nu, nv] = [
    (-(b[1] - a[1]) / length) * (thick / 2),
    ((b[0] - a[0]) / length) * (thick / 2),
  ];
  y.thing(
    kind,
    [
      [b[0] - nu, b[1] - nv],
      [a[0] - nu, a[1] - nv],
      [a[0] + nu, a[1] + nv],
      [b[0] + nu, b[1] + nv],
    ],
    from,
    to,
    hex,
    { open: kind === CityThing.steel, far: true },
  );
}

/** A tower crane whose mast stands at u, v and whose arm swings out over the works. */
function crane(y: Yard, u: number, v: number, high: number, swing: number): void {
  const { roll } = y;
  const [cu, cv] = [Math.cos(swing), Math.sin(swing)];
  const at = (r: number): Point => [u + cu * r, v + cv * r];
  const reach = 25 + 5 * roll();
  y.box(CityThing.concrete, [u, v, 2.2, 2.2], -0.3, 0.6, GREY);
  y.box(CityThing.steel, [u, v, 1.4, 1.4], 0.6, high, YELLOW, { open: true, far: true });
  bar(y, CityThing.steel, at(0.7), at(reach), 1, high, high + 1.2, YELLOW);
  bar(y, CityThing.steel, at(-9), at(-0.7), 1, high, high + 1.2, YELLOW);
  bar(y, CityThing.concrete, at(-9), at(-6.6), 1.8, high - 1.1, high + 0.1, GREY);
  y.box(CityThing.steel, [u, v, 0.8, 0.8], high + 1.2, high + 5, YELLOW, { open: true, far: true });
  y.box(CityThing.plain, [u + cv * 1.2, v - cu * 1.2, 1.5, 1.5], high - 2, high - 0.2, 0xe8e6e0, {
    far: true,
  });
  const [hu, hv] = at(reach * (0.4 + 0.5 * roll()));
  const hook = high - 6 - roll() * (high * 0.4);
  y.box(CityThing.plain, [hu, hv, 0.07, 0.07], hook, high, 0x303030, { far: true });
  y.box(CityThing.plain, [hu, hv, 0.5, 0.3], hook - 0.6, hook, 0xc0392b, { far: true });
  if (roll() < 0.5)
    y.box(CityThing.wood, [hu, hv, 2.4, 0.9], hook - 1.8, hook - 1.3, 0x8c7458, { far: true });
}

/** Heaps, stacks, an office in a box and a van: what every site has. */
function stores(y: Yard, set: number, side: number): void {
  const { wide, deep, roll } = y;
  const u = side * (wide / 2 - 4);
  y.box(CityThing.container, [u, 1.6, 6, 2.4], 0, 2.6, of([0x2a5a8c, 0xe8e6e0, 0xa8382c], roll()));
  y.box(CityThing.glass, [u, 0.38, 3, 0.06], 1, 2, 0x9ab0c0);
  y.car(-side * Math.max(wide / 2 - 4.5, 0), Math.max(set / 2, 1.6), true);
  for (let i = 0; i < 3; i++)
    y.box(
      CityThing.wall,
      [-side * (wide / 2 - 1.4), deep - 1.5 - i * 1.6, 1.2, 1],
      0,
      0.5 + roll(),
      of(BRICKS, roll()),
    );
  for (let i = 0; i < 3; i++)
    y.box(
      CityThing.wood,
      [side * (wide / 2 - 2.4), deep - 1 - i * 0.5, 4, 0.35],
      0,
      0.15 + 0.2 * i,
      0xb09468,
    );
}

/** A board fence, open where the lorries go in. */
function hoarding(y: Yard): void {
  const [h, b] = [y.wide / 2 - 0.2, y.deep - 0.2];
  const hex = of([0x7a5a3c, 0x2f5a46, 0xd8d6cc, 0x2a4f7a], y.roll());
  const board = (a: Point, c: Point) => y.line(CityThing.wood, a, c, 0.1, 1.9, hex);
  board([h, 0.2], [2, 0.2]);
  board([-2, 0.2], [-h, 0.2]);
  board([-h, 0.2], [-h, b]);
  board([-h, b], [h, b]);
  board([h, b], [h, 0.2]);
}

function cleared(y: Yard, set: number, side: number): void {
  const { wide, deep, roll } = y;
  const heap = (u: number, v: number, r: number, hex: number) =>
    y.box(CityThing.heap, [u, v, r, r], -0.2, r * 0.45, hex, {
      shape: Shape.pyramidal,
      rise: r * 0.45,
    });
  heap(-wide * 0.2, deep * 0.65, Math.min(5, wide * 0.35), 0x6a5038);
  heap(wide * 0.22, deep * 0.8, Math.min(3.4, wide * 0.25), 0xc0a870);
  // The digger.
  const [u, v] = [side * wide * 0.12, Math.max(set + 2, deep * 0.4)];
  for (const s of [-1, 1]) y.box(CityThing.iron, [u + s * 0.9, v, 0.5, 3.2], -0.1, 0.7, 0x222224);
  y.box(CityThing.plain, [u, v + 0.2, 2.1, 2.4], 0.7, 1.7, YELLOW);
  y.box(CityThing.glass, [u + 0.55, v - 0.2, 0.9, 1.3], 1.7, 3, 0x9ab0c0);
  y.box(CityThing.plain, [u - 0.4, v - 2, 0.4, 2.6], 2.2 + roll(), 3.6, YELLOW);
  y.box(CityThing.plain, [u - 0.4, v - 3.3, 0.35, 0.4], 0.4, 3, YELLOW);
  y.box(CityThing.iron, [u - 0.4, v - 3.5, 1, 0.8], 0, 0.6, 0x3a3a3c);
}

/** Footings and the walls of a cellar in the open pit. */
function pit(y: Yard, v: number, w: number, d: number): void {
  const { roll } = y;
  y.area(Ground.gravel, boxOf(0, v, w, d));
  for (const s of [-1, 1]) {
    y.box(CityThing.concrete, [0, v + (s * (d - 0.4)) / 2, w, 0.4], -0.3, 1, GREY);
    y.box(CityThing.concrete, [(s * (w - 0.4)) / 2, v, 0.4, d - 0.8], -0.3, 1, GREY);
  }
  y.box(CityThing.concrete, [0, v, w - 0.8, 0.3], -0.3, 0.7, GREY);
  for (let i = -1; i <= 1; i++)
    for (const s of [-1, 1])
      y.box(
        CityThing.iron,
        [i * w * 0.3, v + s * d * 0.25, 0.4, 0.4],
        -0.2,
        1.4 + roll(),
        0x8a5a40,
      );
}

function scaffold(
  y: Yard,
  v: number,
  w: number,
  d: number,
  to: number,
  all: boolean,
  from = -0.2,
): void {
  const hex = of(NETS, y.roll());
  const net = (box: readonly [number, number, number, number]) =>
    y.box(CityThing.scaffold, box, from, to, hex);
  net([0, v - d / 2 - 0.9, w + 1.8, 0.2]);
  net([w / 2 + 0.9, v, 0.2, d + 1.6]);
  if (!all) return;
  net([-w / 2 - 0.9, v, 0.2, d + 1.6]);
  net([0, v + d / 2 + 0.9, w + 1.8, 0.2]);
}

/** A small house: brick walls go up, then the timbers of its roof. */
function house(y: Yard, stage: number, v: number, w: number, d: number): void {
  const { lot, roll } = y;
  const full = Math.max(1, lot.floors) * 2.9;
  const tall = full * (stage === 2 ? 0.3 : stage === 3 ? 0.65 : 1);
  const hex = of(BRICKS, roll());
  const wall = (box: readonly [number, number, number, number]) =>
    y.box(CityThing.wall, box, -0.3, tall, hex);
  const piece = (w - 1.4) / 2;
  for (const s of [-1, 1]) {
    wall([s * (0.7 + piece / 2), v - d / 2 + 0.15, piece, 0.3]);
    wall([s * (w / 2 - 0.15), v, 0.3, d - 0.6]);
  }
  wall([0, v + d / 2 - 0.15, w, 0.3]);
  if (stage >= 4) y.box(CityThing.concrete, [0, v, w - 0.6, d - 0.6], 2.75, 2.9, GREY);
  if (stage === 5) {
    const beam = (bv: number, h: number) =>
      y.box(CityThing.wood, [0, bv, w + 0.4, 0.16], h, h + 0.18, 0xc8a468);
    beam(v, full + 2.6);
    for (const s of [-1, 1]) {
      beam(v + (s * d) / 2, full);
      beam(v + s * d * 0.33, full + 0.9);
      beam(v + s * d * 0.17, full + 1.75);
      for (const t of [-1, 0, 1])
        y.box(
          CityThing.wood,
          [t * (w / 2 - 0.3), v + s * d * 0.25, 0.14, 0.14],
          full,
          full + 1.4,
          0xc8a468,
        );
    }
    y.box(CityThing.wood, [0, v, 0.16, 0.16], full, full + 2.6, 0xc8a468);
  }
  if (stage <= 4) scaffold(y, v, w, d, tall + 0.6, false);
}

export function site(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const stage = Math.min(5, stageOf(lot.built));
  const side = roll() < 0.5 ? -1 : 1;
  const small = lot.zone === Zone.houses && !lot.item;
  const w = Math.max(wide - 5, wide * 0.6) * (small && wide > 16 ? 0.7 : 1);
  const set = Math.min(5, deep * 0.22);
  const d = small
    ? Math.min(8.5, deep - set - 3)
    : Math.max(Math.min(deep - set - 3, 24), deep * 0.5);
  const v = set + d / 2;
  y.area(Ground.earth, boxOf(0, deep / 2, wide, deep));
  // A park only needs its ground made.
  const park = lot.item > 0 && ITEMS[lot.item - 1] === "small-park";
  if (stage === 0 || park) {
    hoarding(y);
    cleared(y, set, side);
    stores(y, set, side);
    return;
  }
  if (stage < 5) hoarding(y);
  stores(y, set, side);
  const floors = Math.max(1, lot.floors);
  const tower = !small && floors >= 4;
  if (tower) {
    const u = side * Math.min(w / 2 + 1.7, wide / 2 - 1.2);
    // Swung across the site, never the same way twice.
    crane(y, u, v, floors * 3.2 + 10 + 3 * roll(), (side > 0 ? Math.PI : 0) + (roll() - 0.5) * 1.3);
  }
  if (stage === 1) return pit(y, v, w, d);
  if (small) return house(y, stage, v, w, d);
  const done = Math.max(1, Math.round(floors * (stage === 2 ? 0.3 : stage === 3 ? 0.65 : 1)));
  const top = done * 3.2 + 0.1;
  const hex = of([GREY, 0xb8b2a4, 0x9e9a92], roll());
  y.mass(boxOf(0, v, w, d), {
    kind: Kind.site,
    top,
    colour: hex,
    stuff: Stuff.concrete,
    roofColour: stage === 5 ? 0x5a5854 : 0x8e8a82,
  });
  if (stage < 5) {
    // Columns and rods of the floor to come.
    const up = done < floors ? 2.9 : 0.9;
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1])
        y.box(
          CityThing.concrete,
          [-w / 2 + 0.6 + (i * (w - 1.2)) / 3, v + (s * (d - 1)) / 2, 0.4, 0.4],
          top,
          top + up,
          GREY,
        );
    y.box(CityThing.wood, [side * w * 0.2, v, 3.6, 2], top, top + 0.5, 0xb09468);
    y.box(CityThing.wall, [-side * w * 0.22, v + 1, 1.2, 1], top, top + 0.9, of(BRICKS, roll()));
    // Around a tower the nets climb with the topmost floors.
    scaffold(y, v, w, d, top + 1, true, done > 6 ? top - 9.6 : undefined);
  } else {
    y.box(CityThing.bulkhead, [0, v, 4, 3.5], top, top + 2.4, 0x9a978f);
    for (let i = 0; i < 3; i++)
      y.box(CityThing.unit, [-3 + i * 2.4, v - d * 0.3, 1.4, 1.2], top, top + 0.9, 0xb6b8b8);
    scaffold(y, v, w, d, Math.min(top * 0.55, 16), false);
  }
  if (!tower) {
    // A mast and its platform instead of a crane.
    const u = -side * (w / 2 + 1.3);
    y.box(CityThing.steel, [u, v - d * 0.2, 0.5, 0.5], -0.2, top + 2.5, YELLOW, { open: true });
    y.box(CityThing.wood, [u, v - d * 0.2 - 0.8, 1.2, 1], top * 0.6, top * 0.6 + 0.2, 0x8c7458);
  }
}
