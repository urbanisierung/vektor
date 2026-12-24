/** Works: saw-tooth shops, mills with stacks, sheds, silos, depots and clean halls, each with its yard. */
import { Tree } from "../order";
import {
  BRICKS,
  boxOf,
  CityThing,
  CityWall,
  Ground,
  Kind,
  of,
  type Point,
  roundOf,
  Shape,
  Stuff,
  tone,
  type Yard,
} from "./kit";

const SHEETS = [0x8f9aa0, 0xb9bcb8, 0x5d7486, 0x7d8a6e, 0xa89878, 0x9a5a44] as const;
const RUSTY = [0x8a6a54, 0x7d7a70, 0x94603e, 0x6e7470] as const;
const CLEAN = [0xeceeee, 0xd4d9dc, 0x8c98a2, 0xc8d0c4, 0x3f4e5c] as const;
const BOXES = [0xa8382c, 0x2a5a8c, 0x2f6a46, 0xd07a24, 0xc8c4b8, 0x6a3a6a, 0x1f7a7a] as const;

/** A fence around the lot with a way in at `gate`, and what stands beside it. */
function fence(y: Yard, gate: number): void {
  const { wide, deep, lot } = y;
  const [h, b] = [wide / 2 - 0.3, deep - 0.3];
  const hex = lot.level >= 4 ? 0x3a4248 : 0x6e6a60;
  const post = (a: Point, c: Point) => y.line(CityThing.fence, a, c, 0.08, 1.8, hex);
  post([h, 0.3], [gate + 3.5, 0.3]);
  post([gate - 3.5, 0.3], [-h, 0.3]);
  post([-h, 0.3], [-h, b]);
  post([-h, b], [h, b]);
  post([h, b], [h, 0.3]);
  // Gate house and barrier, and a weighbridge.
  const s = gate > 0 ? -1 : 1;
  y.box(
    CityThing.plain,
    [gate + s * 4.6, 2.2, 2.2, 2.2],
    -0.2,
    2.7,
    lot.level >= 3 ? 0xe4e2dc : 0x9a8a74,
  );
  y.box(CityThing.plain, [gate + s * 4.6, 2.2, 2.6, 2.6], 2.7, 2.9, 0x50565c);
  y.box(CityThing.plain, [gate + s * 0.4, 1.2, 5.6, 0.14], 0.9, 1.05, 0xc0392b);
  y.box(CityThing.plain, [gate, 5.2, 3.4, 6], -0.2, 0.12, 0x77787a);
}

/** Pallets with goods on them. */
function pallets(y: Yard, u: number, v: number, count = 5): void {
  const { roll } = y;
  for (let i = 0; i < count; i++) {
    const [a, b] = [u + (i % 3) * 1.5, v + Math.floor(i / 3) * 1.4];
    y.box(
      CityThing.wood,
      [a, b, 1.2, 1],
      0,
      0.3 + 1.2 * roll(),
      of([0x9a8a74, 0x8c7458, 0xb0a890], roll()),
    );
  }
}

/** Containers in stacks, long side along u. */
function containers(y: Yard, u: number, v: number, rows: number): void {
  const { roll } = y;
  for (let i = 0; i < rows; i++)
    for (let k = 0, n = 1 + Math.floor(roll() * 2.6); k < n; k++)
      y.box(
        CityThing.container,
        [u, v + i * 2.7, 6, 2.44],
        k * 2.6,
        (k + 1) * 2.6,
        of(BOXES, roll()),
      );
}

/** A tractor and its trailer, backed up with the cab towards the street. */
function lorry(y: Yard, u: number, v: number): void {
  const hex = of(BOXES, y.roll());
  y.box(CityThing.container, [u, v + 2.2, 2.5, 7.4], 1.1, 3.9, hex);
  y.box(
    CityThing.plain,
    [u, v - 2.8, 2.45, 2.1],
    0.6,
    3.1,
    of([0xe8e6e0, 0xa8382c, 0x2a5a8c], y.roll()),
  );
  y.box(CityThing.iron, [u, v + 0.6, 2.1, 8.6], 0, 0.95, 0x1c1c1e);
}

/** A round brick stack with a ring at its head. */
function stack(y: Yard, u: number, v: number, tall: number): void {
  y.box(CityThing.wall, [u, v, 3, 3], -0.3, 3, 0x8a3f30);
  y.thing(CityThing.stack, roundOf(u, v, 1.15, 10), 3, tall, of(BRICKS, y.roll()), { far: true });
  y.thing(CityThing.stack, roundOf(u, v, 1.32, 10), tall - 1.2, tall - 0.4, 0x5a3a30, {
    far: true,
  });
}

