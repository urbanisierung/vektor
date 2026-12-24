/** Where many live: closed rows of old houses, panel slabs, houses of today. */
import { Tree } from "../order";
import { awning, AWNINGS, bayAt, bounds, chamfered, chimney, dormer, open, yards } from "./parts";
import {
  boxOf,
  BRICKS,
  chance,
  CityThing,
  CityWall,
  Ground,
  HEDGES,
  Kind,
  type Lot,
  of,
  PLASTERS,
  Shape,
  SLATES,
  Stuff,
  TILES,
  tone,
  WHITES,
  WOODS,
  type Yard,
} from "./kit";

type Style = "row" | "slab" | "modern";

function styleOf(lot: Lot): Style {
  const roll = chance(lot.street, 31);
  return roll < 0.45 ? "row" : roll < 0.65 ? "slab" : "modern";
}

const sedum = 0x5a7038;
const isRow = (l: Lot): boolean => styleOf(l) === "row";
const floorAt = (k: number): number => 3.9 + (k - 1) * 3.4;

/** Setts, a tree, bins, a rack for bicycles, beds: between `from` and the back of the lot. */
function courtyard(y: Yard, u0: number, u1: number, from: number): void {
  const { deep, lot, roll } = y;
  const [u, w, d] = [(u0 + u1) / 2, u1 - u0, deep - from];
  if (d < 4 || w < 5) return;
  y.area(Ground.setts, boxOf(u, from + d / 2, w, d));
  y.box(CityThing.plain, [u1 - 1.4, from + 1, 2, 0.9], -0.2, 1.2, 0x3a4a40);
  if (lot.level < 4 || w < 9) return yards(y, u0, u1, from + 1.8);
  y.tree(Tree.court, u + (roll() - 0.5) * w * 0.3, from + d * 0.55, 6 + 5 * roll());
  y.box(CityThing.railing, [u0 + 2, from + 1.2, 2.8, 0.7], -0.1, 0.9, 0x44484c, { open: true });
  y.box(CityThing.bed, [u, deep - 1.1, w * 0.7, 0.8], -0.2, 0.6, of(HEDGES, roll()));
  y.area(Ground.lawn, boxOf(u, from + d * 0.55, w * 0.55, d * 0.5));
  y.box(CityThing.wood, [u - w * 0.18, from + d * 0.55, 1.8, 0.7], 0, 0.55, of(WOODS, roll()));
  y.tree(Tree.bush, u0 + 1.5, deep - 2.4, 1.6);
}

