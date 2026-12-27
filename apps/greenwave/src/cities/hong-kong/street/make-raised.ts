/**
 * What of the map's raised roads stands in the course or hangs too low over it, and where the course then has no roadway of the map below it: writes
 * `packages/newyork/src/fronts/hong-kong-raised.ts` and `bare.json`. After a new map or course: `node src/cities/hong-kong/street/make-raised.ts`.
 */
import { readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { COLUMNS, cornerOf, HALF, readTile, TILE, UNIT } from "@vektor/newyork/tile";
import { type Packed, readCourse, SPACING } from "../../../course/course.ts";

const root = new URL("../../../../../../", import.meta.url);
const tiles = new URL("packages/cities/data/hong-kong/tiles/", root);
const { points } = readCourse(
  JSON.parse(await readFile(new URL("apps/greenwave/data/hong-kong.json", root), "utf8")) as Packed,
);
/** Free height over the lanes, metres; the widest car's room beside them. */
const [FREE, BESIDE] = [5.4, 0.9];
const MOTOR = 6;
const near = new Set(
  points.flatMap(({ x, z }) =>
    [-1, 0, 1].flatMap((r) =>
      [-1, 0, 1].map(
        (c) => (Math.floor((z + HALF) / TILE) + r) * COLUMNS + Math.floor((x + HALF) / TILE) + c,
      ),
    ),
  ),
);
const out: [number, number, number][] = [];
/** Whether a street on the ground covers the middle of the course there. */
const covered = new Uint8Array(points.length);
for (const id of near) {
  const [column, row] = [id % COLUMNS, Math.floor(id / COLUMNS)];
  const bytes = await readFile(new URL(`${column}_${row}.bin`, tiles)).catch(() => null);
  if (!bytes) continue;
  const { roads: r } = readTile(new Uint8Array(gunzipSync(bytes)));
  const [x0, z0] = cornerOf(column, row);
  let first = 0;
  r.sizes.forEach((size, i) => {
    const half = r.width[i]! / 8;
    let hit = false;
    let raised = false;
    for (let k = first; k < first + size; k++) raised ||= r.height[k] !== 0;
    for (let k = first; k < first + size - 1; k++) {
      const at = (j: number): [number, number, number] => [
        x0 + r.points[j * 2]! / UNIT,
        r.height[j]! / 10,
        z0 + r.points[j * 2 + 1]! / UNIT,
      ];
      const [[ax, ay, az], [bx, by, bz]] = [at(k), at(k + 1)];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2) || 1;
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const [x, y, z] = [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
        points.forEach((p, q) => {
          const away = Math.hypot(p.x - x, p.z - z);
          if (!raised) {
            if (r.kind[i]! <= MOTOR && away < half) covered[q] = 1;
            return;
          }
          if (away > p.half + half + BESIDE) return;
          const over = y - p.y;
          // Below a deck of the course others may pass.
          if (over < FREE && (over > -2.5 || !p.deck)) hit = true;
        });
      }
    }
    if (raised && hit)
      out.push([
        r.kind[i]!,
        r.points[first * 2]! / UNIT + x0,
        r.points[first * 2 + 1]! / UNIT + z0,
      ]);
    first += size;
  });
}
await writeFile(
  new URL("packages/newyork/src/fronts/hong-kong-raised.ts", root),
  `/** Written by apps/greenwave/src/cities/hong-kong/street/make-raised.ts: raised roads that would stand in the course, by kind and first point. */
// prettier-ignore
export const RAISED: readonly (readonly [kind: number, x: number, z: number])[] = ${JSON.stringify(out).replaceAll("],", "],\n  ")};
`,
);
const bare: number[] = [];
points.forEach((p, i) => {
  if (!p.deck && !covered[i]) bare.push(i);
});
await writeFile(new URL("bare.json", import.meta.url), JSON.stringify(bare));
const runs: string[] = [];
for (let i = 0; i < bare.length; i++) {
  const from = bare[i]!;
  while (bare[i + 1] === bare[i]! + 1) i++;
  runs.push(`${from * SPACING}-${bare[i]! * SPACING}`);
}
console.log(`${out.length} raised roads left out; bare: ${runs.join(", ")}`);