/** Silos on legs in a row, a walk over them. */
function silos(y: Yard, u: number, v: number, n: number): void {
  const { roll } = y;
  const tall = 11 + 5 * roll();
  const hex = of([0xc8ccca, 0xa8b0b4, 0xd8d4c4, 0x8a7a66], roll());
  const legs: Point[][] = [];
  for (let i = 0; i < n; i++) {
    const a = u + i * 4.2;
    for (const s of [-1, 1])
      for (const t of [-1, 1]) legs.push(boxOf(a + s * 1.3, v + t * 1.3, 0.24, 0.24));
    y.thing(CityThing.silo, roundOf(a, v, 1.95, 10), 3, tall, hex, { far: true });
    y.thing(CityThing.silo, roundOf(a, v, 1.95, 10), tall, tall + 1.2, tone(hex, 0.85), {
      shape: Shape.pyramidal,
      rise: 1.2,
      far: true,
    });
  }
  y.thing(CityThing.iron, legs, -0.2, 3, 0x50565c);
  y.box(
    CityThing.steel,
    [u + (n - 1) * 2.1, v, (n - 1) * 4.2 + 2, 0.9],
    tall + 1.2,
    tall + 2.2,
    0xc8a030,
    {
      open: true,
      far: true,
    },
  );
}

/** An office in front of the hall for works that do well. */
function office(y: Yard, u: number, v: number, w: number): void {
  const { lot, roll } = y;
  const top = 4.2 + 3.6 + 0.9;
  y.mass(boxOf(u, v, w, 7), {
    kind: Kind.office,
    top,
    colour: of(CLEAN, roll()),
    stuff: lot.level >= 4 ? Stuff.cladding : Stuff.brick,
    edges: [CityWall.front, 0, 0, 0],
    roofColour: lot.level >= 4 ? 0x5a7038 : 0x6a6863,
  });
  y.box(
    CityThing.sign,
    [u, v - 3.35, w * 0.5, 0.25],
    top,
    top + 1.1,
    of([0x1e2a44, 0x7a2a24, 0x1f4a38], roll()),
  );
  for (let i = 0; i < 3; i++)
    y.box(CityThing.unit, [u - 2 + i * 2, v + 1, 1.3, 1.1], top, top + 0.9, 0xb6b8b8);
}

/** Asphalt before the hall with parked cars at the street, away from the gate. */
function forecourt(y: Yard, gate: number, to: number): void {
  const { wide, roll } = y;
  y.area(Ground.parking, boxOf(0, to / 2, wide, to));
  for (let u = -wide / 2 + 2; u < wide / 2 - 2; u += 2.7)
    if (Math.abs(u - gate) > 7.5 && roll() < 0.55) y.car(u, 3.2);
}

function sawtooth(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const hex = of(BRICKS, roll());
  const side = roll() < 0.5 ? -1 : 1;
  const w = wide - 9;
  const u = (-side * 7) / 2;
  const f = 9;
  const d = deep - f - 3;
  const teeth = Math.min(8, Math.max(3, Math.round(w / 5.5)));
  const tw = w / teeth;
  const top = lot.floors > 1 ? 4.6 + 4.4 + 0.9 : 5.5;
  const rise = 2.4;
  y.area(lot.level <= 2 ? Ground.earth : Ground.paved, boxOf(0, deep / 2, wide, deep));
  const roof = of([0x6a6863, 0x7a3a2c, 0x4a4e55], roll());
  for (let i = 0; i < teeth; i++) {
    const at = u - w / 2 + (i + 0.5) * tw;
    y.mass(boxOf(at, f + d / 2, tw, d), {
      kind: Kind.works,
      top,
      colour: hex,
      stuff: Stuff.brick,
      edges: [CityWall.front, 0, 0, 0],
      roof: Shape.skillion,
      rise,
      slope: "u",
      roofColour: roof,
    });
    y.box(
      CityThing.glass,
      [at - tw / 2 + 0.07, f + d / 2, 0.12, d - 1],
      top + 0.3,
      top + rise - 0.2,
      0x9ab0c0,
    );
  }
  const lane = side * (wide / 2 - 4);
  fence(y, lane);
  stack(y, lane, deep - 4, 20 + 8 * roll());
  y.box(CityThing.duct, [lane - side * 2.6, deep - 4, 3.6, 0.8], 3.4, 4.2, 0x8a6a54);
  pallets(y, lane - 1.5, deep - 11);
  y.thing(
    CityThing.heap,
    roundOf(lane, deep - 15, 2.6, 8),
    -0.2,
    1.8,
    of([0x2a2826, 0xb09a68], roll()),
    {
      shape: Shape.pyramidal,
      rise: 2,
    },
  );
  for (let i = 0; i < 3; i++)
    y.thing(
      CityThing.tank,
      roundOf(u - w / 2 + 2 + i * 2.4, deep - 1.6, 0.9, 8),
      0,
      2.2,
      of(RUSTY, roll()),
    );
  y.car(u, 4.5, true);
  y.car(u - 6, 4.5, true);
}

