/** Houses with gardens: rows of narrow ones, cottages, pairs, villas, white boxes. */
import { Tree } from "../order";
import {
  BRICKS,
  chance,
  CityThing,
  CityWall,
  doorAt,
  type Edges,
  Ground,
  HEDGES,
  Kind,
  type Lot,
  of,
  roundOf,
  PLASTERS,
  Shape,
  SLATES,
  Stuff,
  TILES,
  tone,
  WHITES,
  WOODS,
  boxOf,
  type Yard,
} from "./kit";

type Style = "row" | "cottage" | "house" | "cube";

/** What a street is lined with; the wealthier, the more space around a house. */
export function styleOf(lot: Lot): Style {
  const roll = chance(lot.street, 1);
  if (roll < 0.3) return "row";
  if (roll < 0.48 && lot.level < 4) return "cottage";
  if (roll > 0.86 && lot.level > 1) return "cube";
  return "house";
}
/** Material and colours that a street's houses choose from. */
function clothes(lot: Lot, salt: number) {
  const street = (n: number) => chance(lot.street, n + 20);
  const own = (n: number) => chance(lot.seed, n + salt * 16);
  const kind = street(0);
  // One in four does as it likes.
  const wall = own(0) < 0.75 ? kind : own(1);
  const slate = street(1) < 0.35;
  const roof = slate ? of(SLATES, own(2)) : of(TILES, street(2) * 0.6 + own(2) * 0.4);
  if (wall < 0.32)
    return { stuff: Stuff.brick, colour: of(BRICKS, street(3) * 0.6 + own(3) * 0.4), roof };
  if (wall < 0.42) return { stuff: Stuff.timber, colour: of(WHITES, own(3)), roof };
  if (wall < 0.52) return { stuff: Stuff.boards, colour: tone(of(PLASTERS, own(3)), 0.92), roof };
  return { stuff: Stuff.plaster, colour: of(PLASTERS, own(3)), roof };
}

const FRONT = CityWall.front;
const PARTY = CityWall.party;
const chimney = (y: Yard, u: number, v: number, top: number, hex: number) => {
  y.box(CityThing.wall, [u, v, 0.95, 0.65], top - 2.2, top + 0.9, hex);
  y.box(CityThing.stack, [u - 0.2, v, 0.26, 0.26], top + 0.9, top + 1.3, 0x8a4a34);
  y.box(CityThing.stack, [u + 0.2, v, 0.26, 0.26], top + 0.9, top + 1.25, 0x8a4a34);
};
/** On a slope towards the street (`side` -1) or the garden. `v`: where its front stands. */
const dormer = (
  y: Yard,
  u: number,
  v: number,
  side: number,
  low: number,
  deep: number,
  wall: number,
) => {
  const ring = boxOf(u, v - side * (deep / 2), 1.7, deep);
  // Its first edge is its front.
  const points = side < 0 ? ring : [ring[2]!, ring[3]!, ring[0]!, ring[1]!];
  y.thing(CityThing.dormer, points, low, low + 2.4, wall, { shape: Shape.gabled, rise: 0.8 });
};
/** Panels on a roof that falls towards v, laid as a thin wedge. */
const panels = (
  y: Yard,
  u: number,
  v: number,
  w: number,
  d: number,
  low: number,
  rise: number,
  side: number,
) => {
  // A lean-to is lowest where the way down points; its longest side has to lie along the eaves.
  const ring = boxOf(u, v, w, d);
  const points = side < 0 ? ring : [ring[2]!, ring[3]!, ring[0]!, ring[1]!];
  y.thing(CityThing.solar, points, low, low + rise, 0x101828, { shape: Shape.skillion, rise });
};
const shed = (y: Yard, u: number, v: number, hex: number) =>
  y.box(CityThing.wood, [u, v, 2.6, 2.1], -0.3, 2.7, hex, { shape: Shape.gabled, rise: 0.7 });

