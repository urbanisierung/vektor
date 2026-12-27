/** The Presidio's pines, which the map has only as green areas: `node tool/pines.ts` writes src/cities/san-francisco/pines.json for `createTrees`. */
import { readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import {
  Area,
  COLUMNS,
  cornerOf,
  COVER_SIDE,
  HALF,
  readLand,
  readTile,
  TILE,
  UNIT,
} from "@vektor/newyork/tile";
import { type Packed, readCourse, SPACING } from "../src/course/course.ts";
import { heightOf } from "../src/course/land.ts";

/** Metres of the course, and from its middle. */
const [FROM, TO, REACH] = [6240, 8330, 105];
/** Metres between two. */
const APART = 7.5;
const map = new URL("../../../packages/cities/data/san-francisco/", import.meta.url);
const file = await readFile(new URL("../data/san-francisco.json", import.meta.url), "utf8");
const points = readCourse(JSON.parse(file) as Packed).points.slice(FROM / SPACING, TO / SPACING);
const unpacked = async (name: string): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(gunzipSync(await readFile(new URL(name, map))));
const land = readLand(await unpacked("land.bin"));

/** What no tree may stand on: x, z, half its width, along every road; corners of houses. */
const taken = new Map<string, [number, number, number][]>();
const CELL = 25;
const take = (x: number, z: number, room: number): void => {
  const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  taken.set(key, [...(taken.get(key) ?? []), [x, z, room]]);
};
const line = (a: readonly [number, number], b: readonly [number, number], room: number): void => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) || 1;
  for (let i = 0; i <= n; i++)
    take(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, room);
};
const at = (v: number): number => Math.floor((v + HALF) / TILE);
const tiles = new Set(
  points.flatMap(({ x, z }) =>
    [-REACH, REACH].flatMap((dx) => [-REACH, REACH].map((dz) => at(z + dz) * COLUMNS + at(x + dx))),
  ),
);
for (const id of tiles) {
  const [column, row] = [id % COLUMNS, Math.floor(id / COLUMNS)];
  const { roads, buildings } = readTile(await unpacked(`tiles/${column}_${row}.bin`));
  const [x0, z0] = cornerOf(column, row);
  for (const [{ sizes, points: p }, room] of [
    [roads, (i: number) => roads.width[i]! / 8 + 3.4],
    [buildings, () => 5],
  ] as const) {
    let first = 0;
    sizes.forEach((size, i) => {
      const corner = (k: number) =>
        [x0 + p[(first + k) * 2]! / UNIT, z0 + p[(first + k) * 2 + 1]! / UNIT] as const;
      for (let k = 1; k < size; k++) line(corner(k - 1), corner(k), room(i));
      first += size;
    });
  }
}
const found: number[] = [];
const seen = new Set<string>();
const cell = (2 * HALF) / COVER_SIDE;
for (const p of points)
  for (let dx = -REACH; dx <= REACH; dx += APART)
    for (let dz = -REACH; dz <= REACH; dz += APART) {
      const [i, j] = [Math.round((p.x + dx) / APART), Math.round((p.z + dz) / APART)];
      const key = `${i},${j}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const chance = (n: number): number =>
        (((Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5) % 1) + 1) % 1;
      const [x, z] = [(i + chance(1) * 0.8) * APART, (j + chance(2) * 0.8) * APART];
      const area =
        land.cover[Math.floor((z + HALF) / cell) * COVER_SIDE + Math.floor((x + HALF) / cell)];
      // Groves with clearings: half of the grass, nearly all of the wood.
      const grove = Math.sin(x / 47) + Math.sin(z / 39 + x / 90) + 0.4 * chance(3);
      if (area !== Area.wood && (area !== Area.grass || grove < 0.45)) continue;
      const near = Math.min(...points.map((q) => Math.hypot(q.x - x, q.z - z) - q.half));
      if (near < 6 || near > REACH - 10) continue;
      const free = [-1, 0, 1].every((u) =>
        [-1, 0, 1].every((v) =>
          (taken.get(`${Math.floor(x / CELL) + u},${Math.floor(z / CELL) + v}`) ?? []).every(
            ([a, b, room]) => Math.hypot(a - x, b - z) > room,
          ),
        ),
      );
      if (free) found.push(x * 4, heightOf(land, x, z) * 10, z * 4);
    }
await writeFile(
  new URL("../src/cities/san-francisco/pines.json", import.meta.url),
  `${JSON.stringify({ count: found.length / 3, places: Buffer.from(Int16Array.from(found, Math.round).buffer).toString("base64") })}\n`,
);
console.log(`${found.length / 3} pines`);
