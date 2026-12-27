/**
 * Writes `signs.json`: where the upright signs hang, on the fronts beside the course. After a new map or course:
 * `node src/cities/tokyo/street/make-signs.ts` in apps/greenwave.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { cornerOf, readTile, UNIT } from "@vektor/newyork/tile";
import { type Packed, readCourse, SPACING } from "../../../course/course.ts";
import { WORDS } from "./script.ts";

const root = new URL("../../../../../../", import.meta.url);
const tiles = new URL("packages/cities/data/tokyo/tiles/", root);
const { points: course } = readCourse(
  JSON.parse(await readFile(new URL("apps/greenwave/data/tokyo.json", root), "utf8")) as Packed,
);
/** Chance of a sign on a front, by metres along the course: Shibuya, Roppongi, elsewhere. */
const crowd = (s: number): number =>
  s < 1000 ? 0.95 : s > 2900 && s < 4300 ? 0.8 : s < 7700 ? 0.42 : 0;
/** The lowest edge over the ground: a bus fits below. */
const LOW = 4.6;

let seed = 7;
const chance = (): number => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
  return ((seed >>> 8) & 0xffff) / 65536;
};
/** x, y of its lower edge, z; the way out of the wall as an angle; index of its word; metres a letter. */
const signs: number[][] = [];
for (const file of (await readdir(tiles)).toSorted()) {
  const [column, row] = file.slice(0, -4).split("_").map(Number) as [number, number];
  const [x0, z0] = cornerOf(column, row);
  if (!course.some((p) => p.x > x0 - 40 && p.x < x0 + 1064 && p.z > z0 - 40 && p.z < z0 + 1064))
    continue;
  const { buildings: b } = readTile(
    new Uint8Array(gunzipSync(await readFile(new URL(file, tiles)))),
  );
  let [ring, at] = [0, 0];
  b.rings.forEach((rings, i) => {
    const [first, size] = [at, b.sizes[ring]!];
    for (let r = 0; r < rings; r++) at += b.sizes[ring++]!;
    if (b.mark[i] || b.base[i] || b.top[i]! < 60) return;
    let hung = 0;
    for (let k = 0; k < size && hung < 2; k++) {
      const p = (j: number): [number, number] => {
        const q = first + (j % size);
        return [x0 + b.points[q * 2]! / UNIT, z0 + b.points[q * 2 + 1]! / UNIT];
      };
      const [[ax, az], [bx, bz]] = [p(k), p(k + 1)];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 4) continue;
      const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
      const out = [uz, -ux] as const;
      // One at a corner of the house; long fronts have more of them.
      for (
        let along = chance() > 0.5 ? 0.7 : long - 0.7;
        along > 0.5 && along < long - 0.5 + 0.1;
        along += long > 20 ? 9 + chance() * 8 : 999
      ) {
        const [x, z] = [ax + ux * along, az + uz * along];
        let [best, near] = [0, Infinity];
        course.forEach((c, n) => {
          const d = Math.hypot(c.x - x, c.z - z);
          if (d < near) [best, near] = [n, d];
        });
        const c = course[best]!;
        const gap = near - c.half;
        const faces = ((c.x - x) * out[0] + (c.z - z) * out[1]) / near;
        if (gap < 0.3 || gap > 13 || faces < 0.55 || c.deck || chance() > crowd(best * SPACING))
          continue;
        const word = Math.floor(chance() * WORDS.length);
        const letters = WORDS[word]!.length;
        const room = Math.max(17, b.top[i]! / 10) - LOW - 1;
        const letter = Math.min(
          0.95 + chance() * 0.75,
          room / (letters + 0.4),
          2.6 - letters * 0.12,
        );
        const free = Math.max(0, room - letter * (letters + 0.4));
        const y = b.ground[i]! / 10 + LOW + free * chance() * 0.6;
        signs.push(
          [x, y, z, Math.atan2(out[0], out[1]), word, letter].map((v) => Math.round(v * 100) / 100),
        );
        hung++;
      }
    }
  });
}
await writeFile(new URL("signs.json", import.meta.url), JSON.stringify(signs));
console.log(`${signs.length} signs`);