/** Hedges, fences and walls around a garden, but not towards the street. */
function bounds(y: Yard, from: number, hex: number, left = true, right = true): void {
  const { wide, deep, lot } = y;
  const h = wide / 2 - 0.35;
  const kind = chance(lot.street, 9);
  // Every lot does its right and back side; the left one only where nobody else does.
  const side = (a: readonly [number, number], b: readonly [number, number], n: number) => {
    const roll = chance(lot.seed, n + 200) * 0.5 + kind * 0.5;
    if (roll < 0.55) y.line(CityThing.hedge, a, b, 0.7, 1.3 + roll, hex);
    else if (roll < 0.8) y.line(CityThing.wood, a, b, 0.08, 1.6, of(WOODS, roll));
    else y.line(CityThing.wall, a, b, 0.25, 1.6, 0x9a4a35);
  };
  if (right) side([h, from], [h, deep - 0.3], 1);
  side([h, deep - 0.35], [-h, deep - 0.35], 2);
  if (left && !lot.left) side([-h, deep - 0.3], [-h, from], 3);
}

/** A garden behind a house from `v` on: lawn, beds, a tree or two, what people put there. */
function garden(y: Yard, u0: number, u1: number, v: number): void {
  const { deep, lot, roll } = y;
  const [w, d] = [u1 - u0, deep - v];
  const u = (u0 + u1) / 2;
  if (d < 3) return;
  const paved = Math.min(3.2, d * 0.35);
  y.area(roll() < 0.4 ? Ground.deck : Ground.paved, boxOf(u, v + paved / 2, w * 0.62, paved));
  if (roll() < 0.7) {
    // A table and its chairs, and sometimes a parasol.
    const t = u + (roll() - 0.5) * w * 0.3;
    y.box(CityThing.wood, [t, v + paved * 0.55, 1.5, 0.8], 0.6, 0.72, of(WOODS, roll()));
    for (const s of [-1, 1])
      y.box(
        CityThing.wood,
        [t + s * 1.1, v + paved * 0.55, 0.45, 0.45],
        0,
        0.85,
        of(WOODS, roll()),
      );
    if (roll() < 0.4) {
      y.box(
        CityThing.plain,
        [t, v + paved * 0.55, 2.3, 2.3],
        2.1,
        2.7,
        [0xd8d0c0, 0xa83a30, 0x2f5a78][Math.floor(roll() * 3)]!,
        { shape: Shape.pyramidal, rise: 0.6 },
      );
    }
  }
  const back = deep - 1.4;
  if (w > 6 && d > 8 && lot.level >= 4 && roll() < 0.3 + 0.25 * (lot.level - 4)) {
    const at = v + paved + 3;
    y.area(Ground.paved, boxOf(u, at, 9.4, 5.4));
    y.area(Ground.pool, boxOf(u, at, 8, 4));
  } else if (d > 7 && roll() < 0.35) {
    // Vegetables in rows.
    const at = u0 + w * (roll() < 0.5 ? 0.27 : 0.73);
    y.area(Ground.earth, boxOf(at, back - 2, w * 0.36, 3.6));
    for (let i = 0; i < 4; i++)
      y.box(
        CityThing.bed,
        [at, back - 3.3 + i * 0.9, w * 0.32, 0.4],
        -0.1,
        0.3 + 0.3 * roll(),
        of(HEDGES, roll()),
      );
  }
  const free = v + paved;
  if (d > 6) {
    // Flagstones to the end of the garden, flowers along one side.
    const side = roll() < 0.5 ? -1 : 1;
    if (roll() < 0.6)
      for (let at = free + 0.6; at < deep - 2.6; at += 1.1)
        y.area(Ground.paved, boxOf(u + side * w * 0.2, at, 0.75, 0.6));
    if (roll() < 0.55)
      for (let at = free + 0.8; at < deep - 3; at += 2.1)
        y.box(
          CityThing.bed,
          [u - side * (w / 2 - 0.75), at, 0.6 + 0.4 * roll(), 1.5 + 0.5 * roll()],
          -0.2,
          0.35 + 0.6 * roll(),
          of(HEDGES, roll()),
        );
    const what = roll();
    const [px, pv] = [u - side * w * 0.08, free + (deep - free) * 0.45];
    if (what < 0.3) {
      // Washing.
      for (const s of [-1, 1])
        y.box(CityThing.iron, [px + s * 2.1, pv, 0.07, 0.07], -0.2, 1.9, 0x8a8e90);
      let at = px - 1.8;
      while (at < px + 1.5) {
        const wide = 0.4 + 0.7 * roll();
        const hex = of([0xe8e6e0, 0xd8dce4, 0x9a3a34, 0x4a6a8c, 0xd8c890, 0xe8e6e0], roll());
        y.box(CityThing.plain, [at + wide / 2, pv, wide, 0.04], 1.8 - 0.5 - 0.6 * roll(), 1.8, hex);
        at += wide + 0.12;
      }
    } else if (what < 0.42) {
      y.thing(CityThing.iron, roundOf(px, pv, 1.5, 10), 0.55, 0.65, 0x24262a);
      for (const s of [-1, 1])
        y.box(CityThing.iron, [px + s * 1.4, pv, 0.08, 0.08], -0.1, 0.6, 0x8a8e90);
    } else if (what < 0.5) {
      // A small glasshouse.
      y.box(CityThing.glass, [px, pv, 1.9, 2.6], -0.1, 2.3, 0xdcdedc, {
        shape: Shape.gabled,
        rise: 0.6,
      });
    }
  }
  y.box(CityThing.bed, [u, deep - 1.05, w * 0.8, 0.7], -0.2, 0.55, of(HEDGES, roll()));
  if (d > 5 && roll() < 0.62)
    shed(y, roll() < 0.5 ? u0 + 2 : u1 - 2, deep - 2.2, of(WOODS, roll()));
  const trees = d > 9 ? 2 : 1;
  for (let i = 0; i < trees; i++)
    y.tree(
      roll() < 0.5 ? Tree.fruit : Tree.garden,
      u0 + 1.6 + roll() * (w - 3.2),
      v + paved + 1.5 + roll() * (d - paved - 3),
      4 + roll() * 5,
    );
  if (roll() < 0.8) y.tree(Tree.bush, u0 + 1 + roll() * (w - 2), back, 1.2 + roll());
}

