/** Shop houses in closed rows, single storey shops, department stores and market halls. */
import { Tree } from "../order";
import {
  awning,
  AWNINGS,
  bounds,
  cafe,
  chamfered,
  chimney,
  dormer,
  open,
  SIGNS,
  yards,
} from "./parts";
import {
  boxOf,
  BRICKS,
  chance,
  CityThing,
  CityWall,
  Ground,
  Kind,
  type Lot,
  of,
  PLASTERS,
  Shape,
  SLATES,
  Stuff,
  TILES,
  WHITES,
  WOODS,
  type Yard,
} from "./kit";

type Style = "row" | "single" | "store" | "market";

function styleOf(lot: Lot): Style {
  if (lot.level >= 3 && lot.wide >= 24) return chance(lot.seed, 80) < 0.65 ? "store" : "market";
  return lot.level <= 1 && lot.wide <= 16 ? "single" : "row";
}

const isRow = (l: Lot): boolean => styleOf(l) === "row";

/** Bins, crates and a delivery car behind the house. */
function back(y: Yard, from: number): void {
  const { wide, deep, roll } = y;
  const d = deep - from;
  if (d < 3) return;
  y.area(Ground.setts, boxOf(0, from + d / 2, wide, d));
  y.box(CityThing.plain, [-wide / 2 + 1.5, from + 1, 2, 0.9], -0.2, 1.2, 0x3a4a40);
  if (d > 5.5) yards(y, -wide / 2, wide / 2, from + 1.6);
  else {
    y.box(CityThing.wood, [-wide / 2 + 1.3, deep - 1.6, 1.2, 1.2], -0.1, 1.1, of(WOODS, roll()));
    y.box(CityThing.wood, [-wide / 2 + 2.6, deep - 1.4, 0.9, 0.9], -0.1, 0.8, of(WOODS, roll()));
  }
  bounds(y, from, 0x9a7a66);
}

/** Old houses of 6 to 10 m, shops below and flats above. */
function row(y: Yard): void {
  const { lot, wide, deep } = y;
  const fronts = Math.max(1, Math.round(wide / 8));
  const w = wide / fronts;
  const terrace = lot.level >= 2 && chance(lot.street, 81) < 0.3;
  const v0 = terrace ? 3.6 : 0.8 + 0.4 * chance(lot.street, 82);
  const d = Math.min(11, deep - v0 - 4);
  const floors = Math.max(2, Math.min(4, lot.floors));
  const slate = chance(lot.street, 83) < 0.35;
  const roofColour = of(slate ? SLATES : TILES, chance(lot.street, 84));
  y.area(terrace ? Ground.setts : Ground.paved, boxOf(0, deep / 2, wide, deep));
  for (let i = 0; i < fronts; i++) {
    const u = -wide / 2 + (i + 0.5) * w;
    const [left, right] = [u - w / 2, u + w / 2];
    const seed = (Math.imul(lot.seed + 1, i * 2 + 40503) >>> 7) & 0xffff;
    const own = (n: number) => chance(seed, n + 90);
    const brick = own(0) < 0.2;
    const colour = brick ? of(BRICKS, own(1)) : of(PLASTERS, own(1));
    const look = { kind: Kind.block, seed, colour, stuff: brick ? Stuff.brick : Stuff.plaster };
    // Eaves differ a little from house to house.
    const top = 3.9 + (floors - 1) * 3.4 + 0.8 + (own(2) - 0.5) * 0.6;
    const mansard = own(3) < 0.35;
    const rise = mansard ? 3 : 3 + own(4) * 1.4;
    const partLeft = i === 0 && open(lot, lot.left, isRow) ? 0 : CityWall.party;
    const partRight = i === fronts - 1 && open(lot, lot.right, isRow) ? 0 : CityWall.party;
    const side = i === 0 && lot.leftStreet ? -1 : i === fronts - 1 && lot.rightStreet ? 1 : 0;
    const paint = of(AWNINGS, own(5));
    if (side) {
      const c = chamfered([left, right, v0, v0 + d], 2.6, side, side > 0 ? partLeft : partRight);
      y.mass(c.points, { ...look, top, edges: c.edges, roofColour: 0x6a6660 });
      y.mass(boxOf(side > 0 ? right - 2 : left + 2, v0 + 2, 3.6, 3.6), {
        ...look,
        from: top,
        top: top + 3,
        roof: Shape.pyramidal,
        rise: 3,
        eaves: 0.3,
        roofColour,
      });
      awning(y, u - side * 1.3, v0, w - 3.4, paint);
    } else {
      y.mass(boxOf(u, v0 + d / 2, w, d), {
        ...look,
        top,
        edges: [CityWall.front | CityWall.shops, partLeft, 0, partRight],
        roof: mansard ? Shape.mansard : Shape.gabled,
        rise,
        slope: "v",
        eaves: [0.4, 0, 0.4, 0],
        roofColour,
      });
      awning(y, u, v0, w - 1.2, paint);
      if (lot.level >= 2)
        dormer(
          y,
          u,
          v0 + (mansard ? 0.2 : 1.2),
          top + (mansard ? 0.25 : rise * 0.18),
          of(WHITES, own(6)),
        );
    }
    // A sign that hangs out over the pavement.
    y.box(CityThing.sign, [left + 0.5, v0 - 0.6, 0.14, 0.9], 3, 3.7, of(SIGNS, own(7)));
    chimney(y, left + 0.35, v0 + d / 2, top + rise, of(BRICKS, own(8)));
    if (terrace) {
      cafe(y, u - w * 0.22, 1.7, paint);
      cafe(y, u + w * 0.22, 1.7, paint);
    }
  }
  back(y, v0 + d);
}

