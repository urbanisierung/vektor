/** Office blocks: old stone with a set back top, a slab of the sixties, grid fronts around courts, and towers. */
import { Tree } from "../order";
import {
  boxOf,
  chance,
  CityThing,
  CityWall,
  doorAt,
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

const STONES = [0xd8cfbb, 0xcbbfa6, 0xe4dfd0, 0xbfae94, 0xc4b59c, 0xa0563f] as const;
const PALE = [0xe4e2dc, 0xcfd2d4, 0xb8bcc0, 0xd9d0bf, 0x9aa3a8, 0xc79a78, 0x6d747c] as const;
const GLASSES = [0x3f6a86, 0x5d8a8c, 0x2f4358, 0x7a8f9c, 0x8a7a5c, 0x46705a, 0x9fb4c4] as const;
const FLAGS = [0xb83a32, 0x2a4f8c, 0xe8e4da, 0xd8a420, 0x2f6a46] as const;
const CARS_PITCH = 2.7;

const officeTop = (floors: number): number => 4.2 + (floors - 1) * 3.6 + 0.9;
const blockTop = (floors: number): number => 3.9 + (floors - 1) * 3.4 + 0.8;
/** Of a spire's floors counted from the ground. */
const spireTop = (floors: number): number => 6 + (floors - 1) * 3.8 + 1.6;

/** A thin thing along every edge of an outline, just inside it. */
function rim(
  y: Yard,
  ring: readonly Point[],
  kind: number,
  from: number,
  to: number,
  hex: number,
  open = false,
): void {
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const [du, dv] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(du, dv);
    const [nu, nv] = [(dv / length) * 0.14, (-du / length) * 0.14];
    y.thing(kind, [a, b, [b[0] + nu, b[1] + nv], [a[0] + nu, a[1] + nv]], from, to, hex, { open });
  });
}

/** Machines, panels, beds and a rail on a flat roof. */
function roofGear(y: Yard, u: number, v: number, w: number, d: number, top: number): void {
  const { roll } = y;
  y.box(
    CityThing.bulkhead,
    [u + (roll() - 0.5) * w * 0.3, v + d * 0.18, Math.min(5, w * 0.3), Math.min(4, d * 0.35)],
    top,
    top + 2.4 + roll(),
    0x9a978f,
    { far: true },
  );
  for (let i = 0; i < 3; i++)
    y.box(
      CityThing.unit,
      [u - w * 0.32 + i * 2.4, v - d * 0.22, 1.7, 1.3],
      top,
      top + 1 + 0.5 * roll(),
      0xb6b8b8,
    );
  y.box(CityThing.duct, [u + w * 0.25, v - d * 0.1, 0.7, d * 0.45], top + 0.3, top + 0.9, 0xa8aaac);
  const choice = roll();
  if (choice < 0.35)
    for (let i = 0; i < 4; i++)
      y.box(
        CityThing.solar,
        [u, v - d * 0.38 + i * 1.5, w * 0.7, 1.1],
        top + 0.1,
        top + 0.6,
        0x101828,
        { shape: Shape.skillion, rise: 0.4 },
      );
  else {
    // A terrace with beds behind glass rails.
    for (const s of [-1, 1])
      y.box(
        CityThing.bed,
        [u + s * (w / 2 - 1.1), v, 1, d * 0.6],
        top,
        top + 0.55,
        of([0x4a6a2e, 0x6a7a38, 0x3b5a26], roll()),
      );
    y.box(CityThing.wood, [u, v - d * 0.3, w * 0.4, d * 0.18], top, top + 0.12, 0x8c7458);
  }
  rim(y, boxOf(u, v, w - 0.3, d - 0.3), CityThing.railing, top, top + 1.1, 0x50565c, true);
}