function rows(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const units = Math.max(2, Math.round(wide / 5.8));
  const w = wide / units;
  // The row keeps its line, its eaves and its slope.
  const set = 3 + 2 * chance(lot.street, 3);
  const d = 8.6;
  const floors = Math.max(2, Math.min(lot.floors, 3));
  const top = 3 + (floors - 1) * 2.9 + 0.35;
  const rise = 3 + chance(lot.street, 4);
  const open = (n: Lot | null) =>
    !(n && n.zone === lot.zone && !n.item && styleOf(n) === "row" && n.built >= 1);
  const bays = lot.level >= 3 && chance(lot.street, 5) < 0.6;
  for (let i = 0; i < units; i++) {
    const u = -wide / 2 + (i + 0.5) * w;
    const seed = (Math.imul(lot.seed + 1, i * 2 + 40503) >>> 7) & 0xffff;
    const c = clothes({ ...lot, seed }, 0);
    // The street agrees on its roofs.
    const roofColour =
      chance(lot.street, 21) < 0.35 ? of(SLATES, 0.4) : of(TILES, chance(lot.street, 22));
    const [first, last] = [i === 0 && open(lot.left), i === units - 1 && open(lot.right)];
    y.mass(boxOf(u, set + d / 2, w, d), {
      kind: Kind.terrace,
      top,
      colour: c.colour,
      stuff: c.stuff,
      seed,
      edges: [FRONT, first ? 0 : PARTY, 0, last ? 0 : PARTY],
      roof: Shape.gabled,
      rise,
      slope: "v",
      eaves: [0.35, first ? 0.2 : 0, 0.35, last ? 0.2 : 0],
      roofColour,
    });
    if (i % 2 === 0)
      chimney(y, u + w / 2, set + d / 2, top + rise, of(BRICKS, chance(lot.street, 6)));
    const door = doorAt(Kind.terrace, u + w / 2, w, seed);
    y.area(Ground.setts, boxOf(door, set / 2, 1.3, set + 0.4));
    y.box(CityThing.plain, [door, set - 0.45, 1.5, 0.9], -0.3, 0.16, 0x8c8880);
    const aside = door > u ? u - w * 0.22 : u + w * 0.22;
    if (bays) {
      y.box(
        CityThing.bay,
        [aside, set - 0.4, 2.1, 0.8],
        -0.3,
        3.1,
        c.stuff === Stuff.timber ? 0xe6e4de : c.colour,
      );
      y.box(CityThing.plain, [aside, set - 0.45, 2.3, 0.95], 3.1, 3.25, 0xd8d4c8);
    } else y.box(CityThing.bed, [aside, set - 0.45, 2, 0.6], -0.2, 0.5, of(HEDGES, roll()));
    if (lot.level >= 2 && chance(seed, 3) < 0.25 + lot.level * 0.1)
      dormer(y, u, set + 1.4, -1, top + rise * 0.25, 2.4, of(WHITES, chance(seed, 4)));
    if (lot.level >= 4 && chance(seed, 5) < 0.45)
      panels(y, u, set + d * 0.75, w * 0.6, 2.2, top + rise * 0.42, rise * 0.5, 1);
    // An extension towards the garden.
    let from = set + d;
    if (chance(seed, 6) < 0.6) {
      const glass = lot.level >= 3 && chance(seed, 7) < 0.5;
      const [ew, ed] = [w * 0.55, 3];
      const at = u + (i % 2 ? -1 : 1) * (w - ew) * 0.5;
      if (glass)
        y.box(CityThing.glass, [at, from + ed / 2, ew, ed], -0.2, 2.9, 0xe8e6e0, {
          shape: Shape.skillion,
          rise: 0.6,
        });
      else
        y.mass(boxOf(at, from + ed / 2, ew, ed), {
          kind: Kind.home,
          top: 2.5,
          colour: c.colour,
          stuff: c.stuff,
          seed,
          roof: Shape.skillion,
          rise: 0.8,
          slope: "v",
          eaves: [0, 0.1, 0.2, 0.1],
          roofColour,
        });
      from += ed * 0.2;
    }
    garden(y, u - w / 2, u + w / 2, from);
    if (i < units - 1)
      y.line(
        CityThing.wood,
        [u + w / 2, set + d],
        [u + w / 2, deep - 0.4],
        0.08,
        1.5,
        of(WOODS, chance(lot.seed, 30)),
      );
    y.line(CityThing.wall, [door - 0.7, 0.15], [u - w / 2, 0.15], 0.2, 0.7, 0x9a4a35);
    y.line(CityThing.wall, [u + w / 2, 0.15], [door + 0.7, 0.15], 0.2, 0.7, 0x9a4a35);
    y.box(
      CityThing.plain,
      [door + 1.05, set - 0.4, 0.55, 0.6],
      -0.1,
      1.05,
      [0x2c3a30, 0x3a3a3e, 0x2f4a70][i % 3]!,
    );
  }
  bounds(y, set + d, of(HEDGES, chance(lot.seed, 31)));
}

