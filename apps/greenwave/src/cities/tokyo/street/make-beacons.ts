/** Writes `beacons.json`: the corners of the high roofs around the course, for their red lamps: `node src/cities/tokyo/street/make-beacons.ts`. */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { cornerOf, readTile, UNIT } from "@vektor/newyork/tile";
import { type Packed, readCourse } from "../../../course/course.ts";

const root = new URL("../../../../../../", import.meta.url);
const tiles = new URL("packages/cities/data/tokyo/tiles/", root);
const { points: course } = readCourse(
  JSON.parse(await readFile(new URL("apps/greenwave/data/tokyo.json", root), "utf8")) as Packed,
);
/** Metres: from this height on, and as far from the course. */
const HIGH = 88;
const REACH = 1500;
const lamps: number[] = [];
for (const file of (await readdir(tiles)).toSorted()) {
  const [column, row] = file.slice(0, -4).split("_").map(Number) as [number, number];
  const [x0, z0] = cornerOf(column, row);
  const { buildings: b } = readTile(
    new Uint8Array(gunzipSync(await readFile(new URL(file, tiles)))),
  );
  let [ring, at] = [0, 0];
  b.rings.forEach((rings, i) => {
    const [first, size] = [at, b.sizes[ring]!];
    for (let r = 0; r < rings; r++) at += b.sizes[ring++]!;
    const top = b.top[i]! / 10;
    if (b.mark[i] || top < HIGH) return;
    const p = Array.from(
      { length: size },
      (_, k) =>
        [
          x0 + b.points[(first + k) * 2]! / UNIT,
          z0 + b.points[(first + k) * 2 + 1]! / UNIT,
        ] as const,
    );
    if (!course.some((c) => Math.hypot(c.x - p[0]![0], c.z - p[0]![1]) < REACH)) return;
    const y = (b.ground[i]! + b.top[i]!) / 10 + 1.5;
    // The corners farthest north-west, south-west, south-east, north-east.
    const corners = [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([sx, sz]) =>
      p.reduce((a, q) => (q[0] * sx! + q[1] * sz! > a[0] * sx! + a[1] * sz! ? q : a)),
    );
    for (const [x, z] of new Set(corners)) {
      lamps.push(Math.round(x), Math.round(y), Math.round(z));
      if (top > 150) lamps.push(Math.round(x), Math.round(y - top / 2), Math.round(z));
    }
  });
}
await writeFile(new URL("beacons.json", import.meta.url), JSON.stringify(lamps));
console.log(`${lamps.length / 3} lamps`);