/** A closed row along the street, turning the corner where there is one. */
function row(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const fronts = Math.min(3, Math.max(2, Math.round(wide / 12)));
  const w = wide / fronts;
  const v0 = 1 + 0.5 * chance(lot.street, 32);
  const d = 11 + chance(lot.street, 33);
  const back = v0 + d;
  const floors = Math.max(2, lot.floors);
  const top = 3.9 + (floors - 1) * 3.4 + 0.8;
  const mansard = chance(lot.street, 34) < 0.55;
  const roof = mansard ? Shape.mansard : Shape.gabled;
  const rise = mansard ? 3.2 : 3.6;
  const slate = chance(lot.street, 35) < 0.5;
  const roofColour = of(slate ? SLATES : TILES, chance(lot.street, 36));
  const sideParty = [
    open(lot, lot.left, isRow) ? 0 : CityWall.party,
    open(lot, lot.right, isRow) ? 0 : CityWall.party,
  ] as const;
  y.area(Ground.paved, boxOf(0, deep / 2, wide, deep));
  let [from, to] = [-wide / 2, wide / 2];
  for (let i = 0; i < fronts; i++) {
    const u = -wide / 2 + (i + 0.5) * w;
    const [left, right] = [u - w / 2, u + w / 2];
    const seed = (Math.imul(lot.seed + 1, i * 2 + 40503) >>> 7) & 0xffff;
    const own = (n: number) => chance(seed, n + 60);
    const brick = own(0) < 0.18;
    const colour = brick ? of(BRICKS, own(1)) : of(PLASTERS, own(1));
    const stuff = brick ? Stuff.brick : Stuff.plaster;
    const side = i === 0 && lot.leftStreet ? -1 : i === fronts - 1 && lot.rightStreet ? 1 : 0;
    const shops = side || lot.level >= 3 ? CityWall.shops : 0;
    const parts = [i === 0 ? sideParty[0] : CityWall.party, 0] as const;
    const partRight = i === fronts - 1 ? sideParty[1] : CityWall.party;
    const look = { kind: Kind.block, colour, stuff, seed };
    if (side) {
      const c = chamfered([left, right, v0, back], 3, side, side > 0 ? parts[0] : partRight);
      y.mass(c.points, { ...look, top, edges: c.edges, roofColour: 0x6a6660 });
      const at = side > 0 ? right - 2.4 : left + 2.4;
      y.mass(boxOf(at, v0 + 2.4, 4.4, 4.4), {
        ...look,
        from: top,
        top: top + 4.2,
        roof: Shape.pyramidal,
        rise: 3.6,
        eaves: 0.3,
        roofColour,
      });
      if (lot.level >= 5)
        y.box(CityThing.bed, [u, back - 1.2, w - 2, 1.2], top, top + 0.7, 0x3b5a26);
      awning(y, u - side * 1.5, v0, w - 4, of(AWNINGS, own(2)));
      // The wing down the side street.
      const ww = Math.min(10, w);
      const wing = deep - 0.4 - back;
      const at2 = side > 0 ? right - ww / 2 : left + ww / 2;
      if (wing > 5) {
        const edges = side > 0 ? [0, 0, 0, shops] : [0, shops, 0, 0];
        y.mass(boxOf(at2, back + wing / 2, ww, wing), {
          ...look,
          top,
          edges,
          roof,
          rise,
          slope: "u",
          eaves: [0, 0.3, 0.3, 0.3],
          roofColour,
        });
        if (side > 0) to = right - ww;
        else from = left + ww;
      }
    } else {
      y.mass(boxOf(u, v0 + d / 2, w, d), {
        ...look,
        top,
        edges: [CityWall.front | shops, parts[0], 0, partRight],
        roof,
        rise,
        slope: "v",
        eaves: [0.4, 0, 0.4, 0],
        roofColour,
      });
      if (shops) awning(y, u, v0, w - 1.4, of(AWNINGS, own(2)));
      decorate(y, right, w, v0, floors, top, colour, own);
      if (lot.level >= 2) {
        const many = Math.min(3, Math.floor(w / 3.6));
        for (let k = 0; k < many; k++)
          dormer(
            y,
            bayAt(right, w, 2.4, (k + 0.5) / many),
            v0 + (mansard ? 0.2 : 1.3),
            top + (mansard ? 0.25 : rise * 0.2),
            of(WHITES, own(3)),
          );
      }
    }
    chimney(y, left + 0.35, v0 + d / 2, top + rise, of(BRICKS, chance(lot.street, 37)));
    if (i === fronts - 1) chimney(y, right - 0.35, v0 + d / 2, top + rise, of(BRICKS, roll()));
  }
  // A house in the courtyard of a deep lot.
  if (deep - back > 16 && to - from > 10) {
    const [hw, hd] = [(to - from) * 0.55, 7];
    y.mass(boxOf(from + hw / 2 + 0.5, deep - hd / 2 - 0.5, hw, hd), {
      kind: Kind.block,
      top: 8.1,
      colour: tone(of(PLASTERS, roll()), 0.9),
      edges: [CityWall.front, 0, 0, 0],
      roof: Shape.gabled,
      rise: 2.4,
      slope: "v",
      eaves: 0.25,
      roofColour,
    });
    courtyard(y, from + hw + 1, to, back);
    y.area(Ground.setts, boxOf(from + hw / 2 + 0.5, (back + deep - hd) / 2, hw, deep - hd - back));
    y.tree(Tree.court, from + hw * 0.4, (back + deep - hd) / 2, 7);
  } else courtyard(y, from, to, back);
  if (deep - back > 4) bounds(y, back, 0x9a7a66);
}