function detached(y: Yard, style: Style): void {
  const { lot, wide, deep, roll } = y;
  const c = clothes(lot, 1);
  const grand = lot.level >= 4 && style === "house";
  const small = style === "cottage";
  const kind = grand ? Kind.villa : Kind.home;
  const storey = grand ? 3.3 : 2.75;
  const floors = small ? 1 : Math.max(lot.floors, grand ? 2 : 1);
  const top =
    (grand ? 3.5 : 2.8) + (floors - 1) * storey + (grand ? 0.45 : 0.15) + (small ? 0.3 : 0);
  const mirrored = roll() < 0.5 ? -1 : 1;
  const w = Math.min(wide - 6.2, (grand ? 11.5 : small ? 8.5 : 9.5) + 1.6 * roll());
  const d = grand ? 9.5 + roll() : 7.4 + 1.2 * roll();
  const set = Math.min(4.5 + 2.5 * chance(lot.street, 7), Math.max(deep - d - 5, 3));
  // To one side, so that a drive fits beside it.
  const u = -mirrored * Math.max(0, (wide - w) / 2 - 1.6);
  const v = set + d / 2;
  const ridge = chance(lot.street, 8) < 0.7 ? "v" : "u";
  const hipped = grand ? roll() < 0.6 : roll() < 0.15;
  const span = ridge === "v" ? d : w;
  const rise = Math.min(span * (small ? 0.52 : grand ? 0.34 : 0.42), 5);
  const eaves = grand ? 0.6 : 0.4;
  y.mass(boxOf(u, v, w, d), {
    kind,
    top,
    colour: c.colour,
    stuff: c.stuff,
    edges: [FRONT, 0, 0, 0],
    roof: hipped ? Shape.hipped : Shape.gabled,
    rise,
    slope: ridge,
    eaves: hipped ? eaves : ridge === "v" ? [eaves, 0.25, eaves, 0.25] : [0.25, eaves, 0.25, eaves],
    roofColour: c.roof,
  });
  const right = u + w / 2;
  const door = doorAt(kind, right, w, lot.seed);
  // A wing with a gable to the street, or one into the garden.
  const wing = !small && (grand || roll() < 0.55);
  let back = set + d;
  if (wing) {
    const ww = Math.min(w * 0.42, 4.6);
    const forward = Math.abs(door - (u + (mirrored * (w - ww)) / 2)) > ww / 2 + 0.9 && set > 3.6;
    const at = u + (mirrored * (w - ww)) / 2;
    const [from, to] = forward ? [set - 1.5, set + d * 0.6] : [set + d * 0.4, set + d + 3];
    y.mass(boxOf(at, (from + to) / 2, ww, to - from), {
      kind,
      top: top - (grand ? 0 : 0.2),
      colour: c.colour,
      stuff: c.stuff,
      seed: lot.seed ^ 0x2a7,
      roof: Shape.gabled,
      rise: Math.min(ww * 0.45, rise * 0.86),
      slope: "u",
      eaves: [0.25, eaves, 0.25, eaves],
      roofColour: c.roof,
    });
    if (!forward) back += 0.8;
  }
  if (small || (!grand && roll() < 0.5 && ridge === "v")) {
    const many = w > 9 ? 2 : 1;
    for (let i = 0; i < many; i++)
      dormer(
        y,
        u + (many === 1 ? 0 : (i - 0.5) * w * 0.5),
        set + (ridge === "v" ? 1.2 : 0.4),
        -1,
        top + rise * 0.2,
        2.2,
        small ? c.colour : 0xe6e4de,
      );
  }
  chimney(
    y,
    u - mirrored * w * 0.3,
    v + (ridge === "v" ? 0.4 : 0),
    top + rise * (hipped ? 0.85 : ridge === "v" ? 0.98 : 0.55),
    of(BRICKS, roll()),
  );
  if (lot.level >= 3 && ridge === "v" && !hipped && roll() < 0.35 + 0.1 * lot.level)
    panels(y, u, v + d * 0.25, w * 0.6, d * 0.34, top + rise * 0.24, rise * 0.68, 1);
  // The porch.
  y.box(CityThing.plain, [door, set - 0.7, grand ? 3 : 1.9, 1.4], -0.4, 0.18, 0x9a958c);
  if (grand) {
    for (const s of [-1, 1])
      y.box(CityThing.plain, [door + s * 1.2, set - 1.2, 0.28, 0.28], 0.18, 2.9, 0xe8e4da);
    y.box(CityThing.plain, [door, set - 0.7, 3, 1.5], 2.9, 3.25, 0xe8e4da);
  } else if (roll() < 0.6)
    y.box(CityThing.wood, [door, set - 0.6, 1.9, 1.2], 2.4, 3, of(TILES, 0.3), {
      shape: Shape.skillion,
      rise: 0.5,
    });

  // The drive, a garage at its end, a car.
  const lane = mirrored * (wide / 2 - 2.1);
  y.area(Ground.lawn, boxOf(0, deep / 2, wide, deep));
  const garage = !small && lot.level >= 2 && roll() < 0.75;
  const end = garage ? set + 2.2 : set + 3.5;
  y.area(roll() < 0.4 ? Ground.gravel : Ground.setts, boxOf(lane, end / 2 - 0.3, 3, end + 0.6));
  if (garage) {
    y.mass(boxOf(lane, set + 2.2 + 3, 3.4, 6), {
      kind: Kind.port,
      top: 2.5,
      colour: c.colour,
      stuff: c.stuff === Stuff.timber ? Stuff.plaster : c.stuff,
      edges: [FRONT, 0, 0, 0],
      ...(roll() < 0.6 && { roof: Shape.gabled, rise: 1.5, slope: "u" as const, eaves: 0.2 }),
      roofColour: c.roof,
    });
  }
  if (roll() < 0.7) y.car(lane, Math.max(2.8, end - 2.8));
  y.area(roll() < 0.5 ? Ground.setts : Ground.paved, boxOf(door, set / 2 - 0.2, 1.1, set - 0.9));
  // Beds under the windows, a low hedge at the street with gaps for the way in.
  y.box(
    CityThing.bed,
    [u - mirrored * w * 0.24, set - 0.5, w * 0.36, 0.7],
    -0.2,
    0.6,
    of(HEDGES, roll()),
  );
  const hex = of(HEDGES, chance(lot.street, 10));
  const gaps = [
    [door - 0.9, door + 0.9],
    [lane - 1.7, lane + 1.7],
  ].toSorted((a, b) => a[0]! - b[0]!);
  let at = -wide / 2 + 0.3;
  const line = chance(lot.street, 11);
  for (const [a, b] of [...gaps, [wide / 2 - 0.3, 0]]) {
    if (a! - at > 0.8) {
      if (line < 0.5) y.line(CityThing.hedge, [a!, 0.45], [at, 0.45], 0.6, 0.9, hex);
      else if (line < 0.75)
        y.line(CityThing.fence, [a!, 0.3], [at, 0.3], 0.06, 0.95, of(WHITES, 0.3));
      else y.line(CityThing.wall, [a!, 0.3], [at, 0.3], 0.28, 0.75, 0xa89c88);
    }
    at = Math.max(at, b!);
  }
  bounds(y, 0.6, hex);
  garden(y, -wide / 2 + 0.8, wide / 2 - 0.8, back);
  if (set > 5 && roll() < 0.7)
    y.tree(roll() < 0.3 ? Tree.conifer : Tree.garden, u - mirrored * w * 0.35, 2.4, 5 + 4 * roll());
}