function mill(y: Yard): void {
  const { lot, wide, deep, roll } = y;
  const hex = of(BRICKS, roll());
  const side = roll() < 0.5 ? -1 : 1;
  const w = wide - 10;
  const u = (-side * 8) / 2;
  const f = 8;
  const d = Math.min(deep - f - 6, 16);
  const top = 4.6 + 4.4 + 0.9;
  y.area(Ground.setts, boxOf(0, deep / 2, wide, deep));
  y.mass(boxOf(u, f + d / 2, w, d), {
    kind: Kind.works,
    top,
    colour: hex,
    stuff: Stuff.brick,
    edges: [CityWall.front, 0, 0, 0],
    roof: Shape.gabled,
    rise: 3,
    slope: "v",
    eaves: 0.3,
    roofColour: of([0x4a4e55, 0x7a3a2c], roll()),
  });
  // A stair tower over the eaves.
  const at = u - side * (w / 2 - 2.4);
  y.mass(boxOf(at, f + 2.4, 4.4, 4.4), {
    kind: Kind.works,
    top: top + 4.4,
    colour: tone(hex, 0.92),
    stuff: Stuff.brick,
    roof: Shape.hipped,
    rise: 2,
    roofColour: 0x4a4e55,
  });
  // Low boiler house behind.
  y.mass(boxOf(u + side * 3, f + d + 2.6, w * 0.5, 5.2), {
    kind: Kind.works,
    top: 5.5,
    colour: hex,
    stuff: Stuff.brick,
    roofColour: 0x4a4744,
  });
  const lane = side * (wide / 2 - 4);
  fence(y, lane);
  stack(y, lane, deep - 4.5, 24 + 8 * roll());
  for (let i = 0; i < 2; i++)
    y.box(
      CityThing.skylight,
      [u - w * 0.2 + i * w * 0.4, f + d * 0.28, 3, 1.4],
      top + 0.9,
      top + 2,
      0x9ab0c0,
    );
  // The loading bank under its canopy.
  y.box(CityThing.plain, [u, f - 0.8, w * 0.5, 1.6], -0.2, 1.1, 0x8c8880);
  y.box(CityThing.wood, [u, f - 1, w * 0.55, 2], 3.8, 4.4, 0x5e4a38, {
    shape: Shape.skillion,
    rise: 0.4,
  });
  pallets(y, u - w * 0.45, f - 3);
  pallets(y, lane - 1.5, f + 4);
  y.thing(CityThing.heap, roundOf(lane, f + 11, 3, 8), -0.2, 1.8, 0x2a2826, {
    shape: Shape.pyramidal,
    rise: 2,
  });
  if (lot.level >= 3) y.tree(Tree.garden, -wide / 2 + 2, 3, 6 + 2 * roll());
  y.car(u + 4, 3.4, true);
}

