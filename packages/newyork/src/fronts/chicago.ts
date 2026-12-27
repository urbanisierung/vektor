import { CityThing, CityWall } from "@vektor/engine";
import { areaOf, Shape } from "../pitch";
import type { Thing } from "../things";
import { Building, cornerOf, type Tile, UNIT } from "../tile";
import { DECKS } from "./chicago-decks";
import type { Dress } from "./index";
import { chance, facing } from "./tokyo";

/** Kinds of apps/greenwave/src/cities/chicago/fronts.wgsl. */
export const Kind = { school: 80, steel: 81, deco: 82, loft: 83, flats: 84 } as const;
/** Of city_town.wgsl: towers of glass. */
const SPIRE = 73;
/** What the fronts read from `material`. */
const BRICK = 1;
const CROWNED = 8;

const rgb = (hex: number): number =>
  ((hex >> 19) << 11) | (((hex >> 10) & 63) << 5) | ((hex >> 3) & 31) || 1;
/** Terracotta: cream, white, grey, a green and a brown one. */
const TERRACOTTA = [0xe8dfca, 0xe3d8c0, 0xd9d2c4, 0xeee9dc, 0xcdbfa3, 0xb9ae9a, 0xc9c4b8].map(rgb);
const LIMESTONE = [0xd8cfbc, 0xcfc6b4, 0xc7bfae, 0xdcd5c6, 0xb8b0a1].map(rgb);
const BRICKS = [0x7e3b2a, 0x8c4a34, 0x6b3426, 0x9a5a40, 0xa87a58, 0x5c3a2e, 0xb39a78].map(rgb);
const CONCRETES = [0xc9c4ba, 0xb9b4aa, 0xd6d2c9, 0xa39e95].map(rgb);
const STEELS = [0x15161a, 0x1b1a19, 0x201c19, 0x2b2622, 0x17191c].map(rgb);
const GLASSES = [0x5d7480, 0x6f8794, 0x4c6470, 0x86a0a8, 0x3f5866].map(rgb);
const ROOFS = [0x6f6d69, 0x85827c, 0x5b5a58, 0x9a968e, 0x4c4b4a].map(rgb);
const pickOf = (list: readonly number[], share: number): number =>
  list[Math.floor(share * list.length)]!;

type Box = readonly [x0: number, x1: number, z0: number, z1: number];
const inside = ([a, b, c, d]: Box, x: number, z: number): boolean =>
  x > a && x < b && z > c && z < d;
/** The tracks over the streets and their stations: the game's model of the elevated railway has them. */
const TRACKS: readonly Box[] = [
  [-1520, 100, 455, 490],
  [-645, -535, -10, 1465],
  [-560, 100, 1435, 1470],
  [45, 95, 475, 1690],
  [5, 90, 1590, 2600],
];
/** Raised roads that the model of the avenue's bridge lays. */
const BRIDGE: Box = [183, 264, -12, 190];
/** Footways, among them those that hang at the stations, and rails. */
const FOOTWAY = 9;

/** Whether a model has this piece of a road, of which one point is told. */
export const isModelled = (kind: number, height: number, x: number, z: number): boolean =>
  height !== 0 &&
  (kind >= FOOTWAY ? TRACKS.some((b) => inside(b, x, z)) : kind >= 2 && inside(BRIDGE, x, z));

