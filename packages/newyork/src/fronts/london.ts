import { CityThing, CityWall } from "@vektor/engine";
import { Shape } from "../pitch";
import type { Thing } from "../things";
import { Building, cornerOf, type Tile, UNIT } from "../tile";
import type { Dress } from "./index";

/** Kinds of city_town.wgsl, and the two that apps/greenwave/src/cities/london/fronts.ts draws. */
const Kind = { flats: 70, office: 72, glass: 73, works: 74, terrace: 82, grand: 83 } as const;
/** What a wall is made of there. */
const Wall = { plaster: 0, brick: 1, concrete: 4, metal: 5, stone: 6, cladding: 7 } as const;
/** `Stuff` of the map as one of those. */
const TOLD = [
  -1,
  Wall.brick,
  Wall.stone,
  Wall.concrete,
  Wall.cladding,
  Wall.metal,
  -1,
  Wall.plaster,
  Wall.brick,
] as const;

const rgb = (hex: number): number =>
  ((hex >> 8) & 0xf800) | ((hex >> 5) & 0x07e0) | ((hex >> 3) & 0x001f);
/** Yellow stock bricks, blackened ones, and the red of the Victorians. */
const STOCK = [0xcbb896, 0xbda984, 0xb09c7e, 0x9d8b72, 0x877968].map(rgb);
const RED = [0xb0705a, 0xa1604e, 0xb87a62, 0x8f5a4c].map(rgb);
const STUCCO = [0xefe9da, 0xe6dec9, 0xf2eee4, 0xddd4bf].map(rgb);
const PORTLAND = [0xd9d3c4, 0xcdc6b5, 0xe0dacb, 0xbfb8a8].map(rgb);
const CLAD = [0x8a8f92, 0xb9b4a8, 0x5c5450, 0x9b8a72, 0x3f474c].map(rgb);
const PANES = [0x6f8894, 0x54707c, 0x7f9a9a, 0x4a5a68].map(rgb);
const SLATE = [0x4d545d, 0x5a5f68, 0x454b55].map(rgb);
const LEAD = [0x77756f, 0x66645f, 0x838078].map(rgb);
const POTS = [0xb06a42, 0xc08050].map(rgb);

/** 0 to 1, by a place in decimetres and a number of the question. */
function chance(x: number, z: number, n: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(n + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}
const pick = (list: readonly number[], at: number): number => list[Math.floor(at * list.length)]!;

/** Points: cells of 32 m, and how far a street may be from its houses. */
const CELL = 8;
const NEAR = 24 * UNIT;
/** How far a place is from the nearest street that has houses, in points squared; `Infinity` beyond `NEAR`. */
function streets({ sizes, points, kind, level }: Tile["roads"]): (x: number, z: number) => number {
  const cells = new Map<number, number[]>();
  for (let r = 0, at = 0; r < sizes.length; at += sizes[r++]!) {
    // Footways and yards have no doors.
    if (level[r] !== 0 || kind[r]! < 3) continue;
    for (let k = at; k < at + sizes[r]! - 1; k++) {
      const [ax, az, bx, bz] = [k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 3].map((i) => points[i]!) as [
        number,
        number,
        number,
        number,
      ];
      for (let j = (Math.min(az, bz) - NEAR) >> CELL; j <= (Math.max(az, bz) + NEAR) >> CELL; j++)
        for (
          let i = (Math.min(ax, bx) - NEAR) >> CELL;
          i <= (Math.max(ax, bx) + NEAR) >> CELL;
          i++
        ) {
          const key = (j + 512) * 1024 + i + 512;
          const list = cells.get(key);
          if (list) list.push(ax, az, bx, bz);
          else cells.set(key, [ax, az, bx, bz]);
        }
    }
  }
  return (x, z) => {
    let best = Infinity;
    const list = cells.get(((z >> CELL) + 512) * 1024 + (x >> CELL) + 512) ?? [];
    for (let s = 0; s < list.length; s += 4) {
      const [ax, az] = [list[s]!, list[s + 1]!];
      const [dx, dz] = [list[s + 2]! - ax, list[s + 3]! - az];
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)),
      );
      best = Math.min(best, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
    }
    return best <= NEAR * NEAR ? best : Infinity;
  };
}

