/** Where trees stand, and what colour their leaves are: pure functions of the sim's tables. */
import { Area } from "@vektor/newyork";
import {
  Building,
  CHUNK,
  COVER_SIDE,
  Form,
  LaidRoad,
  PLOT,
  ROAD_WIDTHS,
  WORLD,
} from "@vektor/wayleave-wasm";
import { TREE, Tree } from "../city/order";
import { MID_FOOT, TALL } from "./trees_shapes";

/** Kinds of broad-leaved tree; each has its own colours through the year. */
export const Kind = { oak: 0, maple: 1, lime: 2, birch: 3, poplar: 4, fruit: 5 } as const;

/**
 * Order of the things of the crowd in `trees.ts`. The first six stand alone and are numbered as `Kind`; a
 * wood's trees either carry it far off, or fill it near by.
 */
export const Thing = {
  ...Kind,
  bush: 6,
  pine: 7,
  woodOak: 8,
  woodLime: 9,
  woodBirch: 10,
  fillOak: 11,
  fillLime: 12,
  fillBirch: 13,
  woodPine: 14,
  fillPine: 15,
} as const;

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

/** Which kinds, and the share of each up to that one. */
type Mix = readonly (readonly [number, number])[];
const GARDEN: Mix = [
  [Thing.oak, 0.2],
  [Thing.lime, 0.4],
  [Thing.birch, 0.62],
  [Thing.maple, 0.76],
  [Thing.fruit, 0.97],
  [Thing.poplar, 1],
];
const AVENUE: Mix = [
  [Thing.lime, 0.55],
  [Thing.maple, 0.8],
  [Thing.oak, 0.9],
  [Thing.poplar, 1],
];
const MEADOW: Mix = [
  [Thing.oak, 0.45],
  [Thing.lime, 0.62],
  [Thing.birch, 0.8],
  [Thing.maple, 0.88],
  [Thing.poplar, 1],
];
const pick = (u: number, mix: Mix): number => (mix.find(([, upto]) => u < upto) ?? mix[0]!)[0];

/**
 * The crowd's records of one patch. `roads`: all of them; `buildings`: of the patch and the chunks around it.
 * `given`: trees the town asks for, `TREE` numbers each. `lean`: fewer and larger.
 */
