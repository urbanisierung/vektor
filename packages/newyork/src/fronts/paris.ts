import { CityThing, CityWall } from "@vektor/engine";
import { areaOf, bearing, chance, Shape } from "../pitch";
import type { Thing } from "../things";
import { Building, cornerOf, OPEN, type Tile, UNIT } from "../tile";
import type { Dress } from "./index";

/** Kinds of apps/greenwave/src/cities/paris/fronts.wgsl: one more under a pitched roof. */
const Kind = { stone: 80, plain: 82, wide: 84, palace: 86, hall: 88 } as const;
const UNDER_ROOF = 1;
/** Of a road of the map. */
const RAIL = 10;
/** What its fronts read from `material`. */
const BRICK = 1;
const FLOODED = 8;
/** Kinds of city_town.wgsl for what is of today. */
const FLATS = 70;
const OFFICE = 72;
const SPIRE = 73;
const CONCRETE = 4;
const CLADDING = 7;

const [HALL, LOUVRE, CITY_HALL] = [1, 2, 3] as const;
/** Palaces under floodlights: x, z and metres around with all buildings whose middle lies there; `HALL`: iron and glass. */
const PALACES: readonly (readonly [number, number, number, how?: 1 | 2 | 3])[] = [
  [2225, 590, 75, CITY_HALL], // Hôtel de Ville
  [1770, 640, 95], // Conciergerie and courts
  [1080, 40, 250, LOUVRE], // Louvre
  [690, 40, 170, LOUVRE],
  [840, 90, 120, LOUVRE],
  [1330, 40, 110],
  [-712, -496, 130, HALL], // Grand Palais
  [-545, -485, 60], // Petit Palais
  [339, 170, 45], // Orsay
  [-322, 47, 100], // Palais Bourbon
  [63, -568, 45], // The twins on the Place de la Concorde
  [-76, -637, 45],
  [119, -656, 40],
  [-2475, -50, 125], // Trocadéro
  [-708, 740, 130], // Invalides
  [1836, 480, 75], // The theatres at Châtelet
  [1420, 235, 60],
  [688, -1140, 90], // Opéra
];
/** Restaurants on barges below the quay: the map gave them the height of the houses around. */
const PONTOONS = [
  [-745, -165],
  [-708, -167],
] as const;
const rgb = (hex: number): number =>
  ((hex >> 19) << 11) | (((hex >> 10) & 63) << 5) | ((hex >> 3) & 31);
/** Limestone, fresh, grey and yellow. */
const STONES = [0xe6d8bb, 0xdccdb0, 0xe9dfc8, 0xd2c5aa, 0xe2d2b2, 0xd9cfbd, 0xcabfa8].map(rgb);
const PLASTERS = [0xeae2d0, 0xe0d4bc, 0xd9d2c4, 0xefe9da, 0xd6c6a8, 0xe4d9c9].map(rgb);
const ZINC = [0x8b949b, 0x7d868d, 0x99a1a6].map(rgb);
const CLAY = rgb(0xa8583a);
const WHITE = rgb(0xdcd6c8);
const pickOf = (list: readonly number[], share: number): number =>
  list[Math.min(list.length - 1, Math.floor(share * list.length))]!;

const CELL = 32;
const SIDE = 1024 / CELL + 6;
/** Metres from the middle of a street within which a wall faces it. */
const NEAR = 24;
/** The same for a wall that is seen from a broad one: storeys that step back, houses behind a second row of trees. */
const REACH = 46;

/** The streets of a tile by cells of 32 m: how good the best one near a place is, 0 none, 0.5 a broad one farther off, 1 a street, 2 one with shops. */
export function streets({ sizes, points, kind, level }: Tile["roads"]) {
  const cells: number[][] = Array.from({ length: SIDE * SIDE }, () => []);
  const lines: number[] = [];
  let at = 0;
  for (let r = 0; r < sizes.length; at += sizes[r++]!) {
    const k = kind[r]!;
    // Footpaths are no streets.
    if (k > 7 || level[r]) continue;
    for (let i = at; i < at + sizes[r]! - 1; i++) {
      const [ax, az, bx, bz] = Array.from(points.subarray(i * 2, i * 2 + 4), (v) => v / UNIT) as [
        number,
        number,
        number,
        number,
      ];
      const n = lines.push(ax, az, bx, bz, k >= 3 && k <= 5 ? 2 : 1) - 5;
      const low = (a: number, b: number) =>
        Math.max(0, Math.floor((Math.min(a, b) - REACH) / CELL) + 3);
      const high = (a: number, b: number) =>
        Math.min(SIDE - 1, Math.floor((Math.max(a, b) + REACH) / CELL) + 3);
      for (let z = low(az, bz); z <= high(az, bz); z++)
        for (let x = low(ax, bx); x <= high(ax, bx); x++) cells[z * SIDE + x]!.push(n);
    }
  }
  /** Seen from (x, z) looking along (nx, nz). */
  return (x: number, z: number, nx: number, nz: number): number => {
    const [i, j] = [Math.floor(x / CELL) + 3, Math.floor(z / CELL) + 3];
    if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) return 0;
    let best = 0;
    for (const n of cells[j * SIDE + i]!) {
      const [ax, az] = [lines[n]!, lines[n + 1]!];
      const [dx, dz] = [lines[n + 2]! - ax, lines[n + 3]! - az];
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)),
      );
      const [ox, oz] = [ax + dx * t - x, az + dz * t - z];
      const away = Math.hypot(ox, oz);
      if (away >= REACH || ox * nx + oz * nz <= 0.7 * away) continue;
      best = Math.max(best, away < NEAR ? lines[n + 4]! : lines[n + 4] === 2 ? 0.5 : 0);
    }
    return best;
  };
}

