/**
 * San Francisco: rows of painted wood with bay windows and garages under them, stucco in the Marina, blocks of flats of brick and plaster
 * on the hills, red tiles in the Presidio. Downtown keeps the fronts of New York.
 */
import { CityWall } from "@vektor/engine";
import { areaOf, chance, Shape } from "../pitch";
import { cornerOf, Building, type Tile, TILE, UNIT } from "../tile";
import type { Dress } from "./index";

/** Kinds of city_town.wgsl, with the ground floor and the storeys that it gives them. */
const HOUSE = { kind: 65, floor: 30, storey: 29 } as const;
const BLOCK = { kind: 68, floor: 39, storey: 34 } as const;
const FLATS = { kind: 70, floor: 32, storey: 29.5 } as const;
const VILLA = 66;
const GARAGE = 77;
/** What walls are made of there. */
const Wall = { plaster: 0, brick: 1, boards: 3, ashlar: 6 } as const;

const rgb = (hex: number): number =>
  ((hex >> 8) & 0xf800) | ((hex >> 5) & 0x7e0) | ((hex >> 3) & 31) || 1;
const WOOD = [
  0xf3ead8, 0xecd9ae, 0xc6dccf, 0xafc8d6, 0xf0c39f, 0xe5b1a9, 0xd3c8e2, 0xf6f1e4, 0xc2cfa9,
  0xf0d78c, 0x8fabbd, 0xd08468, 0xe9e2d0, 0x9cb7a4, 0xf4efe6, 0xb7a5c4,
].map(rgb);
const STUCCO = [
  0xf4ecdc, 0xefe0c4, 0xf3d9bf, 0xe9cdb6, 0xf6f0e6, 0xdfe3d3, 0xf0dcae, 0xe7c3ae, 0xd7dfe0,
].map(rgb);
const BRICKS = [0x9a5a44, 0x8a4c3b, 0xa86a4c, 0xb98a66, 0xc9a784].map(rgb);
const ROOFS = [0xb9b4a8, 0x8d8a84, 0xcfcbc0, 0x6f6c68, 0xa39c90].map(rgb);
const TILES = [0xa8553a, 0x9c4a34, 0xb5623f].map(rgb);

/** The corners of the race's course: only houses near it get what stands out of their fronts. Metres. */
const COURSE = [
  [1907, -468],
  [-259, -121],
  [-460, -1325],
  [-2240, -1060],
  [-2800, -1560],
] as const;
const NEAR = 105;
const fromCourse = (x: number, z: number): number =>
  Math.min(
    ...COURSE.slice(1).map(([bx, bz], i) => {
      const [ax, az] = COURSE[i]!;
      const [ux, uz] = [bx - ax, bz - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
      return Math.hypot(ax + ux * t - x, az + uz * t - z);
    }),
  );

/** Squares of 4 m along the streets: 1 a street, 2 one with shops. */
const CELL = 4;
const SIDE = TILE / CELL;
const BESIDE = 9;
function streetsOf({ roads }: Tile): Uint8Array {
  const cells = new Uint8Array(SIDE * SIDE);
  let first = 0;
  roads.sizes.forEach((size, r) => {
    const end = first + size;
    const kind = roads.kind[r]!;
    if (kind >= 2 && kind <= 6 && roads.level[r] === 0) {
      const reach = roads.width[r]! / 8 + BESIDE;
      const value = kind < 6 ? 2 : 1;
      for (let k = first; k < end - 1; k++) {
        const [ax, az, bx, bz] = [0, 1, 2, 3].map((n) => roads.points[k * 2 + n]! / UNIT) as [
          number,
          number,
          number,
          number,
        ];
        const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL) || 1;
        for (let s = 0; s <= steps; s++) {
          const [x, z] = [ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps];
          const range = (v: number): [number, number] => [
            Math.max(0, Math.floor((v - reach) / CELL)),
            Math.min(SIDE - 1, Math.floor((v + reach) / CELL)),
          ];
          const [[i0, i1], [j0, j1]] = [range(x), range(z)];
          for (let j = j0; j <= j1; j++)
            for (let i = i0; i <= i1; i++)
              cells[j * SIDE + i] = Math.max(cells[j * SIDE + i]!, value);
        }
      }
    }
    first = end;
  });
  return cells;
}

/** One building of the tile that is to be written. */
interface One {
  rings: number[][];
  /** Bits per point, ring after ring. */
  edges: number[];
  top: number;
  base: number;
  ground: number;
  kind: number;
  roof: number;
  roofHeight: number;
  mark: number;
  colour: number;
  roofColour: number;
  material: number;
  roofTurn: number;
  floors: number;
  seed: number;
  hangs: number;
}

const pick = <T>(list: readonly T[], roll: number): T => list[Math.floor(roll * list.length)]!;