/** Metres that a road of the map keeps below the course's own: beside it, and where it reaches into it, with its parapets. */
const [BESIDE, WITHIN] = [0.4, 1.5];
/** What hangs so low over the course, or stands so high on it, is left out; what is lower is pressed under it. Metres over the course. */
const [STEP, FREE] = [1.6, 5.7];
interface Near {
  /** From the course's middle, less the room there, metres; negative: on it. */
  off: number;
  /** The course's height there, metres. */
  y: number;
}
/** The course beside a place, where it runs on raised roads. */
function deckAt(x: number, z: number): Near | null {
  let best: Near | null = null;
  for (const run of DECKS)
    for (let i = 0; i + 7 < run.length; i += 4) {
      const [ax, az, ay, half, bx, bz, by] = run.slice(i, i + 7) as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      if (Math.abs(ax - x) > 40 || Math.abs(az - z) > 40) continue;
      const [dx, dz] = [bx - ax, bz - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const off = Math.hypot(ax + dx * t - x, az + dz * t - z) - half / 10;
      if (!best || off < best.off) best = { off, y: (ay + (by - ay) * t) / 10 };
    }
  return best;
}
/** Leaves out the roads that models have, and those that would stand in the course on Wacker Drive and Lake Shore Drive. */
function clear(roads: Tile["roads"], x0: number, z0: number): void {
  const { points, height, kind, width, bridge } = roads;
  const at = (k: number): [number, number, number] => [
    x0 + points[k * 2]! / UNIT,
    z0 + points[k * 2 + 1]! / UNIT,
    height[k]! / 10,
  ];
  let from = 0;
  roads.sizes.forEach((size, r) => {
    const modelled = Array.from({ length: size }, (_, i) => from + i).some((k) => {
      const [x, z] = at(k);
      return isModelled(kind[r]!, height[k]!, x, z);
    });
    let over = modelled;
    let below = BESIDE;
    const half = width[r]! / 8;
    for (let k = from; k < from + size - 1 && !over; k++) {
      if (!height[k] && !height[k + 1]) continue;
      const [[ax, az, ay], [bx, bz, by]] = [at(k), at(k + 1)];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4));
      for (let i = 0; i <= n; i++) {
        const deck = deckAt(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n);
        const up = ay + ((by - ay) * i) / n - (deck?.y ?? 0);
        if (!deck || deck.off > half + 0.8) continue;
        if (up > STEP && up < FREE) over = true;
        if (up > -WITHIN && up <= STEP) below = WITHIN;
      }
    }
    if (over) bridge[r] = 255;
    else
      for (let k = from; k < from + size; k++) {
        if (!height[k]) continue;
        const [x, z, y] = at(k);
        const deck = deckAt(x, z);
        if (deck && deck.off < half + 12 && y > deck.y - below && y < deck.y + STEP)
          height[k] = Math.round((deck.y - below) * 10);
      }
    from += size;
  });
}

const rect = (u: number, v: number, w: number, d: number): [number, number][] => [
  [u - w / 2, v - d / 2],
  [u + w / 2, v - d / 2],
  [u + w / 2, v + d / 2],
  [u - w / 2, v + d / 2],
];

/** Machines, stair heads, and on old roofs a tank of wood on iron legs. */
function roofed(
  things: Thing[],
  [x, z, ux, uz, long, deep]: readonly number[],
  top: number,
  old: boolean,
  seed: (salt: number) => number,
): void {
  const at = (u: number, v: number): [number, number] => [
    Math.round(x! + (ux! * u - uz! * v) * UNIT),
    Math.round(z! + (uz! * u + ux! * v) * UNIT),
  ];
  const add = (
    kind: number,
    rings: readonly (readonly (readonly [number, number])[])[],
    low: number,
    high: number,
    mid: readonly [number, number],
    more: Partial<Thing> = {},
  ): void => {
    things.push({
      kind,
      rings: rings.map((r) => r.flatMap(([u, v]) => at(u, v))),
      low: Math.round(top + low * 10),
      high: Math.round(top + high * 10),
      shape: Shape.flat,
      roofHeight: 0,
      mid: at(...mid),
      ...more,
    });
  };
  const side = seed(20) > 0.5 ? 1 : -1;
  const [w, d] = [Math.min(12, long! * 0.3), Math.min(9, deep! * 0.4)];
  const u = side * long! * 0.16;
  add(CityThing.bulkhead, [rect(u, 0, w, d)], 0, 3 + 2 * seed(21), [u, 0]);
  if (long! > 16) {
    const v = -side * long! * 0.26;
    add(CityThing.unit, [rect(v, deep! * 0.1, 3.4, 2)], 0.4, 2.2, [v, deep! * 0.1]);
  }
  if (!old || deep! < 9 || seed(22) > 0.6) return;
  const r = 1.7 + 0.6 * seed(23);
  const [a, b] = [-side * long! * 0.14, -deep! * 0.14];
  const lift = 3 + 2.5 * seed(24);
  const round = Array.from({ length: 10 }, (_, i): [number, number] => [
    a + r * Math.cos((i * Math.PI) / 5),
    b + r * Math.sin((i * Math.PI) / 5),
  ]);
  add(CityThing.tank, [round], lift, lift + 4.2, [a, b], {
    shape: Shape.pyramidal,
    roofHeight: 11,
  });
  add(CityThing.iron, [rect(a, b, r * 1.6, r * 1.6)], lift - 0.3, lift, [a, b]);
  const legs = [-1, 1].flatMap((i) =>
    [-1, 1].map((j) => rect(a + i * r * 0.6, b + j * r * 0.6, 0.26, 0.26)),
  );
  add(CityThing.iron, legs, 0, lift - 0.3, [a, b], { open: true });
}

