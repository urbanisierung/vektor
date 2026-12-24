/** Where trees stand, and what colour their leaves are: pure functions of the sim's tables. */
import { Area, UNIT } from "@vektor/newyork";
import {
  Building,
  CHUNK,
  COVER_SIDE,
  PLOT,
  Road,
  ROAD_WIDTHS,
  WORLD,
  Zone,
} from "@vektor/wayleave-wasm";
import { makeTile } from "../city/tile";

/** Order of the things of the crowd in `trees.ts`. */
export const Thing = { wood: 0, filler: 1, lone: 2, pine: 3, pineFiller: 4 } as const;

/** Side of a patch, metres, and how many a side of the world. */
export const PATCH = 512;
export const PATCHES = (2 * WORLD) / PATCH;

export interface Ground {
  /** `City.cover()`. */
  cover: Uint8Array;
  height(x: number, z: number): number;
}

const CELL = 2;
const SIDE = PATCH / CELL;
/** Bits of the mask. */
const LOT = 1;
const HOUSE = 2;
const ROAD = 4;
const VERGE = 8;
/** Scratch: what is taken in the patch at hand. */
const mask = new Uint8Array(SIDE * SIDE);

/** 0..1 from two whole numbers, the same every time. */
export function hash(a: number, b: number, salt: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ salt ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 8) / 0x1000000;
}

const ease = (t: number) => t * t * (3 - 2 * t);

function noise(x: number, z: number, size: number, salt: number): number {
  const u = x / size;
  const v = z / size;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const a = ease(u - i);
  const b = ease(v - j);
  const top = hash(i, j, salt) * (1 - a) + hash(i + 1, j, salt) * a;
  const bottom = hash(i, j + 1, salt) * (1 - a) + hash(i + 1, j + 1, salt) * a;
  return top * (1 - b) + bottom * b;
}

function coverAt(cover: Uint8Array, x: number, z: number): number {
  const i = Math.min(COVER_SIDE - 1, Math.max(0, Math.round((x + WORLD) / 4)));
  const j = Math.min(COVER_SIDE - 1, Math.max(0, Math.round((z + WORLD) / 4)));
  return cover[j * COVER_SIDE + i]!;
}

/** Marks the cells within `half` of a piece of road; coordinates from the patch's corner. */
function stroke(ax: number, az: number, bx: number, bz: number, half: number, bit: number): void {
  const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - half) / CELL));
  const i1 = Math.min(SIDE - 1, Math.floor((Math.max(ax, bx) + half) / CELL));
  const j0 = Math.max(0, Math.floor((Math.min(az, bz) - half) / CELL));
  const j1 = Math.min(SIDE - 1, Math.floor((Math.max(az, bz) + half) / CELL));
  const [dx, dz] = [bx - ax, bz - az];
  const square = dx * dx + dz * dz || 1;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) * CELL - ax;
      const z = (j + 0.5) * CELL - az;
      const t = Math.min(1, Math.max(0, (x * dx + z * dz) / square));
      if (Math.hypot(x - dx * t, z - dz * t) <= half) mask[j * SIDE + i]! |= bit;
    }
  }
}

/** Marks a rectangle: middle, the unit way across it, halves across and along; from the patch's corner. */
function rect(
  x: number,
  z: number,
  ux: number,
  uz: number,
  across: number,
  along: number,
  bit: number,
): void {
  const r = Math.hypot(across, along);
  const i0 = Math.max(0, Math.floor((x - r) / CELL));
  const i1 = Math.min(SIDE - 1, Math.floor((x + r) / CELL));
  const j0 = Math.max(0, Math.floor((z - r) / CELL));
  const j1 = Math.min(SIDE - 1, Math.floor((z + r) / CELL));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * CELL - x;
      const dz = (j + 0.5) * CELL - z;
      if (Math.abs(dx * ux + dz * uz) <= across && Math.abs(dz * ux - dx * uz) <= along) {
        mask[j * SIDE + i]! |= bit;
      }
    }
  }
}

/**
 * The crowd's records of one patch. `roads`: all of them; `buildings`: of the patch and the chunks around it.
 * `lean`: fewer and larger.
 */