/** Balconies and bays in lines over the window bays of one front. */
function decorate(
  y: Yard,
  right: number,
  w: number,
  v0: number,
  floors: number,
  top: number,
  colour: number,
  own: (n: number) => number,
): void {
  const { level, street } = y.lot;
  if (level < 2 || floors < 3) return;
  const roll = chance(street, 38) * 0.6 + own(4) * 0.4;
  const u = right - w / 2;
  const balcony = (at: number, wide: number, z: number) => {
    y.box(CityThing.plain, [at, v0 - 0.45, wide, 0.9], z - 0.12, z + 0.05, 0xd8d4c8);
    y.box(CityThing.railing, [at, v0 - 0.45, wide, 0.9], z + 0.05, z + 1.05, 0x2a2c30, {
      open: true,
    });
  };
  if (roll < 0.35) {
    balcony(u, w - 1, floorAt(1));
    balcony(u, w - 1, floorAt(floors - 1));
    return;
  }
  const columns = w > 11 && level >= 4 ? [0.2, 0.8] : [own(5) < 0.5 ? 0.3 : 0.7];
  for (const at of columns) {
    const bu = bayAt(right, w, 2.4, at);
    if (roll < 0.65) {
      const end = Math.max(floorAt(2), top - 0.8 - 3.4);
      y.box(CityThing.bay, [bu, v0 - 0.3, 2.3, 0.6], floorAt(1), end, tone(colour, 1.06));
      balcony(bu, 2.5, end);
    } else for (let k = 1; k < Math.min(floors, 6); k++) balcony(bu, 2.1, floorAt(k));
  }
}

/** Cars nose to the street in a line at `v`. */
function parking(y: Yard, v: number): void {
  const many = Math.min(8, Math.floor((y.wide - 3) / 2.8));
  y.area(Ground.paved, boxOf(0, v, many * 2.8 + 1, 5.4));
  for (let i = 0; i < many; i++) if (y.roll() < 0.65) y.car((i - (many - 1) / 2) * 2.8, v);
}

function playground(y: Yard, u: number, v: number): void {
  y.area(Ground.sand, boxOf(u, v, 6, 5));
  y.box(CityThing.wood, [u - 1.4, v, 1.4, 1.4], 0, 2.2, 0xa86a3a, {
    shape: Shape.pyramidal,
    rise: 0.8,
  });
  y.box(CityThing.plain, [u + 0.3, v, 2, 0.6], 0.5, 1.1, 0xc8402a);
  y.box(CityThing.wood, [u + 2.2, v - 1.4, 0.5, 1.8], 0, 0.5, 0x8c7458);
}