/** Forecourt with trees in tubs, benches and flags, a canopy over the door, and the yard behind. */
function grounds(y: Yard, door: number, front: number, back: number): void {
  const { wide, deep, lot, roll } = y;
  y.area(Ground.paved, boxOf(0, deep / 2, wide, deep));
  if (front > 2.5) {
    // The canopy stays on the plot, however near the corner the door is.
    door = Math.max(4 - wide / 2, Math.min(door, wide / 2 - 4));
    y.area(Ground.setts, boxOf(door, front / 2, 4.6, front));
    const cw = 4.6 + 2 * roll();
    y.box(CityThing.plain, [door, front - 1.3, cw, 2.6], 3.5, 3.75, of(PALE, roll()));
    for (const s of [-1, 1])
      y.box(
        CityThing.plain,
        [door + s * (cw / 2 - 0.3), front - 2.4, 0.14, 0.14],
        0,
        3.5,
        0x50565c,
      );
    for (let i = 0; i < 6; i++) {
      const u = -wide / 2 + 2 + (i * (wide - 4)) / 5;
      if (Math.abs(u - door) < cw / 2 + 0.8) continue;
      y.box(CityThing.planter, [u, 1.7, 1.5, 1.5], -0.2, 0.6, 0x8a8478);
      y.tree(Tree.court, u, 1.7, 3.5 + 1.5 * roll());
      if (i % 2) y.box(CityThing.wood, [u, 3.1, 1.8, 0.5], 0, 0.48, 0x7a5a3c);
    }
    const side = door > 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) {
      const u = side * (wide / 2 - 1.2 - i * 1.4);
      y.box(CityThing.plain, [u, front - 0.8, 0.12, 0.12], 0, 8, 0xd8dadc);
      y.box(CityThing.awning, [u - 0.55, front - 0.8, 1, 0.05], 6.6, 7.9, of(FLAGS, roll()));
    }
    for (let i = 0; i < 4; i++)
      y.box(
        CityThing.iron,
        [-side * (wide / 2 - 1.2 - i * 0.7), front - 0.9, 0.08, 1.4],
        0,
        0.9,
        0x3a3e42,
      );
  }
  if (deep - back >= 5.5) {
    y.area(Ground.parking, boxOf(0, (back + deep) / 2, wide - 1, deep - back));
    for (let i = 0; i * CARS_PITCH < wide - 6; i++)
      if (chance(lot.seed, i + 300) < 0.65) y.car(-wide / 2 + 3 + i * CARS_PITCH, deep - 2.9);
  } else
    for (let i = 0; i < 4; i++)
      y.tree(Tree.garden, -wide / 2 + 3 + (i * (wide - 6)) / 3, deep - 1.4, 4 + 3 * roll());
}

function stone(y: Yard, floors: number): void {
  const { lot, wide, deep, roll } = y;
  const hex = of(STONES, chance(lot.street, 41) * 0.5 + roll() * 0.5);
  const stuff = hex === STONES[5] ? Stuff.brick : Stuff.ashlar;
  const [w, set] = [wide - 2.4, 3.5 + 2 * roll()];
  const d = Math.min(deep - set - 5, 22);
  const v = set + d / 2;
  const low = floors > 3 ? floors - 1 : floors;
  const top = blockTop(low);
  grounds(y, doorAt(Kind.block, w / 2, w, lot.seed), set, set + d);
  y.mass(boxOf(0, v, w, d), {
    kind: Kind.block,
    top,
    colour: hex,
    stuff,
    edges: [CityWall.front, 0, 0, 0],
    roofColour: 0x6a6863,
  });
  y.box(CityThing.plain, [0, set - 0.05, w, 0.4], top - 0.25, top + 0.15, tone(hex, 1.1));
  let roof = top;
  if (low < floors) {
    roof = top + 3.4 + 0.8;
    const slope = roll() < 0.5;
    y.mass(boxOf(0, v, w - 4, d - 4), {
      kind: Kind.block,
      from: top,
      top: slope ? roof - 1.6 : roof,
      colour: tone(hex, 1.05),
      stuff,
      roofColour: slope ? 0x46505a : 0x6a6863,
      ...(slope && { roof: Shape.mansard, rise: 1.6 }),
    });
    rim(y, boxOf(0, v, w - 0.3, d - 0.3), CityThing.railing, top, top + 1.1, 0x30343a, true);
  }
  // A corner turret or a middle pediment gives each its own top.
  if (roll() < 0.5) {
    const at = (roll() < 0.5 ? -1 : 1) * (w / 2 - 5);
    y.mass(roundOf(at, set + 4.5, 2.6, 8), {
      kind: Kind.block,
      from: roof,
      top: roof + 3.4 + 0.8,
      colour: hex,
      stuff,
    });
    y.thing(CityThing.plain, roundOf(at, set + 4.5, 2.8, 8), roof + 4.2, roof + 7.2, 0x5a7a70, {
      shape: Shape.pyramidal,
      rise: 3,
    });
    y.box(CityThing.steel, [at, set + 4.5, 0.16, 0.16], roof + 7, roof + 11, 0xc8a850, {
      open: true,
    });
    y.box(CityThing.bulkhead, [-at * 0.6, v + 2, 4, 3.5], roof, roof + 2.4, 0x9a978f);
    for (let i = 0; i < 4; i++)
      y.box(CityThing.unit, [-at * 0.6 - 3 + i * 2, v - 2, 1.4, 1.2], roof, roof + 1, 0xb6b8b8);
  } else roofGear(y, 0, v, low < floors ? w - 4 : w, low < floors ? d - 4 : d, roof);
}