/** The metro over the Pont de Bir-Hakeim: the map lets one track run 12 m over the other. */
function metro({ roads: { sizes, points, kind, height } }: Tile, x0: number, z0: number): void {
  let at = 0;
  for (let r = 0; r < sizes.length; at += sizes[r++]!) {
    if (kind[r] !== RAIL) continue;
    for (let i = at; i < at + sizes[r]!; i++) {
      const [x, z] = [x0 + points[i * 2]! / UNIT, z0 + points[i * 2 + 1]! / UNIT];
      if (x > -2700 && x < -2440 && z > 440 && z < 830) height[i] = 498;
    }
  }
}

/** Stone houses with balconies, slate roofs and rows of chimneys; palaces under floodlights; a few towers of today. */
export const dress: Dress = (tile, column, row) => {
  const b = tile.buildings;
  const near = streets(tile.roads);
  const [x0, z0] = cornerOf(column, row);
  const edges = new Uint8Array(b.points.length / 2);
  const things: Thing[] = [...(tile.things ?? [])];
  let [ring, at] = [0, 0];
  for (let i = 0; i < b.rings.length; i++) {
    const size = b.sizes[ring]!;
    const from = at;
    const outline = b.points.subarray(from * 2, (from + size) * 2);
    for (let r = b.rings[i]!; r > 0; r--) at += b.sizes[ring++]!;
    if (b.mark[i]) continue;
    // The same in every tile and on every load.
    const seed = (Math.imul(outline[0]!, 40503) ^ Math.imul(outline[1]!, 7919) ^ size) >>> 0;
    const own = (n: number): number => chance(seed, n + 80);
    let high = b.top[i]! / 10;
    const kind = b.kind[i]!;
    let [cx, cz] = [0, 0];
    for (let k = 0; k < size; k++) {
      cx += outline[k * 2]! / size / UNIT;
      cz += outline[k * 2 + 1]! / size / UNIT;
    }
    const area = areaOf(outline as unknown as number[]) / 2 / UNIT / UNIT;
    // Lift shafts and stairs that the map has as houses of their own.
    if (area < 45 && high > 12 && b.base[i] === 0 && kind !== Building.civic) {
      b.mark[i] = 255;
      continue;
    }
    b.roofColour[i] = pickOf(ZINC, own(1));
    if (PONTOONS.some(([x, z]) => Math.hypot(x0 + cx - x, z0 + cz - z) < 12)) {
      b.top[i] = 42;
      high = 4.2;
    }
    const palace = PALACES.find(([x, z, reach]) => Math.hypot(x0 + cx - x, z0 + cz - z) < reach);
    if (palace && high > 9) {
      // The map has the wings of the Louvre by their ground floor.
      if (palace[3] === LOUVRE && high < 15 && area > 300) b.top[i] = 215;
      // Its pavilions reach to the point of the belfry there.
      if (palace[3] === CITY_HALL && high > 30) {
        b.top[i] = 275;
        b.roof[i] = Shape.mansard;
        b.roofHeight[i] = 85;
      }
      b.kind[i] =
        (palace[3] === HALL ? Kind.hall : Kind.palace) + (b.roof[i] || high < 15 ? UNDER_ROOF : 0);
      b.material[i] = FLOODED;
      edges.fill(OPEN, from, at);
      b.colour[i] = STONES[1]!;
      continue;
    }
    // What the map calls a shed and is as high as houses are a whole block on the avenue Kléber: it gets their front.
    if (high < 3.6 || area < 25 || (kind === Building.shed && high < 8)) {
      b.colour[i] = pickOf(PLASTERS, own(2));
      continue;
    }
    if (kind === Building.civic) {
      b.kind[i] = Kind.palace + UNDER_ROOF;
      b.material[i] = 0;
      edges.fill(OPEN, from, at);
      b.colour[i] = pickOf(STONES, own(2));
      continue;
    }
    if (high > 38) {
      b.kind[i] = high > 80 ? SPIRE : own(3) < 0.5 ? FLATS : OFFICE;
      b.material[i] = own(4) < 0.6 ? CONCRETE : CLADDING;
      b.colour[i] = pickOf(PLASTERS, own(2));
      continue;
    }
    const roll = own(3);
    const style =
      high < 13 ? Kind.plain : roll < 0.76 ? Kind.stone : roll < 0.94 ? Kind.plain : Kind.wide;
    b.kind[i] = style + (high < 11.5 || b.roof[i] ? UNDER_ROOF : 0);
    b.material[i] = style === Kind.stone && roll > 0.7 ? BRICK : 0;
    b.colour[i] = pickOf(style === Kind.plain ? PLASTERS : STONES, own(2));

    // Which walls look at a street: shops there, one door, and the roof falls that way.
    let [front, most, best] = [-1, 0, 0];
    for (let k = 0; k < size; k++) {
      const n = (k + 1) % size;
      const [ax, az] = [outline[k * 2]! / UNIT, outline[k * 2 + 1]! / UNIT];
      const [dx, dz] = [outline[n * 2]! / UNIT - ax, outline[n * 2 + 1]! / UNIT - az];
      const long = Math.hypot(dx, dz);
      if (long < 2.5) continue;
      const street = near(ax + dx / 2, az + dz / 2, dz / long, -dx / long);
      if (!street) continue;
      edges[from + k] = OPEN;
      if (street < 1) continue;
      if (street === 2 || own(5) < 0.3) edges[from + k]! |= CityWall.shops;
      if (street > best || (street === best && long > most))
        [front, most, best] = [k, long, street];
    }
    if (front < 0) continue;
    edges[from + front]! |= CityWall.front;
    const n = (front + 1) % size;
    const [ax, az] = [outline[front * 2]! / UNIT, outline[front * 2 + 1]! / UNIT];
    const [ux, uz] = [
      (outline[n * 2]! / UNIT - ax) / most,
      (outline[n * 2 + 1]! / UNIT - az) / most,
    ];
    const [nx, nz] = [uz, -ux];
    let [deep, wide] = [0, 0];
    for (let k = 0; k < size; k++) {
      const [x, z] = [outline[k * 2]! / UNIT - ax, outline[k * 2 + 1]! / UNIT - az];
      deep = Math.max(deep, -(x * nx + z * nz));
      wide = Math.max(wide, Math.abs(x * ux + z * uz));
    }
    const top = b.ground[i]! + b.top[i]!;
    const plain = b.rings[i] === 1 && size <= 12 && area > 0.72 * deep * wide;
    if (plain && deep > 6 && deep < 26 && high > 11 && style !== Kind.wide) {
      b.kind[i] = style + UNDER_ROOF;
      b.roof[i] = Shape.mansard;
      b.roofHeight[i] = Math.round(10 * Math.min(4.6, 2.4 + deep * 0.14));
      b.roofTurn[i] = bearing(nx, nz);
      dormers(things, b.roofHeight[i]!, top, [ax, az], [ux, uz], most, style);
    }
    if (high < 11) continue;
    // Walls with a row of clay pots, at one end or both; fewer in side streets: every one costs memory.
    for (const end of best < 2 ? (own(6) < 0.5 ? [] : [0]) : own(6) < 0.6 ? [0] : [0, 1]) {
      const along = end ? most - 0.45 : 0.45;
      const inward = Math.min(deep * 0.42, 6);
      const [x, z] = [ax + ux * along - nx * inward, az + uz * along - nz * inward];
      const long = Math.min(2.6, deep * 0.25);
      box(things, CityThing.wall, [x, z], [ux, uz], 0.55, long, top - 22, top + 13, WHITE);
      if (best === 2)
        box(things, CityThing.wall, [x, z], [ux, uz], 0.24, long - 0.4, top + 13, top + 17, CLAY);
    }
  }
  metro(tile, x0, z0);
  return { ...tile, buildings: { ...b, edges }, things };
};