/** One or two gabled sheds of sheet metal, gates to the yard; silos, tanks or containers beside. */
function sheds(y: Yard, kit: "silos" | "tanks" | "boxes" | "scrap"): void {
  const { lot, wide, deep, roll } = y;
  const rough = lot.level <= 2;
  const side = roll() < 0.5 ? -1 : 1;
  const yard = Math.max(10, wide * 0.36);
  const w = wide - yard - 2;
  const u = -side * (wide / 2 - w / 2 - 1);
  const f = lot.level >= 3 ? 12 : 7;
  const d = deep - f - 2;
  const top = lot.floors > 1 ? 9.5 : 6.8;
  const lane = side * (wide / 2 - yard / 2);
  y.area(rough ? Ground.earth : Ground.paved, boxOf(0, deep / 2, wide, deep));
  const two = w > 18 && roll() < 0.6;
  const pw = two ? w / 2 : w;
  const hex = of(rough ? RUSTY : SHEETS, roll());
  for (let i = 0; i < (two ? 2 : 1); i++) {
    const at = u - w / 2 + (i + 0.5) * pw;
    const h = top - i * 1.2;
    y.mass(boxOf(at, f + d / 2, pw, d), {
      kind: Kind.hall,
      top: h,
      colour: i ? tone(hex, 0.9) : hex,
      stuff: Stuff.metal,
      edges: [CityWall.front, CityWall.front, 0, CityWall.front],
      roof: Shape.gabled,
      rise: 1.7,
      slope: "u",
      eaves: 0.2,
      roofColour: of(rough ? [0x8a5a40, 0x6e6a60] : [0x9aa0a4, 0x55606a, 0x7a3a2c], roll()),
    });
    for (let k = 0; k < 3; k++)
      y.box(CityThing.unit, [at, f + d * (0.25 + 0.25 * k), 1.2, 1.2], h + 1.2, h + 2.3, 0xa8aaac);
  }
  // Canopy over the gates.
  y.box(CityThing.plain, [u, f - 1.1, w * 0.8, 2.2], 4.6, 4.8, 0x50565c);
  pallets(y, u - w * 0.4, f - 2);
  fence(y, lane);
  if (lot.level >= 3) office(y, u, 7.5, Math.min(w - 2, 14));
  forecourt(y, lane, 3.8 + (lot.level >= 3 ? 0 : 2));
  if (kit === "silos") {
    silos(y, lane - 2.1, deep - 5, 2);
    silos(y, lane - 2.1, deep - 10, 2);
    // The belt from the silos into the hall.
    const edge = u + side * (w / 2);
    y.box(
      CityThing.duct,
      [(edge + lane) / 2, deep - 7.5, Math.abs(lane - edge) - 1.6, 1.1],
      top - 1.5,
      top - 0.3,
      0xc8a030,
    );
    y.box(CityThing.iron, [(edge + lane) / 2, deep - 7.5, 0.3, 0.8], 0, top - 1.5, 0x50565c);
  } else if (kit === "tanks") {
    for (let i = 0; i < 2; i++) {
      const [v, r] = [deep - 5 - i * 7.5, 2.8 + 0.6 * roll()];
      y.thing(
        CityThing.silo,
        roundOf(lane, v, r, 12),
        -0.2,
        5 + 3 * roll(),
        of([0xd8dcda, 0x8a9a8c, 0xa0502c], roll()),
        {
          far: true,
        },
      );
    }
    y.box(CityThing.duct, [lane - side * 2, deep - 14.5, 0.5, 15], 3.6, 4.1, 0x3a7a4a);
    y.box(CityThing.duct, [lane - side * 3.6, deep - 8, 6, 0.5], 4.1, 4.6, 0xc8a030);
    stack(y, u + side * (w / 2 + 1.8), deep - 2.6, 18 + 6 * roll());
  } else if (kit === "boxes") {
    containers(y, lane, deep - 9, 3);
    lorry(y, lane - 2, deep - 17);
  } else {
    for (let i = 0; i < 3; i++)
      y.thing(
        CityThing.heap,
        roundOf(lane + (roll() - 0.5) * 3, deep - 4 - i * 5.5, 2.4 + roll(), 9),
        -0.2,
        1.5 + roll(),
        of([0x2a2826, 0xb09a68, 0x6a5038, 0x8a5a3c], roll()),
        { shape: Shape.pyramidal, rise: 1.6 + roll() },
      );
    containers(y, lane, deep - 21, 1);
    for (let i = 0; i < 6; i++)
      y.thing(
        CityThing.tank,
        roundOf(u - w / 2 + 3 + i * 0.9, f - 3.6, 0.4, 7),
        0,
        1,
        of(BOXES, roll()),
      );
  }
}