function slab(y: Yard, floors: number): void {
  const { lot, wide, deep, roll } = y;
  const [w, set] = [wide - 2, 4 + 2 * roll()];
  const d = Math.min(deep - set - 4, 24);
  const podium = officeTop(2);
  const hex = of(PALE, roll());
  grounds(y, doorAt(Kind.office, w / 2, w, lot.seed), set, set + d);
  y.mass(boxOf(0, set + d / 2, w, d), {
    kind: Kind.office,
    top: podium,
    colour: of(STONES, roll()),
    stuff: Stuff.ashlar,
    edges: [CityWall.front, 0, 0, 0],
    roofColour: roll() < 0.5 ? 0x5a7038 : 0x8a8780,
  });
  // Across the street's line or end on to it.
  const end = roll() < 0.4;
  const sw = end ? Math.min(14, w * 0.5) : w - 3;
  const sd = end ? d - 2 : Math.min(12.5, d * 0.65);
  const side = roll() < 0.5 ? -1 : 1;
  const u = end ? (side * (w - sw - 2)) / 2 : 0;
  const v = end ? set + d / 2 : set + d - sd / 2 - 1;
  const top = podium + Math.max(floors - 2, 2) * 3.6 + 0.9;
  y.mass(boxOf(u, v, sw, sd), {
    kind: Kind.office,
    from: podium,
    top,
    colour: hex,
    stuff: roll() < 0.6 ? Stuff.cladding : Stuff.concrete,
    seed: lot.seed ^ 0x51,
  });
  // Stair tower proud of the slab's narrow end.
  y.box(CityThing.plain, [u + side * (sw / 2 - 1.6), v, 2.8, 4], top, top + 4.2, tone(hex, 0.8), {
    far: true,
  });
  roofGear(y, u - side * 1.6, v, sw - 4, sd - 1, top);
  y.box(
    CityThing.sign,
    [u - side * 2, v - sd / 2 + 0.3, sw * 0.45, 0.25],
    top,
    top + 1.5,
    0x1e2a44,
  );
  // The podium's roof is a garden where the slab leaves it free.
  const free = end ? -side * (w / 2 - (w - sw) / 2) : 0;
  for (let i = 0; i < 4; i++)
    y.box(
      CityThing.bed,
      [free - 4.5 + i * 3, set + 2.2, 2.2, 1.4],
      podium,
      podium + 0.6,
      of([0x4a6a2e, 0x3b5a26, 0x6a7a38], roll()),
    );
  rim(
    y,
    boxOf(0, set + d / 2, w - 0.3, d - 0.3),
    CityThing.railing,
    podium,
    podium + 1.1,
    0x50565c,
    true,
  );
}

