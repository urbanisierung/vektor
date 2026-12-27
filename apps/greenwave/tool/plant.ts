/** The map's trees along the course of a city, with the height of their ground: `node tool/plant.ts paris` writes src/cities/paris/trees.json for `createTrees`. */
import { readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import {
  COLUMNS,
  cornerOf,
  HALF,
  LAND_SIDE,
  readLand,
  readTile,
  TILE,
  UNIT,
} from "@vektor/newyork/tile";
import { type Packed, readCourse } from "../src/course/course.ts";

/** Metres from the middle of the course; and from its walls to a trunk. */
const REACH = 70;
const ROOM = 1.3;
const city = process.argv[2] ?? "paris";
const map = new URL(`../../../packages/cities/data/${city}/`, import.meta.url);
const file = await readFile(new URL(`../data/${city}.json`, import.meta.url), "utf8");
const { points } = readCourse(JSON.parse(file) as Packed);
const unpacked = async (name: string): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(gunzipSync(await readFile(new URL(name, map))));
const { heights } = readLand(await unpacked("land.bin"));

function ground(x: number, z: number): number {
  const [u, v] = [(x + HALF) / 40, (z + HALF) / 40];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const h = (a: number, b: number): number => heights[(j + b) * LAND_SIDE + i + a]!;
  const [s, t] = [u - i, v - j];
  return (h(0, 0) * (1 - s) + h(1, 0) * s) * (1 - t) + (h(0, 1) * (1 - s) + h(1, 1) * s) * t;
}
const at = (v: number): number => Math.floor((v + HALF) / TILE);
const tiles = new Set<number>();
for (const { x, z } of points)
  for (const [dx, dz] of [
    [-REACH, -REACH],
    [REACH, -REACH],
    [-REACH, REACH],
    [REACH, REACH],
  ] as const)
    tiles.add(at(z + dz) * COLUMNS + at(x + dx));
const found: number[] = [];
for (const id of tiles) {
  const [column, row] = [id % COLUMNS, Math.floor(id / COLUMNS)];
  const { trees } = readTile(await unpacked(`tiles/${column}_${row}.bin`));
  const [x0, z0] = cornerOf(column, row);
  for (let i = 0; i < trees.length; i += 2) {
    const [x, z] = [x0 + trees[i]! / UNIT, z0 + trees[i + 1]! / UNIT];
    let near = Infinity;
    let free = true;
    for (const p of points) {
      const away = Math.hypot(p.x - x, p.z - z);
      if (away < near) near = away;
      if (away < p.half + ROOM) free = false;
    }
    if (free && near < REACH) found.push(x * 4, ground(x, z) * 10, z * 4);
  }
}
const packed = Buffer.from(Int16Array.from(found, Math.round).buffer).toString("base64");
await writeFile(
  new URL(`../src/cities/${city}/trees.json`, import.meta.url),
  `${JSON.stringify({ count: found.length / 3, places: packed })}\n`,
);
console.log(`${city}: ${found.length / 3} trees`);