/** A long clean hall with docks towards a lorry yard. */
function depot(y: Yard): void {
  const { wide, deep, roll } = y;
  const f = 17;
  const d = deep - f - 1.5;
  const w = wide - 3;
  const top = 9.5 + 1.5 * roll();
  const hex = of(CLEAN, roll());
  y.area(Ground.paved, boxOf(0, deep / 2, wide, deep));
  y.mass(boxOf(0, f + d / 2, w, d), {
    kind: Kind.hall,
    top,
    colour: hex,
    stuff: Stuff.cladding,
    edges: [CityWall.front, 0, 0, 0],
    roofColour: 0x8a8a86,
  });
  const side = roll() < 0.5 ? -1 : 1;
  y.box(CityThing.plain, [0, f - 0.15, w, 0.3], top - 0.1, top + 0.6, of(BOXES, roll()));
  y.box(CityThing.plain, [0, f - 1, w, 2], 4.7, 4.95, 0x50565c);
  for (let i = 0; i < 4; i++) {
    const u = -side * (w / 2 - 3 - i * 3.6);
    if (roll() < 0.6) lorry(y, u, f - 6.4);
    else y.box(CityThing.plain, [u, f - 0.5, 2.8, 1], 0, 1.1, 0x50565c);
  }
  office(y, side * (wide / 2 - 7), 9, 11);
  for (let i = 0; i < 6; i++)
    y.box(
      CityThing.solar,
      [0, f + 2 + (i * (d - 4)) / 5, w - 3, 1.6],
      top + 0.1,
      top + 0.7,
      0x101828,
      {
        shape: Shape.skillion,
        rise: 0.5,
      },
    );
  fence(y, -side * 2);
  for (let i = 0; i < 6; i++)
    y.tree(Tree.garden, -side * (wide / 2 - 1.6), 3 + i * 3.4, 4 + 2 * roll());
  forecourt(y, -side * 2, 5.5);
}

/** White laboratories under green roofs, between lawns and trees. */
function labs(y: Yard): void {
  const { wide, deep, roll } = y;
  const f = 7;
  const d = deep - f - 4;
  const w = wide - 6;
  const hex = of(CLEAN, roll() * 0.8);
  const top = 4.2 + 3.6 + 0.9;
  y.area(Ground.lawn, boxOf(0, deep / 2, wide, deep));
  y.area(Ground.setts, boxOf(0, f / 2, 5, f));
  const main = w * (0.52 + 0.12 * roll());
  const side = roll() < 0.5 ? -1 : 1;
  const u = -side * (w / 2 - main / 2);
  y.mass(boxOf(u, f + d / 2, main, d), {
    kind: Kind.office,
    top,
    colour: hex,
    stuff: Stuff.cladding,
    edges: [CityWall.front, 0, 0, 0],
    roofColour: 0x5a7038,
  });
  const rest = w - main - 2;
  const at = side * (w / 2 - rest / 2);
  y.mass(boxOf(at, f + d / 2 + 1, rest, d - 2), {
    kind: Kind.hall,
    top: 7,
    colour: tone(hex, 0.92),
    stuff: Stuff.cladding,
    roofColour: 0x5a7038,
  });
  y.box(
    CityThing.glass,
    [(u + side * (main / 2) + at - side * (rest / 2)) / 2, f + d / 2, 2, 3.5],
    0,
    3.6,
    0x9ab0c0,
  );
  for (let i = 0; i < 5; i++) {
    const v = f + 2 + (i * (d - 4)) / 4;
    y.box(CityThing.solar, [u, v, main - 2, 1.5], top + 0.1, top + 0.7, 0x101828, {
      shape: Shape.skillion,
      rise: 0.5,
    });
    y.box(CityThing.solar, [at, v, rest - 1.5, 1.5], 7.1, 7.7, 0x101828, {
      shape: Shape.skillion,
      rise: 0.5,
    });
  }
  for (let i = 0; i < 3; i++)
    y.thing(CityThing.silo, roundOf(at - 2.4 + i * 2.4, deep - 2, 0.9, 10), 0, 4.5, 0xe4e6e6);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      y.tree(Tree.garden, s * (wide / 2 - 1.4), 2.5 + (i * (deep - 5)) / 3, 5 + 3 * roll());
    y.line(CityThing.hedge, [s * (wide / 2 - 0.4), 0.5], [s * 3.5, 0.5], 0.7, 1, 0x3b5a26);
    y.car(s * (wide / 2 - 5), 3.4, true);
  }
}

export function industry(y: Yard): void {
  const { level } = y.lot;
  const roll = y.roll();
  if (level >= 4) {
    if (roll < 0.35) depot(y);
    else if (roll < 0.7) labs(y);
    else sheds(y, roll < 0.85 ? "silos" : "boxes");
  } else if (roll < 0.22) sawtooth(y);
  else if (roll < 0.4) mill(y);
  else if (roll < 0.56) sheds(y, "silos");
  else if (roll < 0.72) sheds(y, "tanks");
  else if (roll < 0.86 && level >= 2) sheds(y, "boxes");
  else sheds(y, "scrap");
}