/** Grid fronts around a court: U open to the back or the street, L or H. */
function court(y: Yard, floors: number): void {
  const { lot, wide, deep, roll } = y;
  const hex = of(PALE, chance(lot.street, 42) * 0.4 + roll() * 0.6);
  const stuff = of([Stuff.cladding, Stuff.concrete, Stuff.cladding, Stuff.ashlar], roll());
  const set = 3 + 3 * roll();
  const d = Math.min(deep - set - 3, 28);
  const [f, b, r] = [set, set + d, (wide - 2.4) / 2];
  const l = -r;
  const a = Math.min(11, (r - l) * 0.32);
  const shape = Math.floor(roll() * 4);
  let ring: Point[];
  let front = 0;
  let yard: [number, number, number, number];
  if (shape === 0) {
    // Open to the back.
    ring = [
      [r, f],
      [l, f],
      [l, b],
      [l + a, b],
      [l + a, f + a],
      [r - a, f + a],
      [r - a, b],
      [r, b],
    ];
    yard = [0, (f + a + b) / 2, r - l - 2 * a, b - f - a];
  } else if (shape === 1) {
    // Open to the street.
    ring = [
      [l, b],
      [r, b],
      [r, f],
      [r - a, f],
      [r - a, b - a],
      [l + a, b - a],
      [l + a, f],
      [l, f],
    ];
    front = 4;
    yard = [0, (f + b - a) / 2, r - l - 2 * a, b - a - f];
  } else if (shape === 2) {
    ring = [
      [r, f],
      [l, f],
      [l, b],
      [l + a, b],
      [l + a, f + a],
      [r, f + a],
    ];
    yard = [a / 2, (f + a + b) / 2, r - l - a, b - f - a];
  } else {
    const [m, n] = [f + d / 2 - 4.5, f + d / 2 + 4.5];
    ring = [
      [r, f],
      [r - a, f],
      [r - a, m],
      [l + a, m],
      [l + a, f],
      [l, f],
      [l, b],
      [l + a, b],
      [l + a, n],
      [r - a, n],
      [r - a, b],
      [r, b],
    ];
    front = 2;
    yard = [0, (f + m) / 2, r - l - 2 * a, m - f];
  }
  const [p, q] = [ring[front]!, ring[front + 1]!];
  const door = doorAt(Kind.office, p[0], p[0] - q[0], lot.seed);
  grounds(y, door, set, b);
  const top = officeTop(floors);
  y.mass(ring, {
    kind: Kind.office,
    top,
    colour: hex,
    stuff,
    edges: ring.map((_, i) => (i === front ? CityWall.front : 0)),
    roofColour: roll() < 0.4 ? 0x5a7038 : 0x77746e,
  });
  const [cu, cv, cw, cd] = yard;
  y.area(Ground.setts, boxOf(cu, cv, cw, cd));
  y.area(Ground.lawn, boxOf(cu, cv, cw * 0.6, cd * 0.6));
  for (const s of [-1, 1]) {
    y.tree(Tree.court, cu + s * cw * 0.2, cv, 5 + 3 * roll());
    y.box(CityThing.wood, [cu + s * cw * 0.3, cv - cd * 0.36, 1.8, 0.5], 0, 0.48, 0x7a5a3c);
  }
  rim(y, ring, CityThing.plain, top, top + 0.5 + roll() * 0.5, tone(hex, 1.08));
  const wing = a - 2;
  const at = l + a / 2;
  y.box(CityThing.bulkhead, [at, b - 4, wing * 0.6, 4], top, top + 2.8, 0x9a978f, { far: true });
  for (let i = 0; i < 6 && f + a + 2 + i * 1.6 < b; i++)
    y.box(CityThing.solar, [at, f + a + 1 + i * 1.6, wing, 1.1], top + 0.1, top + 0.6, 0x101828, {
      shape: Shape.skillion,
      rise: 0.4,
    });
  const other = shape === 2 ? 0 : r - a / 2;
  for (let i = 0; i < 4; i++)
    y.box(
      CityThing.unit,
      [other - 3 + i * 2, shape === 1 ? b - a / 2 : f + a / 2, 1.5, 1.2],
      top,
      top + 1.1,
      0xb6b8b8,
    );
}