/** Georgian terraces of stock brick and stucco, Portland stone and red brick along the great streets, mills in Southwark, glass in the City. */
export const dress: Dress = (tile, column, row) => {
  const b = tile.buildings;
  const { rings, sizes, points, top, base, ground, kind, roof, roofHeight, mark, colour } = b;
  const { roofColour, material } = b;
  const edges = new Uint8Array(points.length / 2);
  const things: Thing[] = [...(tile.things ?? [])];
  const street = streets(tile.roads);
  const [x0, z0] = cornerOf(column, row);

  for (let i = 0, ring = 0, at = 0; i < rings.length; i++) {
    const [first, size] = [at, sizes[ring]!];
    for (let r = rings[i]!; r > 0; r--) at += sizes[ring++]!;
    if (mark[i]) continue;
    const [px, pz] = [points[first * 2]!, points[first * 2 + 1]!];
    const [x, z] = [x0 + px / UNIT, z0 + pz / UNIT];
    const [cx, cz] = [Math.round(x * 10), Math.round(z * 10)];
    const roll = (n: number): number => chance(cx, cz, n);

    let twice = 0;
    for (let k = first, j = first + size - 1; k < first + size; j = k++)
      twice += points[j * 2]! * points[k * 2 + 1]! - points[k * 2]! * points[j * 2 + 1]!;
    const area = Math.abs(twice) / 2 / UNIT ** 2;
    const high = (top[i]! - base[i]!) / 10;
    const told = TOLD[material[i]!] ?? -1;
    const was = kind[i]!;

    // Churches, castles and whatever the map has in parts keep their shape; most are of stone.
    const west = x < -560 && z < 1100;
    const south = !west && z > -40 && x < 2700;
    // The ministries along Whitehall are houses like the others there.
    const office = west && was === Building.civic && !base[i] && !roof[i] && area > 900;
    const civic = (was === Building.civic && !office) || was === Building.stone;
    if (civic || base[i]! > 0) {
      if (!material[i] && civic) material[i] = 2;
      if (!colour[i] && was !== Building.glass) colour[i] = pick(PORTLAND, roll(1));
      continue;
    }
    if (was === Building.garage) continue;

    let look: number = Kind.terrace;
    let wall: number = Wall.brick;
    let paint: number;
    if (top[i]! > 450) {
      look =
        was === Building.glass || roll(2) < 0.55
          ? Kind.glass
          : roll(3) < 0.5
            ? Kind.office
            : Kind.flats;
      wall = look === Kind.flats ? Wall.concrete : Wall.cladding;
      paint = look === Kind.glass ? pick(PANES, roll(4)) : pick(CLAD, roll(4));
    } else if (was === Building.glass) {
      [look, wall, paint] = [Kind.glass, Wall.cladding, pick(PANES, roll(4))];
    } else if (south && (was === Building.shed || (area > 260 && high < 22 && roll(2) < 0.3))) {
      [look, paint] = [Kind.works, pick(roll(5) < 0.65 ? STOCK : RED, roll(4))];
    } else if (area < 330 && high < 24) {
      const white = roll(5) < (west ? 0.5 : south ? 0.06 : 0.16);
      const red = roll(6) < 0.24;
      wall = white ? Wall.plaster : Wall.brick;
      paint = pick(white ? STUCCO : red ? RED : STOCK, roll(4));
    } else if (roll(2) < (west ? (area > 1500 ? 0 : 0.1) : 0.36) && high > 11) {
      [look, wall, paint] = [Kind.office, Wall.cladding, pick(CLAD, roll(4))];
    } else {
      look = Kind.grand;
      const stone = (west && area > 1500) || roll(5) < (west ? 0.86 : south ? 0.3 : 0.7);
      wall = stone ? Wall.stone : Wall.brick;
      paint = pick(stone ? PORTLAND : roll(6) < 0.6 ? RED : STOCK, roll(4));
    }
    if (told >= 0 && colour[i]) [wall, paint] = [told, colour[i]!];
    kind[i] = look;
    material[i] = wall;
    colour[i] = paint;

    const old = look === Kind.terrace || look === Kind.grand;
    if (!roof[i] && rings[i] === 1 && old && size <= 14) {
      const steep = roll(7) < (look === Kind.grand ? 0.62 : 0.3);
      if (steep && high > 8.5) {
        roof[i] = Shape.mansard;
        roofHeight[i] = look === Kind.grand ? 42 : 28;
      } else if (look === Kind.terrace && high < 13 && roll(8) < 0.3) {
        roof[i] = Shape.gabled;
        roofHeight[i] = 24;
      }
    }
    if (!roofColour[i]) roofColour[i] = pick(roof[i] ? SLATE : LEAD, roll(9));

    // The door is in the wall next to a street.
    let [nearest, door, longest] = [Infinity, -1, 0];
    let [ux, uz] = [1, 0];
    for (let k = first; k < first + size; k++) {
      const n = k + 1 < first + size ? k + 1 : first;
      const [ax, az, bx, bz] = [
        points[k * 2]!,
        points[k * 2 + 1]!,
        points[n * 2]!,
        points[n * 2 + 1]!,
      ];
      const long = Math.hypot(bx - ax, bz - az);
      if (long > longest) [longest, ux, uz] = [long, (bx - ax) / long, (bz - az) / long];
      if (long < 3 * UNIT) continue;
      const far = street((ax + bx) / 2, (az + bz) / 2);
      if (far < nearest) [nearest, door] = [far, k];
    }
    if (door >= 0) edges[door] = CityWall.front;
    if (old && wall !== Wall.cladding && size <= 10 && area > 35 && area < 700)
      stacks(
        points,
        first,
        size,
        [ux, uz],
        ground[i]! + top[i]! - (roof[i] ? 12 : 0),
        {
          colour: wall === Wall.brick ? paint : pick(STOCK, roll(10)),
          pot: pick(POTS, roll(11)),
          both: roll(12) < 0.55,
        },
        things,
      );
  }
  return { ...tile, buildings: { ...b, edges }, things };
};