type Pair = readonly [number, number];
/** A box `wide` along `u` and `deep` across it. */
export function box(
  things: Thing[],
  kind: number,
  [x, z]: Pair,
  [ux, uz]: Pair,
  wide: number,
  deep: number,
  low: number,
  high: number,
  colour: number,
  more: Partial<Thing> = {},
): void {
  const point = (a: number, c: number): Pair => [
    Math.round((x + ux * a + uz * c) * UNIT),
    Math.round((z + uz * a - ux * c) * UNIT),
  ];
  const [w, d] = [wide / 2, deep / 2];
  things.push({
    kind,
    // Clockwise seen from above, the front first.
    rings: [[...point(-w, d), ...point(w, d), ...point(w, -d), ...point(-w, -d)]],
    low: Math.round(low),
    high: Math.round(high),
    shape: Shape.flat,
    roofHeight: 0,
    mid: point(0, 0),
    colour,
    ...more,
  });
}

/** Windows in the steep part of the roof. */
function dormers(
  things: Thing[],
  rise: number,
  top: number,
  [ax, az]: Pair,
  [ux, uz]: Pair,
  long: number,
  style: number,
): void {
  const many = Math.min(4, Math.floor(long / (style === Kind.stone ? 3.4 : 4.2)));
  const foot = top - rise;
  for (let k = 0; k < many; k++) {
    const along = ((k + 0.5) * long) / many;
    const [x, z] = [ax + ux * along - uz * 1, az + uz * along + ux * 1];
    box(things, CityThing.dormer, [x, z], [ux, uz], 1.25, 1.5, foot + 1, foot + 23, WHITE, {
      shape: Shape.gabled,
      roofHeight: 4,
    });
  }
}