export function growPatch(
  column: number,
  row: number,
  ground: Ground,
  roads: Uint32Array<ArrayBuffer>,
  buildings: Uint32Array<ArrayBuffer>,
  lean: boolean,
): Float32Array<ArrayBuffer> {
  const x0 = column * PATCH - WORLD;
  const z0 = row * PATCH - WORLD;
  const values: number[] = [];
  const things: number[] = [];
  const { cover } = ground;
  mask.fill(0);

  /** Plants unless outside the patch, wet, or on something in `not`. */
  const plant = (x: number, z: number, thing: number, size: number, not: number): void => {
    const i = Math.floor((x - x0) / CELL);
    const j = Math.floor((z - z0) / CELL);
    if (i < 0 || j < 0 || i >= SIDE || j >= SIDE || mask[j * SIDE + i]! & not) return;
    if (coverAt(cover, x, z) === Area.water || coverAt(cover, x + 3, z + 3) === Area.water) return;
    const [u, v] = [Math.round(x * 8), Math.round(z * 8)];
    // Land lies at least this high over the water, see `city/land.ts`.
    const y = Math.max(ground.height(x, z), 0.4) - 0.2;
    values.push(x, y, z, hash(u, v, 5), hash(u, v, 6) * Math.PI * 2, size, 0, 0);
    things.push(thing);
  };

  const f = new Float32Array(roads.buffer, roads.byteOffset, roads.length);
  /** Avenues, to plant along once everything is marked. */
  const avenues: number[][] = [];
  for (let at = 0; at < roads.length; at += Road.words) {
    const kind = roads[at + Road.kind]! & 0xff;
    const half = ROAD_WIDTHS[kind]! / 2;
    const c = f.subarray(at + Road.curveF, at + Road.curveF + 6);
    const low = Math.min(c[0]!, c[2]!, c[4]!);
    const high = Math.max(c[0]!, c[2]!, c[4]!);
    const north = Math.min(c[1]!, c[3]!, c[5]!);
    const south = Math.max(c[1]!, c[3]!, c[5]!);
    if (high < x0 - 16 || low > x0 + PATCH + 16) continue;
    if (south < z0 - 16 || north > z0 + PATCH + 16) continue;
    const parts = Math.max(1, Math.ceil(f[at + Road.lengthF]! / 8));
    const line = [c[0]!, c[1]!];
    for (let k = 1; k <= parts; k++) {
      const t = k / parts;
      const s = 1 - t;
      const x = s * s * c[0]! + 2 * s * t * c[2]! + t * t * c[4]!;
      const z = s * s * c[1]! + 2 * s * t * c[3]! + t * t * c[5]!;
      const [ax, az] = [line[line.length - 2]! - x0, line[line.length - 1]! - z0];
      stroke(ax, az, x - x0, z - z0, half + 0.3, ROAD);
      stroke(ax, az, x - x0, z - z0, half + 4, VERGE);
      line.push(x, z);
    }
    if (kind === 1) avenues.push(line);
  }

  const g = new Float32Array(buildings.buffer, buildings.byteOffset, buildings.length);
  for (let at = 0; at < buildings.length; at += Building.words) {
    const size = buildings[at + Building.size]!;
    const [bx, bz] = [g[at + Building.backF]!, g[at + Building.backF + 1]!];
    const x = g[at + Building.xF]! - x0;
    const z = g[at + Building.zF]! - z0;
    rect(x, z, -bz, bx, ((size & 0xff) * PLOT) / 2 + 2, (((size >> 8) & 0xff) * PLOT) / 2 + 2, LOT);
  }

  // The houses and the small parks' trees as `city/tile.ts` sets them out.
  const tileX = Math.floor((x0 + WORLD) / 1024);
  const tileZ = Math.floor((z0 + WORLD) / 1024);
  const [ox, oz] = [tileX * 1024 - WORLD, tileZ * 1024 - WORLD];
  const tile = makeTile({
    id: 0,
    column: tileX,
    row: tileZ,
    roads: new Uint32Array(0),
    buildings,
  });
  const { points } = tile.buildings;
  for (let at = 0; at < points.length; at += 8) {
    const px = (k: number) => ox + points[at + k * 2]! / UNIT - x0;
    const pz = (k: number) => oz + points[at + k * 2 + 1]! / UNIT - z0;
    const [ex, ez] = [px(3) - px(0), pz(3) - pz(0)];
    const wide = Math.hypot(ex, ez) || 1;
    const deep = Math.hypot(px(1) - px(0), pz(1) - pz(0));
    const [cx, cz] = [(px(0) + px(2)) / 2, (pz(0) + pz(2)) / 2];
    rect(cx, cz, ex / wide, ez / wide, wide / 2 + 0.3, deep / 2 + 0.3, HOUSE);
  }
  for (let i = 0; i < tile.trees.length; i += 2) {
    const x = ox + tile.trees[i]! / UNIT;
    const z = oz + tile.trees[i + 1]! / UNIT;
    plant(x, z, Thing.lone, 0.75 + 0.3 * hash(Math.round(x), Math.round(z), 21), ROAD);
  }

  // Gardens behind the houses.
  for (let at = 0; at < buildings.length; at += Building.words) {
    const size = buildings[at + Building.size]!;
    const zone = size >>> 24;
    if ((size >> 16) & 0xff || (zone !== Zone.houses && zone !== Zone.flats)) continue;
    if (g[at + Building.builtF]! < 1) continue;
    const [wide, deep] = [(size & 0xff) * PLOT, ((size >> 8) & 0xff) * PLOT];
    const [bx, bz] = [g[at + Building.backF]!, g[at + Building.backF + 1]!];
    const near = Math.max(-deep / 2 + (zone === Zone.houses ? 17 : 19), 0);
    const far = deep / 2 - 1.5;
    if (far < near) continue;
    const id = buildings[at + Building.id]!;
    for (let k = 0; k < 4; k++) {
      if (hash(id, k, 22) > 0.6) continue;
      const across = (hash(id, k, 23) - 0.5) * (wide - 3);
      const along = near + hash(id, k, 24) * (far - near);
      const x = g[at + Building.xF]! - bz * across + bx * along;
      const z = g[at + Building.zF]! + bx * across + bz * along;
      plant(x, z, Thing.lone, 0.4 + 0.35 * hash(id, k, 25), ROAD | HOUSE);
    }
  }

  // Avenue trees: both sides, evenly.
  const apart = lean ? 20 : 13;
  for (const line of avenues) {
    let next = apart / 2;
    for (let k = 2; k < line.length; k += 2) {
      const [ax, az, bx, bz] = [line[k - 2]!, line[k - 1]!, line[k]!, line[k + 1]!];
      const length = Math.hypot(bx - ax, bz - az);
      if (length === 0) continue;
      const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
      for (; next < length; next += apart) {
        for (const side of [-10.4, 10.4]) {
          const x = ax + dx * next - dz * side;
          const z = az + dz * next + dx * side;
          const size = 0.72 + 0.14 * hash(Math.round(x), Math.round(z), 26);
          plant(x, z, Thing.lone, size, ROAD | HOUSE);
        }
      }
      next -= length;
    }
  }

  // Woods: a jittered grid of the world, its edge made ragged by looking up the cover off the spot.
  const step = lean ? 11 : 8.5;
  const swell = lean ? 1.3 : 1.05;
  for (let j = Math.ceil(z0 / step); j * step < z0 + PATCH; j++) {
    for (let i = Math.ceil(x0 / step); i * step < x0 + PATCH; i++) {
      const x = (i + 0.85 * (hash(i, j, 8) - 0.5)) * step;
      const z = (j + 0.85 * (hash(i, j, 9) - 0.5)) * step;
      const u = x + 36 * (noise(x, z, 37, 31) - 0.5);
      const v = z + 36 * (noise(x, z, 37, 32) - 0.5);
      const here = coverAt(cover, u, v);
      const around =
        +(coverAt(cover, u - 18, v) === Area.wood) +
        +(coverAt(cover, u + 18, v) === Area.wood) +
        +(coverAt(cover, u, v - 18) === Area.wood) +
        +(coverAt(cover, u, v + 18) === Area.wood);
      // Stands of conifers, a few of them among the others, too.
      const pine = hash(i, j, 14) < (noise(x, z, 230, 33) > 0.64 ? 0.85 : 0.04);
      const core = hash(i, j, 15) < 0.4;
      const thing = pine
        ? core
          ? Thing.pine
          : Thing.pineFiller
        : core
          ? Thing.wood
          : Thing.filler;
      // Whole stands grow taller than others.
      const size = swell * (0.75 + 0.5 * hash(i, j, 7) + 0.45 * noise(x, z, 90, 34));
      if (here === Area.wood) {
        // Glades.
        if (noise(x, z, 55, 35) < 0.1) continue;
        if (around < 4 && hash(i, j, 11) < 0.2) continue;
        plant(x, z, thing, around < 4 ? size * 0.75 : size, LOT | VERGE);
      } else if (here === Area.grass && around > 0 && hash(i, j, 11) < 0.16) {
        // Young growth before the edge.
        plant(x, z, Thing.lone, 0.3 + 0.3 * hash(i, j, 12), LOT | VERGE);
      }
    }
  }

  // Meadows: single trees and small clumps.
  const wide = lean ? 56 : 44;
  for (let j = Math.ceil(z0 / wide - 0.5); j * wide < z0 + PATCH + wide; j++) {
    for (let i = Math.ceil(x0 / wide - 0.5); i * wide < x0 + PATCH + wide; i++) {
      // More of them in some parts of the land than in others.
      const x = (i + hash(i, j, 41) - 0.5) * wide;
      const z = (j + hash(i, j, 42) - 0.5) * wide;
      if (hash(i, j, 43) > 0.09 + 0.7 * noise(x, z, 300, 36) ** 2) continue;
      const count = hash(i, j, 44) < 0.55 ? 1 : 3 + Math.floor(hash(i, j, 45) * 5);
      for (let k = 0; k < count; k++) {
        const a = k * 2.4 + hash(i, j, 46) * 6;
        const r = k === 0 ? 0 : 4 + 3.2 * Math.sqrt(k) * (0.6 + hash(i + k, j, 47));
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (coverAt(cover, px, pz) !== Area.grass) continue;
        const size = count === 1 ? 0.8 + 0.6 * hash(i, j, 48) : 0.5 + 0.55 * hash(i + k, j, 48);
        plant(px, pz, Thing.lone, size, LOT | VERGE);
      }
    }
  }

  const data = new Float32Array(values);
  const bits = new Uint32Array(data.buffer);
  for (let i = 0; i < things.length; i++) bits[i * 8 + 7] = ((things[i]! << 16) | (1 << 24)) >>> 0;
  return data;
}