function single(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const w = wide - 1;
  const d = Math.min(9, deep - 6);
  const v0 = 2;
  y.area(Ground.paved, boxOf(0, deep / 2, wide, deep));
  y.mass(boxOf(0, v0 + d / 2, w, d), {
    kind: Kind.block,
    top: 4.7,
    colour: of(PLASTERS, roll()),
    edges: [CityWall.front | CityWall.shops, 0, 0, 0],
    roofColour: 0x55524e,
  });
  awning(y, 0, v0, w - 1.5, of(AWNINGS, chance(lot.seed, 85)));
  y.box(CityThing.sign, [0, v0 + 0.3, w * 0.55, 0.25], 4.7, 5.6, of(SIGNS, roll()));
  y.box(CityThing.unit, [w * 0.25, v0 + d * 0.6, 1.4, 1.2], 4.7, 5.5, 0x9a9a98);
  back(y, v0 + d);
}

function store(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const floors = Math.max(2, Math.min(4, lot.floors));
  const top = 5 + (floors - 1) * 4.6 + 1.2;
  const w = wide - 1;
  const v0 = 1.4;
  const d = Math.min(26, deep - v0 - 7);
  const stone = of([0xe6dcc4, 0xd8ccb0, 0xc8b49a, 0xece8de], chance(lot.street, 86));
  const look = { kind: Kind.store, colour: stone, stuff: Stuff.ashlar };
  const face = CityWall.front | CityWall.shops;
  y.area(Ground.paved, boxOf(0, deep / 2, wide, deep));
  y.mass(boxOf(0, v0 + d / 2, w, d), {
    ...look,
    top,
    edges: [face, lot.leftStreet ? CityWall.shops : 0, 0, lot.rightStreet ? CityWall.shops : 0],
    roofColour: 0x6a6862,
  });
  const side = lot.leftStreet ? -1 : lot.rightStreet ? 1 : 0;
  if (side || roll() < 0.4) {
    const s = side || 1;
    y.mass(boxOf(s * (w / 2 - 3.5), v0 + 3.5, 7, 7), {
      ...look,
      from: top,
      top: top + 5.8,
      roof: Shape.pyramidal,
      rise: 4.5,
      eaves: 0.4,
      roofColour: chance(lot.street, 87) < 0.5 ? 0x4f8a78 : of(SLATES, 0.3),
    });
  }
  // A canopy of glass over the pavement.
  y.box(CityThing.glass, [0, v0 - 0.7, w * 0.8, 1.4], 4.1, 4.35, 0xb8ccd0);
  // Letters on the roof, on two posts.
  const at = side > 0 ? -w * 0.18 : w * 0.18;
  const lw = w * 0.4;
  for (const s of [-1, 1])
    y.box(CityThing.plain, [at + s * lw * 0.4, v0 + 0.8, 0.15, 0.15], top, top + 1, 0x33363a);
  y.box(CityThing.sign, [at, v0 + 0.8, lw, 0.25], top + 0.9, top + 2.5, of(SIGNS, roll()));
  for (let i = 0; i < 3; i++)
    y.box(
      CityThing.skylight,
      [(i - 1) * w * 0.26, v0 + d * 0.6, 3, d * 0.34],
      top,
      top + 0.7,
      0x9ab0b8,
      {
        shape: Shape.gabled,
        rise: 0.6,
      },
    );
  y.box(CityThing.unit, [-w * 0.3, v0 + d - 2, 2.4, 1.8], top, top + 1.3, 0x9a9a98);
  y.box(CityThing.bulkhead, [w * 0.3, v0 + d - 2.5, 3, 3], top, top + 2.6, 0xb8b4ac);
  // Goods come in at the back.
  const behind = v0 + d;
  y.box(CityThing.plain, [-w * 0.2, behind + 0.9, w * 0.35, 1.8], 3.2, 3.5, 0x55585c);
  y.box(CityThing.container, [w * 0.25, deep - 2, 6, 2.4], -0.2, 2.5, of(AWNINGS, roll()));
  for (let i = 0; i < 3; i++) if (roll() < 0.7) y.car(-w * 0.32 + i * 2.8, deep - 3.2);
  bounds(y, behind, 0x9a7a66);
}

