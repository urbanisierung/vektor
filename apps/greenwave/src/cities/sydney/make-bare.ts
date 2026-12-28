/**
 * Writes `bare.json`: corners of the map's raised roads and tracks that stand in the course, for `City.bare`. The other carriageway
 * of the motorway and its ramps reach into it with walls and roadway. After a new map or course: `node src/cities/sydney/make-bare.ts` in apps/greenwave.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { cornerOf, readTile, UNIT } from "@vektor/newyork/tile";
import { type Packed, readCourse } from "../../course/course.ts";

/** A roadway from so far below the course to so far above it is in the way, metres. */
const [BELOW, ABOVE] = [1.8, 4.9];
/** Between two looks along a road. */
const STEP = 2;

const root = new URL("../../../../../", import.meta.url);
const tiles = new URL("packages/cities/data/sydney/tiles/", root);
const { points: course } = readCourse(
  JSON.parse(await readFile(new URL("apps/greenwave/data/sydney.json", root), "utf8")) as Packed,
);
const inTheWay = (x: number, y: number, z: number, half: number): boolean =>
  course.some(
    (p) => y > p.y - BELOW && y < p.y + ABOVE && Math.hypot(p.x - x, p.z - z) < p.half + half,
  );

const found = new Set<string>();
let count = 0;
for (const file of (await readdir(tiles)).toSorted()) {
  const [column, row] = file.slice(0, -4).split("_").map(Number) as [number, number];
  const [x0, z0] = cornerOf(column, row);
  const { roads } = readTile(new Uint8Array(gunzipSync(await readFile(new URL(file, tiles)))));
  let first = 0;
  roads.sizes.forEach((size, r) => {
    const at = Array.from({ length: size }, (_, k) => {
      const i = first + k;
      const x = x0 + roads.points[i * 2]! / UNIT;
      return [x, roads.height[i]! / 10, z0 + roads.points[i * 2 + 1]! / UNIT] as const;
    });
    first += size;
    // Those with a mark belong to a bridge's model.
    if (roads.bridge[r] !== 0) return;
    const hit = at.slice(1).some(([bx, by, bz], k) => {
      const [ax, ay, az] = at[k]!;
      if (ay === 0 || by === 0) return false;
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP));
      return Array.from({ length: n + 1 }, (_, i) => i / n).some((t) =>
        inTheWay(
          ax + (bx - ax) * t,
          ay + (by - ay) * t,
          az + (bz - az) * t,
          // The map has it in quarter metres.
          roads.width[r]! / 8,
        ),
      );
    });
    if (!hit) return;
    count++;
    for (const [x, , z] of at) found.add(`${Math.round(x)},${Math.round(z)}`);
  });
}
const out = [...found].map((p) => p.split(",").map(Number));
await writeFile(new URL("bare.json", import.meta.url), `${JSON.stringify(out)}\n`);
console.log(`${count} roads, ${out.length} corners`);