/** White boxes that lie on each other, with large panes and flat roofs. */
function cube(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const white = of(WHITES, roll());
  const side = roll() < 0.5 ? -1 : 1;
  const w = Math.min(wide - 5, 12);
  const d = 8;
  const set = Math.min(5, Math.max(3, deep - 17));
  const u = (side * (wide - w)) / 2 - side * 1.4;
  y.area(Ground.lawn, boxOf(0, deep / 2, wide, deep));
  const roofColour = roll() < 0.5 ? 0x5a7038 : 0xa8a49a;
  y.mass(boxOf(u, set + d / 2, w, d), {
    kind: Kind.cube,
    top: 3.4,
    colour: white,
    edges: [FRONT, 0, 0, 0],
    roofColour,
  });
  const upper = w * 0.62;
  const at = u + side * (w - upper) * 0.5;
  const dark = roll() < 0.5;
  y.mass(boxOf(at, set + d / 2 - 0.9, upper, d - 0.6), {
    kind: Kind.cube,
    from: 3.4,
    top: 6.6,
    colour: dark ? of(WOODS, roll()) : white,
    stuff: dark ? Stuff.boards : Stuff.plaster,
    edges: [0, 0, 0, 0] as Edges,
    roofColour: 0x8a8780,
  });
  if (lot.level >= 3)
    for (let i = 0; i < 3; i++)
      y.box(
        CityThing.solar,
        [at - upper * 0.3 + i * upper * 0.3, set + d * 0.4, 1.7, 1.1],
        6.7,
        7.15,
        0x101828,
        { shape: Shape.skillion, rise: 0.4 },
      );
  // A terrace on the lower roof.
  const [t0, tw] = [u - side * upper * 0.5, w - upper];
  y.box(CityThing.railing, [t0, set + d / 2, tw - 0.3, d - 0.4], 3.4, 4.6, 0x505458, {
    open: true,
  });
  const lane = -side * (wide / 2 - 2.2);
  y.area(Ground.paved, boxOf(lane, set / 2 + 1.5, 3.2, set + 3));
  if (roll() < 0.75) y.car(lane, 3);
  y.area(Ground.gravel, boxOf(u, set - 0.6, w, 1.2));
  y.line(
    CityThing.wall,
    [side * (wide / 2 - 0.3), 0.3],
    [lane + side * 1.8, 0.3],
    0.25,
    1.1,
    white,
  );
  bounds(y, 0.6, of(HEDGES, roll()));
  garden(y, -wide / 2 + 0.8, wide / 2 - 0.8, set + d);
}

export function homes(y: Yard): void {
  const style = styleOf(y.lot);
  if (style === "row") rows(y);
  else if (style === "cube") cube(y);
  else detached(y, style);
}