/** The outline of a tower's floor, `w` by `d` around u, v; its first edge looks at the street. */
function outline(shape: number, u: number, v: number, w: number, d: number): Point[] {
  const [l, r, f, b] = [u - w / 2, u + w / 2, v - d / 2, v + d / 2];
  const m = Math.min(w, d);
  if (shape === 0 || shape === 1) {
    // Chamfered, or cut so deep that it is an octagon.
    const c = m * (shape ? 0.29 : 0.14);
    return [
      [r - c, f],
      [l + c, f],
      [l, f + c],
      [l, b - c],
      [l + c, b],
      [r - c, b],
      [r, b - c],
      [r, f + c],
    ];
  }
  const c = m * 0.16;
  if (shape === 2)
    return [
      [r - c, f],
      [l + c, f],
      [l + c, f + c],
      [l, f + c],
      [l, b - c],
      [l + c, b - c],
      [l + c, b],
      [r - c, b],
      [r - c, b - c],
      [r, b - c],
      [r, f + c],
      [r - c, f + c],
    ];
  // Two bars that slid against each other.
  if (shape === 3)
    return [
      [r, f + c],
      [u, f + c],
      [u, f],
      [l, f],
      [l, b - c],
      [u, b - c],
      [u, b],
      [r, b],
    ];
  return boxOf(u, v, w, d);
}

function crown(
  y: Yard,
  ring: Point[],
  u: number,
  v: number,
  w: number,
  top: number,
  hex: number,
): void {
  const { roll, wide } = y;
  const kind = Math.floor(roll() * 5);
  const h = 3 + 4 * roll();
  let high = top + 3;
  if (kind === 0) {
    rim(y, ring, CityThing.glass, top, top + h, tone(hex, 1.2));
    high = top + h - 1;
  } else if (kind === 1) {
    // Fins that stand on the edge.
    for (let i = 0; i < 6; i++) {
      const at = u - w * 0.3 + i * w * 0.12;
      const tall = top + h * (0.55 + 0.09 * i);
      for (const s of [-1, 1])
        y.box(CityThing.plain, [at, v + s * w * 0.22, 0.28, 2.4], top, tall, of(PALE, 0.1), {
          far: true,
        });
    }
  } else if (kind === 2) {
    for (let i = 0; i < 2; i++)
      y.box(
        CityThing.plain,
        [u, v, w * (0.55 - i * 0.2), w * (0.55 - i * 0.2)],
        top + i * 2.4,
        top + (i + 1) * 2.4,
        of(PALE, roll()),
        { far: true },
      );
    y.box(CityThing.glass, [u, v, w * 0.3, w * 0.3], top + 4.8, top + 4.8 + h, hex, {
      shape: Shape.pyramidal,
      rise: h,
      far: true,
    });
    high = top + 4.8 + h;
  } else if (kind === 3) {
    const pad = Math.min(w * 0.55, 12, wide * 0.4);
    y.box(CityThing.bulkhead, [u, v, pad * 0.6, pad * 0.6], top, top + 2.6, 0x8a8780, {
      far: true,
    });
    y.box(CityThing.helipad, [u, v, pad, pad], top + 2.6, top + 3, 0x50565c, { far: true });
    rim(y, ring, CityThing.railing, top, top + 1.2, 0x50565c, true);
    return;
  } else {
    y.box(CityThing.glass, [u, v, w * 0.6, w * 0.5], top, top + h + 2, tone(hex, 1.1), {
      shape: Shape.skillion,
      rise: h,
      far: true,
    });
    high = top + h + 2;
  }
  y.box(CityThing.bulkhead, [u, v + w * 0.05, w * 0.3, w * 0.24], top, top + 2.8, 0x8a8780);
  if (roll() < 0.7) {
    const tall = 8 + 14 * roll();
    y.box(CityThing.steel, [u, v, 0.8, 0.8], high - 1, high + tall * 0.6, 0xb8bcc0, {
      open: true,
      far: true,
    });
    y.box(CityThing.steel, [u, v, 0.18, 0.18], high + tall * 0.6, high + tall, 0xc0392b, {
      open: true,
      far: true,
    });
  }
}