/** Old houses of terracotta and brick with wide windows, black towers of steel and glass, setback towers of limestone, flats of concrete. */
export const dress: Dress = (tile, column, row): Tile => {
  const { buildings: b, roads } = tile;
  const [x0, z0] = cornerOf(column, row);
  const edges = new Uint8Array(b.points.length / 2);
  const things: Thing[] = [...(tile.things ?? [])];
  const street = facing(roads);
  let [ring, at] = [0, 0];
  for (let i = 0; i < b.rings.length; i++) {
    const [first, size] = [at, b.sizes[ring]!];
    for (let r = b.rings[i]!; r > 0; r--) at += b.sizes[ring++]!;
    if (b.mark[i]) continue;
    const outline = b.points.subarray(first * 2, (first + size) * 2);
    let [cx, cz, most, ux, uz, frontage, near] = [0, 0, 1, 1, 0, 0, 99];
    for (let k = 0; k < size; k++) {
      const n = ((k + 1) % size) * 2;
      const [ax, az] = [outline[k * 2]!, outline[k * 2 + 1]!];
      const [dx, dz] = [outline[n]! - ax, outline[n + 1]! - az];
      cx += ax / size;
      cz += az / size;
      const long = Math.hypot(dx, dz);
      if (long > most) [most, ux, uz] = [long, dx / long, dz / long];
      if (long < 3 * UNIT) continue;
      const found = street(ax + dx / 2 + (dz / long) * 40, az + dz / 2 - (dx / long) * 40, 6);
      if (found >= 99) continue;
      edges[first + k] = CityWall.shops;
      frontage += long;
      near = Math.min(near, found);
    }
    const area = areaOf(outline as unknown as number[]) / 2 / UNIT ** 2;
    const seed = (salt: number): number =>
      chance(x0 * UNIT + outline[0]!, z0 * UNIT + outline[1]!, salt);
    const high = b.top[i]! / 10;
    b.roofColour[i] = pickOf(ROOFS, seed(5));
    if (high < 5 || area < 30) continue;
    const [pick, was] = [seed(3), b.kind[i]!];
    const glass = was === Building.glass;
    const z = z0 + cz / UNIT;
    // The Loop and what was built around 1900 beside it; north of the river there are more flats.
    const north = z < 60;
    let own: number;
    if (high > 150) own = pick < 0.4 ? Kind.steel : pick < 0.8 && !glass ? Kind.deco : SPIRE;
    else if (high > 62)
      own =
        pick < 0.27
          ? Kind.steel
          : pick < (north ? 0.45 : 0.68)
            ? Kind.deco
            : pick < 0.88
              ? Kind.flats
              : SPIRE;
    else if (high > 24)
      own =
        pick < (north ? 0.34 : 0.62)
          ? Kind.school
          : pick < 0.78
            ? Kind.loft
            : pick < 0.9
              ? Kind.flats
              : Kind.steel;
    else own = pick < 0.62 ? Kind.loft : Kind.school;
    if (glass && high > 30 && own !== Kind.steel) own = pick < 0.5 ? Kind.steel : SPIRE;
    b.kind[i] = own;
    const brick = own === Kind.loft || (own === Kind.school && seed(6) < 0.3);
    b.material[i] =
      own === SPIRE
        ? b.material[i]!
        : (brick ? BRICK : 0) + (own === Kind.deco && high > 75 && seed(7) < 0.6 ? CROWNED : 0);
    b.colour[i] = pickOf(
      own === SPIRE
        ? GLASSES
        : own === Kind.steel
          ? STEELS
          : own === Kind.flats
            ? CONCRETES
            : brick
              ? BRICKS
              : own === Kind.deco
                ? LIMESTONE
                : TERRACOTTA,
      seed(4),
    );
    b.roof[i] = 0;
    b.roofHeight[i] = 0;
    if (b.base[i] === 0 && frontage > 0 && area > 150)
      roofed(
        things,
        [cx, cz, ux, uz, most / UNIT, (area * UNIT) / most],
        b.ground[i]! + b.top[i]!,
        brick || own === Kind.school,
        seed,
      );
  }
  clear(roads, x0, z0);
  return { ...tile, buildings: { ...b, edges }, things };
};