/** What a house looks like, by where it stands. Null: as New York has it. */
function styleOf(
  b: One,
  x: number,
  z: number,
): { of: { kind: number; floor: number; storey: number }; colour: number; stuff: number } | null {
  const area = areaOf(b.rings[0]!) / 2 / UNIT ** 2;
  const roll = (n: number): number => chance(b.seed, n);
  const downtown = x > 1230 && z > -1000 && z < 1400;
  if (b.kind > Building.masonry && !(b.kind === Building.garage && area > 60)) return null;
  if (b.top > (downtown ? 260 : 480)) return null;
  if (downtown)
    return {
      of: BLOCK,
      colour: roll(1) < 0.45 ? pick(BRICKS, roll(2)) : pick(STUCCO, roll(2)),
      stuff: roll(1) < 0.45 ? Wall.brick : Wall.ashlar,
    };
  // Between the bay and Lombard Street everything was built anew in stucco after 1915.
  const marina = z < -1000 && x < -430;
  if (area < 290 && b.top < 165) {
    const wood = roll(1) < (marina ? 0.15 : 0.8);
    return {
      of: HOUSE,
      colour: pick(wood ? WOOD : STUCCO, roll(2)),
      stuff: wood ? Wall.boards : Wall.plaster,
    };
  }
  if (roll(3) < 0.12) return { of: FLATS, colour: pick(STUCCO, roll(2)), stuff: Wall.plaster };
  const brick = roll(1) < (marina ? 0.12 : 0.3);
  return {
    of: BLOCK,
    colour: brick ? pick(BRICKS, roll(2)) : pick(roll(4) < 0.4 ? WOOD : STUCCO, roll(5)),
    stuff: brick ? Wall.brick : Wall.plaster,
  };
}

/** Metres: a bay is so wide at the wall, stands out so far, and is so much narrower in front on each side. */
const DEEP = 1;
const LEAST = 6.2;

/** Bays along the wall from a to b, in points of the tile: the wall is cut where they stand, so that no window is cut by them. */
function bays(
  b: One,
  a: readonly [number, number],
  to: readonly [number, number],
  { kind, floor, storey }: { kind: number; floor: number; storey: number },
  add: (one: One) => void,
): number[] {
  const [dx, dz] = [to[0] - a[0], to[1] - a[1]];
  const long = Math.hypot(dx, dz) / UNIT;
  const upper = b.top - floor;
  if (long < LEAST || upper < storey * 0.9) return [];
  const [ux, uz] = [dx / long, dz / long];
  const [nx, nz] = [uz, -ux];
  const at = (s: number, out: number): [number, number] => [
    Math.round(a[0] + ux * s + nx * out),
    Math.round(a[1] + uz * s + nz * out),
  ];
  const canted = chance(b.seed, 11) < 0.72;
  const n = Math.max(1, Math.round(long / (kind === HOUSE.kind ? 7.4 : 6.6)));
  const pitch = long / n;
  const wide = Math.min(canted ? 3.9 : 3.3, pitch - 2.3);
  if (wide < 3) return [];
  // A single one stands to one side, the door beside it.
  const lone = n === 1 ? (chance(b.seed, 12) < 0.5 ? -1 : 1) * ((long - wide) / 2 - 0.55) : 0;
  const cuts: number[] = [];
  for (let i = 0; i < n; i++) {
    const from = pitch * (i + 0.5) - wide / 2 + lone;
    const slant = canted ? DEEP : 0.02;
    const [p, q] = [at(from, 0), at(from + wide, 0)];
    cuts.push(...p, ...q);
    const deep = canted ? DEEP : 0.8;
    const shell = {
      ...b,
      edges: [0, 0, 0, 0],
      roof: Shape.flat,
      roofHeight: 0,
      roofTurn: 0,
      hangs: 1,
    };
    add({
      ...shell,
      rings: [[...p, ...at(from + slant, deep), ...at(from + wide - slant, deep), ...q]],
      base: floor,
    });
    // Under it a garage, its gate a little in front of the wall.
    if (kind === HOUSE.kind && b.edges[0] !== CityWall.shops && chance(b.seed, 13 + i) < 0.7)
      add({
        ...shell,
        rings: [
          [
            ...at(from + 0.35, 0),
            ...at(from + 0.35, 0.22),
            ...at(from + wide - 0.35, 0.22),
            ...at(from + wide - 0.35, 0),
          ],
        ],
        edges: [0, CityWall.front, 0, 0],
        kind: GARAGE,
        base: 0,
        top: 27,
      });
  }
  return cuts;
}

