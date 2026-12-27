/** Buildings of the map that reach into the course of a city: `node tool/inway.ts paris`. The physics knows none of them. */
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { COLUMNS, cornerOf, HALF, readTile, TILE, UNIT } from "@vektor/newyork/tile";
import { type Packed, readCourse, SPACING } from "../src/course/course.ts";

const city = process.argv[2] ?? "paris";
const map = new URL(`../../../packages/cities/data/${city}/tiles/`, import.meta.url);
const file = await readFile(new URL(`../data/${city}.json`, import.meta.url), "utf8");
const { points } = readCourse(JSON.parse(file) as Packed);
const at = (v: number): number => Math.floor((v + HALF) / TILE);
const tiles = new Set(
  points.flatMap(({ x, z }) =>
    [-1, 0, 1].flatMap((r) => [-1, 0, 1].map((c) => (at(z) + r) * COLUMNS + at(x) + c)),
  ),
);
/** The nearest point of the course, and how far away it is. */
const nearest = (x: number, z: number): [number, number] => {
  let [best, d] = [0, Infinity];
  points.forEach((p, i) => {
    const away = Math.hypot(p.x - x, p.z - z);
    if (away < d) [best, d] = [i, away];
  });
  return [best, d];
};
let found = 0;
for (const id of tiles) {
  const [column, row] = [id % COLUMNS, Math.floor(id / COLUMNS)];
  const bytes = await readFile(new URL(`${column}_${row}.bin`, map)).catch(() => null);
  if (!bytes) continue;
  const { buildings } = readTile(new Uint8Array(gunzipSync(bytes)));
  const [x0, z0] = cornerOf(column, row);
  let [ring, first] = [0, 0];
  buildings.rings.forEach((rings, b) => {
    const corner = (i: number): [number, number] => [
      x0 + buildings.points[i * 2]! / UNIT,
      z0 + buildings.points[i * 2 + 1]! / UNIT,
    ];
    const start = corner(first);
    let hit: [number, number] | null = null;
    for (let r = 0; r < rings; r++) {
      const size = buildings.sizes[ring++]!;
      for (let k = 0; k < size; k++) {
        const [ax, az] = corner(first + k);
        const [bx, bz] = corner(first + ((k + 1) % size));
        const long = Math.hypot(bx - ax, bz - az) || 1;
        for (let s = 0; s <= long; s += 4) {
          const [i, d] = nearest(ax + ((bx - ax) * s) / long, az + ((bz - az) * s) / long);
          if (d < points[i]!.half - 0.4 && d < (hit?.[1] ?? Infinity)) hit = [i, d];
        }
      }
      first += size;
    }
    if (!hit) return;
    found++;
    const [i, d] = hit;
    console.log(
      `${i * SPACING} m: ${d.toFixed(1)} m off the line of ${points[i]!.half.toFixed(1)}, [${start.map((v) => v.toFixed(1)).join(", ")}], from ${buildings.base[b]! / 10} to ${buildings.top[b]! / 10} m, mark ${buildings.mark[b]}${points[i]!.deck ? ", on a deck" : ""}`,
    );
  });
}
console.log(`${city}: ${found} buildings in the course`);