/** Sum of the sim's versions over a patch and the chunks around it: rises when the patch must be grown anew. */
export function versionOf(versions: Uint32Array, id: number): number {
  const per = PATCH / CHUNK;
  const chunks = (2 * WORLD) / CHUNK;
  const column = (id % PATCHES) * per;
  const row = Math.floor(id / PATCHES) * per;
  let sum = 0;
  for (let j = Math.max(0, row - 1); j <= Math.min(chunks - 1, row + per); j++) {
    for (let i = Math.max(0, column - 1); i <= Math.min(chunks - 1, column + per); i++) {
      sum += versions[j * chunks + i]!;
    }
  }
  return sum;
}

type Colour = readonly [number, number, number];

/** Leaves of eight kinds of tree at days of the year (0 is the first of April), sRGB. */
const YEAR: readonly (readonly [number, readonly Colour[]])[] = [
  [0, rows(0x6d6a48, 0x74704e, 0x5f6340, 0x7a7452, 0x676548, 0x6f7a45, 0x5b5e44, 0x777050)],
  [30, rows(0x6f9a2c, 0x84ab36, 0x5c8a2a, 0x93b23e, 0x749f30, 0x66942f, 0x50782c, 0x88a93a)],
  [80, rows(0x45701f, 0x527c24, 0x38621f, 0x5d8229, 0x486f24, 0x40691e, 0x33571f, 0x54782a)],
  [150, rows(0x456220, 0x556e24, 0x375620, 0x66762a, 0x485f24, 0x435c1f, 0x324e20, 0x5c6c2a)],
  [195, rows(0xb08a20, 0xc4761c, 0x586a24, 0xd0a428, 0xa8481c, 0x8c7a26, 0x44582a, 0xb86420)],
  [225, rows(0x8a5a22, 0x9c5a1e, 0x6e5a2a, 0xb07e24, 0x7c3818, 0x7a5a28, 0x4e4c2c, 0x8e4e20)],
  [262, rows(0x5c4f43, 0x635649, 0x54483c, 0x6a5b4a, 0x58453a, 0x605246, 0x4b4638, 0x665240)],
  [345, rows(0x5c4f43, 0x635649, 0x54483c, 0x6a5b4a, 0x58453a, 0x605246, 0x4b4638, 0x665240)],
  [360, rows(0x6d6a48, 0x74704e, 0x5f6340, 0x7a7452, 0x676548, 0x6f7a45, 0x5b5e44, 0x777050)],
];

function rows(...colours: number[]): Colour[] {
  return colours.map((c) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]);
}

export function leafTints(yearDay: number): Colour[] {
  const next = Math.max(
    1,
    YEAR.findIndex(([day]) => day >= yearDay),
  );
  const [from, a] = YEAR[next - 1]!;
  const [to, b] = YEAR[next]!;
  const t = Math.min(1, Math.max(0, (yearDay - from) / (to - from)));
  return a.map((c, i) => [
    c[0] + (b[i]![0] - c[0]) * t,
    c[1] + (b[i]![1] - c[1]) * t,
    c[2] + (b[i]![2] - c[2]) * t,
  ]);
}