/** A free standing house of panels. */
function slab(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const floors = Math.max(3, lot.floors);
  const top = 2.9 + (floors - 1) * 2.8 + 0.5;
  const w = wide - 4;
  const d = 11;
  const set = 3.5;
  const v = set + d / 2;
  const body = of([0xe6e2d8, 0xd8d0c0, 0xcfd4d6, 0xe8dcc4], chance(lot.street, 40));
  const accent = [0xb0553a, 0x3a6a80, 0xc8962e, 0x5a7a4a, 0x8a3a4a] as const;
  const a = of(accent, chance(lot.street, 41));
  const b = of(accent, chance(lot.street, 42));
  y.area(Ground.lawn, boxOf(0, deep / 2, wide, deep));
  y.mass(boxOf(0, v, w, d), {
    kind: Kind.slab,
    top,
    colour: body,
    stuff: Stuff.concrete,
    edges: [CityWall.front, 0, 0, 0],
    roofColour: 0x77746e,
  });
  const stairs = Math.max(1, Math.round(w / 14));
  const each = w / stairs;
  for (let i = 0; i < stairs; i++) {
    const u = -w / 2 + (i + 0.5) * each;
    y.box(CityThing.plain, [u, set - 0.12, 2.2, 0.3], 2.6, top + 0.3, i % 2 ? b : a);
    y.box(CityThing.plain, [u, set - 0.6, 3, 1.2], 2.4, 2.65, 0x9a958c);
    y.area(Ground.paved, boxOf(u, set / 2, 1.8, set));
    y.box(CityThing.bulkhead, [u, v, 3, 3.4], top, top + 2.2, 0xb8b4ac);
  }
  if (lot.level >= 2) {
    const columns = Math.min(2, stairs);
    for (let i = 0; i < columns; i++) {
      const u = -w / 2 + (i + 0.5) * (w / columns) + (i % 2 ? -1 : 1) * (w / columns) * 0.27;
      for (let k = 1; k < floors; k++) {
        const z = 2.9 + (k - 1) * 2.8;
        y.box(CityThing.plain, [u, set - 0.55, 3.4, 1.1], z - 0.1, z + 1, i % 2 ? b : a);
        // Towards the garden everybody has one, and some have glazed theirs.
        for (const s of [-1, 1]) {
          const at = u + s * 3.2;
          if (Math.abs(at) > w / 2 - 1.8) continue;
          y.box(CityThing.plain, [at, set + d + 0.6, 3.2, 1.2], z - 0.1, z + 0.95, tone(body, 0.9));
          if (roll() < 0.22)
            y.box(CityThing.glass, [at, set + d + 0.58, 3.1, 1.1], z + 0.95, z + 2.6, 0xdcdedc);
        }
      }
    }
  }
  if (lot.level >= 3)
    for (const s of [-1, 1])
      y.box(CityThing.solar, [s * w * 0.24, v + 3.2, w * 0.36, 1.6], top, top + 0.6, 0x101828, {
        shape: Shape.skillion,
        rise: 0.5,
      });
  const behind = set + d;
  const park = deep - 3.2;
  if (deep - behind > 6) parking(y, park);
  if (deep - behind > 13 && lot.level >= 2) playground(y, -wide * 0.22, behind + 4);
  if (deep - behind > 11) {
    y.tree(Tree.court, wide * 0.18, behind + 3.5, 6 + 4 * roll());
    y.tree(Tree.garden, wide * 0.34, behind + 4.5, 5 + 4 * roll());
  }
  const h = wide / 2 - 0.5;
  const hex = of(HEDGES, roll());
  for (const s of [-1, 1]) y.line(CityThing.hedge, [s * h, 1], [s * h, deep - 6.5], 0.6, 1.1, hex);
  y.tree(Tree.garden, -wide / 2 + 2, 1.8, 5);
  y.tree(Tree.bush, wide / 2 - 2, 1.8, 1.6);
}