/** Chimney stacks on the walls between the houses, a row of clay pots on each. */
function stacks(
  points: Int16Array,
  first: number,
  size: number,
  [ux, uz]: readonly [number, number],
  roof: number,
  look: { colour: number; pot: number; both: boolean },
  things: Thing[],
): void {
  let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let k = first; k < first + size; k++) {
    const [x, z] = [points[k * 2]!, points[k * 2 + 1]!];
    const [a, b] = [x * ux + z * uz, z * ux - x * uz];
    [a0, a1, b0, b1] = [Math.min(a0, a), Math.max(a1, a), Math.min(b0, b), Math.max(b1, b)];
  }
  const inside = (x: number, z: number): boolean => {
    let odd = false;
    for (let k = first, j = first + size - 1; k < first + size; j = k++) {
      const [ax, az, bx, bz] = [
        points[k * 2]!,
        points[k * 2 + 1]!,
        points[j * 2]!,
        points[j * 2 + 1]!,
      ];
      if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) odd = !odd;
    }
    return odd;
  };
  const at = (p: number, q: number): [number, number] => [
    Math.round(p * ux - q * uz),
    Math.round(p * uz + q * ux),
  ];
  const box = (
    kind: number,
    a: number,
    b: number,
    w: number,
    d: number,
    low: number,
    high: number,
    colour: number,
  ): void => {
    const [x, y] = [w / 2, d / 2];
    things.push({
      kind,
      rings: [[...at(a - x, b - y), ...at(a + x, b - y), ...at(a + x, b + y), ...at(a - x, b + y)]],
      low,
      high,
      shape: Shape.flat,
      roofHeight: 0,
      mid: at(a, b),
      colour,
    });
  };
  const middle = (b0 + b1) / 2 + (b1 - b0) * 0.12;
  const deep = Math.min(2, (b1 - b0) / UNIT / 5) * UNIT;
  for (const a of look.both ? [a0 + 0.55 * UNIT, a1 - 0.55 * UNIT] : [a0 + 0.55 * UNIT]) {
    if (!inside(a * ux - middle * uz, a * uz + middle * ux)) continue;
    box(CityThing.wall, a, middle, 0.62 * UNIT, deep, roof - 10, roof + 13, look.colour);
    for (const t of deep > 1.3 * UNIT ? [-0.32, 0, 0.32] : [-0.25, 0.25])
      box(
        CityThing.plain,
        a,
        middle + t * deep,
        0.26 * UNIT,
        0.26 * UNIT,
        roof + 13,
        roof + 18,
        look.pot,
      );
  }
}