export const dress: Dress = (tile, column, row) => {
  const old = tile.buildings;
  const [x0, z0] = cornerOf(column, row);
  const streets = streetsOf(tile);
  const street = (x: number, z: number): number => {
    const [i, j] = [Math.floor(x / UNIT / CELL), Math.floor(z / UNIT / CELL)];
    return i < 0 || j < 0 || i >= SIDE || j >= SIDE ? 0 : streets[j * SIDE + i]!;
  };
  const all: One[] = [];
  let [ring, first] = [0, 0];
  old.rings.forEach((count, i) => {
    const rings: number[][] = [];
    for (let r = 0; r < count; r++) {
      const size = old.sizes[ring++]!;
      rings.push(Array.from(old.points.subarray(first * 2, (first + size) * 2)));
      first += size;
    }
    const [px, pz] = [rings[0]![0]!, rings[0]![1]!];
    const [x, z] = [x0 + px / UNIT, z0 + pz / UNIT];
    const b: One = {
      rings,
      edges: [],
      top: old.top[i]!,
      base: old.base[i]!,
      ground: old.ground[i]!,
      kind: old.kind[i]!,
      roof: old.roof[i]!,
      roofHeight: old.roofHeight[i]!,
      mark: old.mark[i]!,
      colour: old.colour[i]!,
      roofColour: old.roofColour[i]!,
      material: old.material[i]!,
      roofTurn: old.roofTurn[i]!,
      floors: old.floors[i]!,
      seed: (Math.imul(Math.round(x), 40503) + Math.imul(Math.round(z), 7919)) & 0xffff,
      hangs: 0,
    };
    all.push(b);
    const bare = (): void => void (b.edges = rings.flatMap((r) => r.slice(r.length / 2).fill(0)));
    bare();
    if (b.mark || b.base > 0) return;
    if (x < -2700 && x > -5200 && z < 900) {
      // The Presidio: barracks and officers' houses under red tiles. Only a simple outline can carry such a roof.
      if (b.kind > Building.masonry || b.top > 150) return;
      Object.assign(b, {
        kind: VILLA,
        colour: pick(STUCCO, chance(b.seed, 2)),
        material: Wall.plaster,
        roof: rings.length === 1 && rings[0]!.length <= 16 ? Shape.hipped : Shape.flat,
        roofHeight: 0,
        roofColour: pick(TILES, chance(b.seed, 3)),
      });
      return;
    }
    const style = styleOf(b, x, z);
    if (!style) return;
    const told = b.colour && b.kind !== Building.garage ? b.colour : style.colour;
    Object.assign(b, {
      kind: style.of.kind,
      colour: told,
      material: style.stuff,
      roof: Shape.flat,
      roofHeight: 0,
      roofColour: pick(ROOFS, chance(b.seed, 6)),
    });
    const shows = fromCourse(x, z) < NEAR;
    const busy = chance(b.seed, 7) < (x > 700 ? 0.75 : 0.5);
    const outside = rings[0]!;
    const n = outside.length / 2;
    const [points, edges]: [number[], number[]] = [[], []];
    let door = false;
    for (let k = 0; k < n; k++) {
      const [ax, az] = [outside[k * 2]!, outside[k * 2 + 1]!];
      const j = ((k + 1) % n) * 2;
      const [bx, bz] = [outside[j]!, outside[j + 1]!];
      const long = Math.hypot(bx - ax, bz - az) || 1;
      const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
      const on = street((ax + bx) / 2 + nx * 3 * UNIT, (az + bz) / 2 + nz * 3 * UNIT);
      points.push(ax, az);
      const shops = on === 2 && busy ? CityWall.shops : 0;
      const enter = on > 0 && !door && long > 3 * UNIT ? CityWall.front : 0;
      if (enter) door = true;
      const cuts =
        shows && on > 0 && chance(b.seed, 10) < (style.of === FLATS ? 0.35 : 0.88)
          ? bays({ ...b, edges: [shops] }, [ax, az], [bx, bz], style.of, (one) => all.push(one))
          : [];
      points.push(...cuts);
      // The door stands in the widest part: beside the bay.
      edges.push(shops | (cuts.length === 0 ? enter : 0));
      for (let c = 0; c < cuts.length / 2; c++)
        edges.push(shops | (c % 2 === 1 && c === cuts.length / 2 - 1 ? enter : 0));
    }
    rings[0] = points;
    b.edges = [...edges, ...rings.slice(1).flatMap((r) => r.slice(r.length / 2).fill(0))];
  });
  all.sort((a, b) => b.top - a.top);
  const of = (key: Exclude<keyof One, "rings" | "edges">): number[] => all.map((b) => b[key]);
  return {
    ...tile,
    buildings: {
      rings: Uint16Array.from(all, (b) => b.rings.length),
      sizes: Uint16Array.from(all.flatMap((b) => b.rings.map((r) => r.length / 2))),
      points: Int16Array.from(all.flatMap((b) => b.rings.flat())),
      top: Uint16Array.from(of("top")),
      base: Uint16Array.from(of("base")),
      ground: Int16Array.from(of("ground")),
      kind: Uint8Array.from(of("kind")),
      roof: Uint8Array.from(of("roof")),
      roofHeight: Uint16Array.from(of("roofHeight")),
      mark: Uint8Array.from(of("mark")),
      colour: Uint16Array.from(of("colour")),
      roofColour: Uint16Array.from(of("roofColour")),
      material: Uint8Array.from(of("material")),
      roofTurn: Uint8Array.from(of("roofTurn")),
      floors: Uint8Array.from(of("floors")),
      seed: Uint16Array.from(of("seed")),
      hangs: Uint8Array.from(of("hangs")),
      edges: Uint8Array.from(all.flatMap((b) => b.edges)),
    },
  };
};