/** Houses of today: a set back top floor, deep balconies, green roofs. */
function modern(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const rich = lot.level;
  const floors = Math.max(3, lot.floors);
  const bodies = wide >= 26 && chance(lot.seed, 43) < 0.6 ? 2 : 1;
  const gap = bodies === 2 ? 4 : 0;
  const w = (wide - 3 - gap) / bodies;
  const set = 3;
  const d = Math.min(13, deep - set - 7);
  const lower = 3.2 + (floors - 2) * 2.95 + 0.45;
  y.area(Ground.paved, boxOf(0, deep / 2, wide, deep));
  for (let i = 0; i < bodies; i++) {
    const u = (i - (bodies - 1) / 2) * (w + gap);
    const seed = (Math.imul(lot.seed + 3, i * 2 + 40503) >>> 7) & 0xffff;
    const own = (n: number) => chance(seed, n + 70);
    const kind = own(0);
    const stuff = kind < 0.25 ? Stuff.brick : kind < 0.4 ? Stuff.boards : Stuff.plaster;
    const colour =
      stuff === Stuff.brick
        ? of(BRICKS, own(1))
        : stuff === Stuff.boards
          ? of(WOODS, own(1))
          : of(WHITES, own(1));
    const roofColour = rich >= 3 && own(2) < 0.7 ? sedum : 0x8a8780;
    const look = { kind: Kind.flats, seed };
    y.mass(boxOf(u, set + d / 2, w, d), {
      ...look,
      top: lower,
      colour,
      stuff,
      edges: [CityWall.front, 0, 0, 0],
      roofColour: 0xa8a49a,
    });
    const [uw, ud] = [w - 2.6, d - 2.8];
    const wood = stuff !== Stuff.boards && own(3) < 0.55;
    y.mass(boxOf(u, set + 1.8 + ud / 2, uw, ud), {
      ...look,
      from: lower,
      top: lower + 3.4,
      colour: wood ? of(WOODS, own(4)) : of(WHITES, own(4)),
      stuff: wood ? Stuff.boards : Stuff.plaster,
      roofColour,
    });
    y.box(CityThing.railing, [u, set + d / 2, w - 0.3, d - 0.3], lower, lower + 1.05, 0x505458, {
      open: true,
    });
    if (rich >= 2) {
      const bw = w * 0.56;
      const solid = own(5) < 0.5;
      for (let k = 1; k < floors - 1; k++) {
        const z = 3.2 + (k - 1) * 2.95;
        const at = u + (k % 2 ? -1 : 1) * (w - bw - 0.4) * 0.5;
        y.box(CityThing.plain, [at, set - 0.7, bw, 1.4], z - 0.18, z + 0.02, 0xe6e4de);
        y.box(
          solid ? CityThing.plain : CityThing.railing,
          [at, set - (solid ? 1.34 : 0.7), bw, solid ? 0.1 : 1.4],
          z + 0.02,
          z + 1,
          solid ? tone(colour, 1.08) : 0x3a3e42,
          solid ? undefined : { open: true },
        );
      }
    }
    if (rich >= 3)
      y.box(CityThing.solar, [u, set + d * 0.55, uw * 0.7, 2], lower + 3.4, lower + 4, 0x101828, {
        shape: Shape.skillion,
        rise: 0.5,
      });
    if (rich >= 5) {
      y.box(CityThing.planter, [u - w * 0.3, set + 0.9, 2.4, 0.8], lower, lower + 0.7, 0x5a4a3a);
      y.box(CityThing.bed, [u + w * 0.25, set + 0.9, 3, 0.8], lower, lower + 0.9, 0x3b5a26);
      y.box(CityThing.wood, [u, set + 0.9, 1.4, 0.8], lower, lower + 0.6, 0x8c7458);
    }
    if (rich >= 2) {
      y.area(Ground.lawn, boxOf(u, set / 2, w - 3, set - 0.6));
      y.box(CityThing.bed, [u - w * 0.25, 1.2, w * 0.3, 0.8], -0.2, 0.6, of(HEDGES, roll()));
      y.tree(Tree.fruit, u + w * 0.3, 1.5, 4 + 2 * roll());
    }
  }
  // The ramp down to the cars, then what the neighbours share.
  const behind = set + d;
  const free = deep - behind;
  const ramp = wide / 2 - 2.2;
  y.area(Ground.setts, boxOf(ramp, behind + free / 2, 3.6, free));
  for (const s of [-1.9, 1.9])
    y.line(
      CityThing.wall,
      [ramp + s, behind + 0.5],
      [ramp + s, behind + Math.min(6, free - 1)],
      0.2,
      0.8,
      0xb0aca4,
    );
  y.car(ramp, deep - 2.8);
  y.area(Ground.lawn, boxOf(-2.2, behind + free / 2, wide - 5, free - 0.6));
  if (free > 6) {
    y.area(Ground.deck, boxOf(-wide * 0.18, behind + 2, 7, 3.4));
    y.box(CityThing.wood, [-wide * 0.18, behind + 2, 2, 0.9], 0, 0.75, of(WOODS, roll()));
  }
  if (free > 10 && rich >= 2) playground(y, -wide * 0.2, deep - 4.5);
  if (free > 6)
    for (const at of [0.06, 0.22])
      y.tree(Tree.court, wide * at - 2, behind + free * 0.6, 5 + 4 * roll());
  bounds(y, behind, 0xb0aca4);
}

export function flats(y: Yard): void {
  const style = styleOf(y.lot);
  if (style === "row") row(y);
  else if (style === "slab") slab(y);
  else modern(y);
}