export function growPatch(
  column: number,
  row: number,
  ground: Ground,
  roads: Uint32Array<ArrayBuffer>,
  buildings: Uint32Array<ArrayBuffer>,
  given: Float32Array,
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
  for (let at = 0; at < roads.length; at += LaidRoad.words) {
    const kind = roads[at + LaidRoad.look]! & 0xff;
    const half = ROAD_WIDTHS[kind]! / 2;
    const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
    const low = Math.min(c[0]!, c[2]!, c[4]!);
    const high = Math.max(c[0]!, c[2]!, c[4]!);
    const north = Math.min(c[1]!, c[3]!, c[5]!);
    const south = Math.max(c[1]!, c[3]!, c[5]!);
    if (((roads[at + LaidRoad.look]! >> 8) & 0xff) !== Form.ground) continue;
    if (high < x0 - 16 || low > x0 + PATCH + 16) continue;
    if (south < z0 - 16 || north > z0 + PATCH + 16) continue;
    const parts = Math.max(1, Math.ceil(f[at + LaidRoad.lengthF]! / 8));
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

  // Gardens, courts and parks, as the town has set them out.
  for (let at = 0; at < given.length; at += TREE) {
    const [x, y, z, kind, tall, turn] = given.subarray(at, at + TREE);
    if (x! < x0 || z! < z0 || x! >= x0 + PATCH || z! >= z0 + PATCH) continue;
    const u = hash(Math.round(x! * 8), Math.round(z! * 8), 17);
    let thing: number;
    if (kind === Tree.conifer) thing = Thing.pine;
    else if (kind === Tree.fruit) thing = Thing.fruit;
    else if (kind === Tree.bush) thing = Thing.bush;
    else if (kind === Tree.court)
      thing = u < 0.5 ? Thing.lime : u < 0.75 ? Thing.maple : Thing.birch;
    else thing = pick(u, GARDEN);
    let size = tall! / TALL;
    let foot = y! - 0.1;
    if (thing === Thing.bush) {
      size = tall! / (TALL - MID_FOOT);
      foot -= MID_FOOT * size;
    }
    values.push(x!, foot, z!, turn!, turn! * Math.PI * 14, size, 0, 0);
    things.push(thing);
  }

  // Avenue trees: both sides, evenly.
  const apart = lean ? 20 : 13;
  for (const line of avenues) {
    let next = apart / 2;
    // One kind along a whole street.
    const kind = pick(hash(Math.round(line[0]!), Math.round(line[1]!), 27), AVENUE);
    for (let k = 2; k < line.length; k += 2) {
      const [ax, az, bx, bz] = [line[k - 2]!, line[k - 1]!, line[k]!, line[k + 1]!];
      const length = Math.hypot(bx - ax, bz - az);
      if (length === 0) continue;
      const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
      for (; next < length; next += apart) {
        for (const side of [-10.4, 10.4]) {
          const x = ax + dx * next - dz * side;
          const z = az + dz * next + dx * side;
          const size = 0.78 + 0.3 * hash(Math.round(x), Math.round(z), 26);
          plant(x, z, kind, size, ROAD);
        }
      }
      next -= length;
    }
  }

  // Woods: a jittered grid of the world, its edge made ragged by looking up the cover off the spot.
  const step = lean ? 11 : 8.5;
  const swell = lean ? 1.2 : 1.05;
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
      const core = hash(i, j, 15) < 0.55;
      // Stands of one kind, mixed at their edges.
      const which = noise(x, z, 140, 37) + 0.5 * (hash(i, j, 16) - 0.5);
      const leafy = which < 0.54 ? 0 : which < 0.74 ? 1 : 2;
      const thing = pine
        ? core
          ? Thing.woodPine
          : Thing.fillPine
        : (core ? Thing.woodOak : Thing.fillOak) + leafy;
      // Whole stands grow taller than others.
      const size = swell * (0.75 + 0.5 * hash(i, j, 7) + 0.45 * noise(x, z, 90, 34));
      if (here === Area.wood) {
        // Glades.
        if (noise(x, z, 55, 35) < 0.1) continue;
        if (around < 4 && hash(i, j, 11) < 0.2) continue;
        plant(x, z, thing, around < 4 ? size * 0.75 : size, LOT | VERGE);
      } else if (here === Area.grass && around > 0 && hash(i, j, 11) < 0.16) {
        // Young growth before the edge.
        const young = hash(i, j, 13) < 0.5 ? Thing.birch : Thing.oak;
        plant(x, z, young, 0.3 + 0.3 * hash(i, j, 12), LOT | VERGE);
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
        const kind = pick(hash(i, j, 49), MEADOW);
        plant(px, pz, kind, size, LOT | VERGE);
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

/** Days of the year (0 is the first of April) at which the colours below are given. */
const DAYS = [0, 30, 80, 150, 195, 225, 262, 345, 360];

/** Bare twigs, and the first green. */
const BARE = rows(0x5c4f43, 0x635649, 0x54483c, 0x6a5b4a);
const BUD = rows(0x6a6a46, 0x72704c, 0x5c6040, 0x747250);

/** Spring, early summer, late summer, mid October, mid November of one kind, sRGB. */
function year(...five: number[][]): Colour[][] {
  const [a, b, c, d, e] = five.map((f) => rows(...f));
  return [BUD, a!, b!, c!, d!, e!, BARE, BARE, BUD];
}

/** In the order of `Kind`; four trees of each kind differ. */
const YEAR: readonly Colour[][][] = [
  // Oak: dull green long into the year, then ochre and brown.
  year(
    [0x6c8034, 0x7a8a3a, 0x5e7430, 0x748038],
    [0x46592a, 0x50622c, 0x3c5028, 0x566430],
    [0x46552a, 0x525e2c, 0x3c4a27, 0x586030],
    [0x78602c, 0x5a5e2c, 0x6a4e28, 0x50582a],
    [0x6c4c28, 0x7a582a, 0x5c4428, 0x665630],
  ),
  // Maple: some of them red.
  year(
    [0x74903a, 0x809a3e, 0x668434, 0x7c8c3c],
    [0x4a6030, 0x566c34, 0x40562c, 0x5e6e36],
    [0x4a5c2e, 0x586832, 0x3f522a, 0x62682e],
    [0x8e4628, 0x9c7a2e, 0x626a2e, 0x55622c],
    [0x7a3c24, 0x8a5c28, 0x6e5a2c, 0x80482a],
  ),
  // Lime: green turning dull yellow.
  year(
    [0x7c9438, 0x86a03e, 0x6e8a34, 0x80943c],
    [0x536a2c, 0x5e7430, 0x485e2a, 0x667634],
    [0x536630, 0x606e32, 0x485a2a, 0x6a7234],
    [0x8c8434, 0x6e7432, 0xa08c34, 0x5e6a30],
    [0x8a7430, 0x7a6a30, 0x947a2e, 0x6c6432],
  ),
  // Birch: light green, then yellow.
  year(
    [0x88a044, 0x90a848, 0x7a943e, 0x8c9c48],
    [0x607438, 0x6a7e3c, 0x566a34, 0x728040],
    [0x647238, 0x6e783a, 0x586632, 0x767c3c],
    [0xbc9c30, 0x96903a, 0xaa8c2e, 0x6e7a38],
    [0x9a7c2e, 0x8a6e30, 0xa48430, 0x766a34],
  ),
  // Poplar.
  year(
    [0x7a9240, 0x849a44, 0x6c863a, 0x808e42],
    [0x54682e, 0x5e7232, 0x4a5e2a, 0x667436],
    [0x586630, 0x626e34, 0x4c5a2c, 0x6c7236],
    [0xaa9634, 0x848434, 0xb49c36, 0x687234],
    [0x8e782e, 0x7a6c30, 0x9a8030, 0x6a6030],
  ),
  // Fruit trees.
  year(
    [0x809048, 0x8c9650, 0x728a40, 0x969e62],
    [0x546a32, 0x607436, 0x4a602e, 0x687438],
    [0x586434, 0x666c36, 0x4e5a30, 0x70703a],
    [0x7e7434, 0x666a32, 0x8c6830, 0x58622e],
    [0x76602e, 0x6a5a30, 0x80582a, 0x625a32],
  ),
];

function rows(...colours: number[]): Colour[] {
  return colours.map((c) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]);
}

export function leafTints(yearDay: number, kind: number = Kind.oak): Colour[] {
  const next = Math.max(
    1,
    DAYS.findIndex((day) => day >= yearDay),
  );
  const [from, to] = [DAYS[next - 1]!, DAYS[next]!];
  const [a, b] = [YEAR[kind]![next - 1]!, YEAR[kind]![next]!];
  const t = Math.min(1, Math.max(0, (yearDay - from) / (to - from)));
  return a.map((c, i) => [
    c[0] + (b[i]![0] - c[0]) * t,
    c[1] + (b[i]![1] - c[1]) * t,
    c[2] + (b[i]![2] - c[2]) * t,
  ]);
}
