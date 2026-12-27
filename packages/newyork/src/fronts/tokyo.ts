import { CityThing, CityWall } from "@vektor/engine";
import { cornerOf, type Tile, UNIT } from "../tile";
import type { Thing } from "../things";
import type { Dress } from "./index";
import { isFlat, isLeftOut, isOverhead } from "./tokyo-overhead";

/** Kinds of city_town.wgsl, and the two of apps/greenwave/src/cities/tokyo/fronts.wgsl. */
const HOME = 64;
const OFFICE = 72;
const SPIRE = 73;
const HALL = 75;
const TENANTS = 84;
const FLATS = 85;
/** Kinds of road: motorway, and the last one that has names. */
const MOTORWAY = 1;
const STREET = 6;
const PLASTER = 0;
const CONCRETE = 4;
const METAL = 5;
const CLADDING = 7;

const rgb = (hex: number): number =>
  ((hex >> 19) << 11) | (((hex >> 10) & 63) << 5) | ((hex >> 3) & 31) || 1;
/** Tiles: white, cream, greys, browns, a dark one now and then. */
const TILES = [
  0xe6e4de, 0xdcd6c8, 0xd0cbbf, 0xc4c2bc, 0xb4b1ab, 0xe0ddd6, 0xa89a88, 0x8d7460, 0x7a5a48,
  0x9c9ea0, 0x6d6f73, 0x494b50, 0xcdbda4, 0xd8d8d6, 0x8a4b3a, 0x33363b,
].map(rgb);
const HOMES = [0xe2ddd0, 0xd4cbb8, 0xcfcfcb, 0xb8a58c, 0x9a8f82, 0xe9e7e1, 0x8c8c8a].map(rgb);
/** Grey concrete, and the green paint against the rain. */
const ROOFS = [0x8f918f, 0xa3a5a2, 0x7d807f, 0x6f8f7c, 0x7a9a86, 0x96a39a].map(rgb);
const HOME_ROOFS = [0x3b3f45, 0x4a4643, 0x565b60, 0x5a3f36].map(rgb);

/** 0 to 1, by the building's first corner: every load, and every level, the same. */
export function chance(x: number, z: number, salt: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(salt, 69069)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const key = (x: number, z: number): number => (x >> 8) * 4096 + (z >> 8);
/** The streets of a tile by squares of 32 m, to ask which walls face one. */
export function facing({ sizes, points, kind, level, width }: Tile["roads"]) {
  const cells = new Map<number, number[]>();
  let at = 0;
  sizes.forEach((size, r) => {
    if (kind[r]! > MOTORWAY && kind[r]! <= STREET && level[r] === 0)
      for (let k = at; k < at + size - 1; k++) {
        const [ax, az, bx, bz] = [0, 1, 2, 3].map((i) => points[k * 2 + i]!) as [
          number,
          number,
          number,
          number,
        ];
        const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 128) || 1;
        for (let s = 0; s <= steps; s++) {
          const [x, z] = [ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps];
          const id = key(x, z);
          const list = cells.get(id) ?? [];
          if (list.length === 0) cells.set(id, list);
          list.push(x, z, width[r]! * 2, kind[r]!);
        }
      }
    at += size;
  });
  /** The least kind of a street within `more` metres of its kerb, 99 without. */
  return (x: number, z: number, more: number): number => {
    let best = 99;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const list = cells.get(key(x + i * 256, z + j * 256));
        if (!list) continue;
        for (let k = 0; k < list.length; k += 4) {
          const reach = list[k + 2]! / 2 + more * UNIT + 40;
          if (list[k + 3]! < best && Math.hypot(list[k]! - x, list[k + 1]! - z) < reach)
            best = list[k + 3]!;
        }
      }
    return best;
  };
}

/** The hut of stairs and lift, a tank on legs, machines: what a roof there carries. */
export function roofed(
  things: Thing[],
  at: { x: number; z: number; ux: number; uz: number; long: number; deep: number },
  top: number,
  r: number,
): void {
  const { x, z, ux, uz, long, deep } = at;
  const box = (
    kind: number,
    u: number,
    v: number,
    w: number,
    d: number,
    low: number,
    high: number,
    colour?: number,
  ): void => {
    const p = (a: number, b: number): [number, number] => [
      Math.round(x + ux * (u + a * w) - uz * (v + b * d)),
      Math.round(z + uz * (u + a * w) + ux * (v + b * d)),
    ];
    const ring = [p(-0.5, -0.5), p(0.5, -0.5), p(0.5, 0.5), p(-0.5, 0.5)].flat();
    things.push({
      kind,
      shape: 0,
      rings: [ring],
      low: top + low,
      high: top + high,
      roofHeight: 0,
      mid: [Math.round(x), Math.round(z)],
      ...(colour !== undefined && { colour }),
    });
  };
  const [w, d] = [Math.min(long * 0.42, 5.5 * UNIT), Math.min(deep * 0.42, 5 * UNIT)];
  const side = r > 0.5 ? 1 : -1;
  box(CityThing.bulkhead, side * long * 0.22, 0, w, d, 0, 30 + Math.round(r * 14));
  if (long > 9 * UNIT)
    box(CityThing.unit, -side * long * 0.24, deep * 0.12, 2.4 * UNIT, 1.4 * UNIT, 4, 18);
}