/** A hall with its gable to the street, stalls before it. */
function market(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const w = Math.min(wide - 5, 26);
  const v0 = 5;
  const d = Math.min(28, deep - v0 - 4);
  const brick = of(BRICKS, chance(lot.street, 88));
  y.area(Ground.setts, boxOf(0, deep / 2, wide, deep));
  y.mass(boxOf(0, v0 + d / 2, w, d), {
    kind: Kind.store,
    top: 6.2,
    colour: brick,
    stuff: Stuff.brick,
    edges: [CityWall.front | CityWall.shops, 0, 0, 0],
    roof: Shape.gabled,
    rise: 4.5,
    slope: "u",
    eaves: 0.5,
    roofColour: of(SLATES, chance(lot.street, 89)),
  });
  // The lantern along the ridge.
  y.box(CityThing.glass, [0, v0 + d / 2, 3, d * 0.7], 9.8, 11.6, 0xb8ccd0, {
    shape: Shape.gabled,
    rise: 0.9,
  });
  y.box(CityThing.sign, [0, v0 - 0.2, w * 0.4, 0.25], 5, 6, of(SIGNS, roll()));
  const stalls = Math.floor(wide / 5);
  for (let i = 0; i < stalls; i++) {
    const u = -wide / 2 + (i + 0.5) * (wide / stalls);
    y.box(CityThing.wood, [u, 2.2, 2.6, 1.2], -0.1, 0.9, of(WOODS, roll()));
    y.box(CityThing.awning, [u, 2.2, 3, 2], 2.2, 2.8, AWNINGS[i % AWNINGS.length]!, {
      shape: Shape.skillion,
      rise: 0.5,
    });
  }
  for (const s of [-1, 1]) y.tree(Tree.court, s * (wide / 2 - 1.5), v0 + 3, 6 + 3 * roll());
  back(y, v0 + d);
}

export function shops(y: Yard): void {
  const style = styleOf(y.lot);
  if (style === "row") row(y);
  else if (style === "single") single(y);
  else if (style === "store") store(y);
  else market(y);
}
