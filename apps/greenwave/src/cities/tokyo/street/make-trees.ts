/** Writes `trees.json` for `createTrees`: rows of zelkova trees on the pavements, where there is room for them; the map has only 65 there. `node src/cities/tokyo/street/make-trees.ts`. */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { cornerOf, readTile, UNIT } from "@vektor/newyork/tile";
import { type Packed, placeAt, readCourse, SPACING } from "../../../course/course.ts";
import overhead from "../overhead/overhead.json" with { type: "json" };

const root = new URL("../../../../../../", import.meta.url);
const tiles = new URL("packages/cities/data/tokyo/tiles/", root);
const course = readCourse(
  JSON.parse(await readFile(new URL("apps/greenwave/data/tokyo.json", root), "utf8")) as Packed,
);
const { points } = course;
/** Points on the walls of all houses, a metre apart, by squares of 8 m. */
const walls = new Map<string, [number, number][]>();
const square = (x: number, z: number): string => `${Math.floor(x / 8)}:${Math.floor(z / 8)}`;
for (const file of await readdir(tiles)) {
  const [column, row] = file.slice(0, -4).split("_").map(Number) as [number, number];
  const [x0, z0] = cornerOf(column, row);
  if (!points.some((p) => p.x > x0 - 40 && p.x < x0 + 1064 && p.z > z0 - 40 && p.z < z0 + 1064))
    continue;
  const { buildings: b } = readTile(
    new Uint8Array(gunzipSync(await readFile(new URL(file, tiles)))),
  );
  let first = 0;
  for (const size of b.sizes) {
    for (let k = 0; k < size; k++) {
      const [ax, az, bx, bz] = [k, (k + 1) % size].flatMap((i) => [
        x0 + b.points[(first + i) * 2]! / UNIT,
        z0 + b.points[(first + i) * 2 + 1]! / UNIT,
      ]) as [number, number, number, number];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az));
      for (let i = 0; i < n; i++) {
        const at: [number, number] = [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n];
        const key = square(...at);
        walls.set(key, [...(walls.get(key) ?? []), at]);
      }
    }
    first += size;
  }
}
const toWall = (x: number, z: number): number => {
  let best = 8;
  for (const dx of [-8, 0, 8])
    for (const dz of [-8, 0, 8])
      for (const [a, b] of walls.get(square(x + dx, z + dz)) ?? [])
        best = Math.min(best, Math.hypot(a - x, b - z));
  return best;
};
/** Metres from tree to tree, from the course's wall to the trunk, to houses, and to the roads overhead. */
const [EVERY, ROOM, FREE, UNDER] = [13, 1.5, 2.6, 7];
const found: number[] = [];
for (let s = 230; s < course.length; s += EVERY)
  for (const side of [-1, 1]) {
    const at = s + (side > 0 ? EVERY / 2 : 0);
    if (at > course.length - 4 || course.signals.some((q) => Math.abs(q.s - at) < 13)) continue;
    const [x, y, z, way] = placeAt(course, at, [0, 0, 0, 0]);
    const p = points[Math.round(at / SPACING)]!;
    if (p.deck) continue;
    const out = side * (p.half + ROOM);
    const [tx, tz] = [x - Math.cos(way) * out, z + Math.sin(way) * out];
    if (points.some((q) => Math.hypot(q.x - tx, q.z - tz) < q.half + ROOM - 0.4)) continue;
    if (toWall(tx, tz) < FREE) continue;
    if (
      overhead.lines.some((l) => l.points.some((q) => Math.hypot(q[0]! - tx, q[2]! - tz) < UNDER))
    )
      continue;
    found.push(tx * 4, (y - 0.1) * 10, tz * 4);
  }
const places = Buffer.from(Int16Array.from(found, Math.round).buffer).toString("base64");
await writeFile(
  new URL("../trees.json", import.meta.url),
  `${JSON.stringify({ count: found.length / 3, places })}\n`,
);
console.log(`${found.length / 3} trees`);