export const dress: Dress = (tile, column, row) => {
  const { buildings, roads } = tile;
  const [x0, z0] = cornerOf(column, row);
  const {
    rings,
    sizes,
    points,
    top,
    base,
    ground,
    kind,
    roof,
    roofHeight,
    colour,
    roofColour,
    material,
    floors,
    mark,
  } = buildings;
  const edges = new Uint8Array(points.length / 2);
  const things: Thing[] = [];
  const street = facing(roads);
  let ring = 0;
  let at = 0;
  for (let b = 0; b < rings.length; b++) {
    const first = at;
    const size = sizes[ring]!;
    for (let r = rings[b]!; r > 0; r--) at += sizes[ring++]!;
    if (mark[b]) continue;
    // Its area, its longest side, its middle.
    let [area, longest, lx, lz, cx, cz] = [0, 0, 1, 0, 0, 0];
    let [near, frontage] = [99, 0];
    for (let k = 0; k < size; k++) {
      const [i, j] = [(first + k) * 2, (first + ((k + 1) % size)) * 2];
      const [ax, az, bx, bz] = [points[i]!, points[i + 1]!, points[j]!, points[j + 1]!];
      area += (ax * bz - bx * az) / 2;
      cx += ax / size;
      cz += az / size;
      const long = Math.hypot(bx - ax, bz - az);
      if (long > longest) [longest, lx, lz] = [long, (bx - ax) / long, (bz - az) / long];
      if (long < 2.4 * UNIT) continue;
      // Out of the wall, as `addWalls` has it.
      const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
      const found = street((ax + bx) / 2 + nx * 40, (az + bz) / 2 + nz * 40, 5);
      if (found < 99) {
        edges[first + k] = CityWall.shops;
        near = Math.min(near, found);
        frontage += long;
      }
    }
    area = Math.abs(area) / UNIT ** 2;
    const seed = (salt: number): number =>
      chance(x0 * UNIT + points[first * 2]!, z0 * UNIT + points[first * 2 + 1]!, salt);
    const main = near <= 5;
    const known = floors[b]! > 0;
    // Nobody measured four of five there: along the avenues they are of eight or ten storeys, each different from the next.
    if (
      main &&
      !known &&
      base[b] === 0 &&
      top[b]! > 60 &&
      top[b]! < 260 &&
      area > 45 &&
      area < 1500
    )
      top[b] = Math.round(
        Math.min(420, Math.max(top[b]! * 0.8, 170 + 200 * seed(1) + (seed(2) > 0.8 ? 70 : 0))),
      );
    const high = top[b]! / 10;
    const pick = seed(3);
    let own: number;
    if (kind[b] === 6 && area > 700) own = HALL;
    else if (high < 10 && area < 190) own = HOME;
    else if (high > 62)
      own = pick < (x0 + points[first * 2]! / UNIT > 1900 ? 0.5 : 0.16) ? FLATS : SPIRE;
    else if (area > 1300 || kind[b] === 7) own = pick < 0.25 && kind[b] !== 7 ? FLATS : OFFICE;
    else if (main) own = pick < 0.72 ? TENANTS : pick < 0.86 ? OFFICE : FLATS;
    else own = pick < 0.24 ? TENANTS : FLATS;
    kind[b] = own;
    const paint = own === HOME ? HOMES : TILES;
    colour[b] =
      own === SPIRE
        ? rgb([0x6d8794, 0x8296a0, 0x5d6d78, 0x9aa7ad][Math.floor(seed(4) * 4)]!)
        : paint[Math.floor(seed(4) * paint.length)]!;
    roofColour[b] = (own === HOME ? HOME_ROOFS : ROOFS)[
      Math.floor(seed(5) * (own === HOME ? 4 : 6))
    ]!;
    material[b] =
      own === HALL
        ? METAL
        : own === OFFICE
          ? seed(6) > 0.5
            ? CLADDING
            : CONCRETE
          : own === HOME && seed(6) > 0.6
            ? CLADDING
            : PLASTER;
    if (own === HOME && rings[b] === 1 && area > 30 && size <= 6) {
      roof[b] = seed(7) < 0.45 ? 1 : seed(7) < 0.75 ? 2 : 0;
      roofHeight[b] = roof[b] ? 16 : 0;
    } else {
      roof[b] = 0;
      roofHeight[b] = 0;
    }
    if (own !== HOME && own !== HALL && area > 45 && base[b] === 0 && frontage > 0)
      roofed(
        things,
        { x: cx, z: cz, ux: lx, uz: lz, long: longest, deep: (area * UNIT ** 2) / longest },
        ground[b]! + top[b]!,
        seed(8),
      );
  }
  buildings.edges = edges;

  let p = 0;
  roads.sizes.forEach((size, r) => {
    let hidden = false;
    for (let k = p; k < p + size; k++) {
      const [x, z] = [x0 + roads.points[k * 2]! / UNIT, z0 + roads.points[k * 2 + 1]! / UNIT];
      const [road, height] = [roads.kind[r]!, roads.height[k]!];
      hidden ||=
        isOverhead(road, height, x, z) ||
        isFlat(road, height, x, z) ||
        isLeftOut(road, height, x, z);
    }
    if (hidden) roads.bridge[r] = 255;
    p += size;
  });
  return { ...tile, things: [...(tile.things ?? []), ...things] };
};