function tower(y: Yard, floors: number): void {
  const { lot, wide, deep, roll } = y;
  const set = 4 + 2 * roll();
  const pw = wide - 2;
  const pd = Math.min(deep - set - 2, 30);
  const low = roll() < 0.5 ? 2 : 3;
  const podium = spireTop(low);
  const stoneFoot = roll() < 0.4;
  grounds(y, doorAt(Kind.spire, pw / 2, pw, lot.seed), set, set + pd);
  y.mass(boxOf(0, set + pd / 2, pw, pd), {
    kind: Kind.spire,
    top: podium,
    colour: stoneFoot ? of(STONES, roll()) : of(GLASSES, roll()),
    stuff: stoneFoot ? Stuff.ashlar : Stuff.metal,
    edges: [CityWall.front, 0, 0, 0],
    roofColour: roll() < 0.5 ? 0x5a7038 : 0x8a8780,
  });
  const hex = of(GLASSES, roll());
  const shape = Math.floor(roll() * 5);
  let w = Math.min(pw - 4, pd - 3, 20 + 8 * roll());
  let d = Math.min(pd - 3, w * (0.75 + 0.35 * roll()));
  const u = (roll() - 0.5) * (pw - w - 2);
  const v = set + pd / 2 + 0.5;
  const upper = Math.max(floors - low, 3);
  const parts = upper > 14 ? 3 : upper > 6 ? 2 : 1;
  const first = 0.5 + 0.2 * roll();
  let from = podium;
  let done = 0;
  let ring: Point[] = [];
  for (let i = 0; i < parts; i++) {
    const n =
      i === parts - 1
        ? upper - done
        : Math.max(1, Math.round(upper * (i ? 0.25 : parts === 3 ? first - 0.05 : first + 0.1)));
    done += n;
    const top = from + n * 3.8 + 1.6;
    ring = outline(shape, u, v, w, d);
    y.mass(ring, {
      kind: Kind.spire,
      from,
      top,
      colour: hex,
      stuff: Stuff.metal,
      seed: lot.seed,
      roofColour: 0x77746e,
    });
    from = top;
    if (i < parts - 1) {
      rim(y, boxOf(u, v, w * 0.66, d * 0.66), CityThing.plain, top, top + 0.5, of(PALE, 0.3));
      [w, d] = [w - 2.6 - roll(), d - 2.2 - roll()];
    }
  }
  crown(y, ring, u, v, Math.min(w, d), from, hex);
  for (let i = 0; i < 4; i++)
    y.box(
      CityThing.unit,
      [-pw / 2 + 2 + i * 2.2, set + pd - 1.6, 1.5, 1.2],
      podium,
      podium + 1.1,
      0xb6b8b8,
    );
  for (const s of [-1, 1])
    y.box(
      CityThing.bed,
      [s * (pw / 2 - 1.2), set + pd / 2, 1.2, pd * 0.7],
      podium,
      podium + 0.6,
      0x4a6a2e,
    );
}

export function offices(y: Yard): void {
  const { lot } = y;
  const floors = Math.max(2, lot.floors);
  // A street keeps to a style, one house in three goes its own way.
  const own = chance(lot.seed, 43);
  const roll = own < 0.65 ? chance(lot.street, 40) : chance(lot.seed, 44);
  if (floors >= 12) tower(y, floors);
  else if (floors >= 9 && own > 0.7) tower(y, floors);
  else if (roll < 0.33 && floors <= 8) stone(y, floors);
  else if (roll < 0.52 && floors >= 5) slab(y, floors);
  else court(y, floors);
}
