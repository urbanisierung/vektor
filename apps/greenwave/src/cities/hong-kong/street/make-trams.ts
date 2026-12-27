/**
 * Writes `trams.json` for `createTrams`: x, z and the way the nose points (`atan2(x, z)`) of trams that stand beside the course, on
 * the map's roads, clear of houses. `node src/cities/hong-kong/street/make-trams.ts`.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { cornerOf, readTile, UNIT } from "@vektor/newyork/tile";
import { type Packed, placeAt, readCourse } from "../../../course/course.ts";

const root = new URL("../../../../../../", import.meta.url);
const tiles = new URL("packages/cities/data/hong-kong/tiles/", root);
const course = readCourse(
  JSON.parse(await readFile(new URL("apps/greenwave/data/hong-kong.json", root), "utf8")) as Packed,
);
const { points } = course;
type P2 = [number, number];
const houses: P2[][] = [];
const roads: { a: P2; b: P2; half: number }[] = [];
for (const file of await readdir(tiles)) {
  const [column, row] = file.slice(0, -4).split("_").map(Number) as [number, number];
  const [x0, z0] = cornerOf(column, row);
  if (!points.some((p) => p.x > x0 - 60 && p.x < x0 + 1084 && p.z > z0 - 60 && p.z < z0 + 1084))
    continue;
  const { buildings: b, roads: r } = readTile(
    new Uint8Array(gunzipSync(await readFile(new URL(file, tiles)))),
  );
  const at = (from: Int16Array, i: number): P2 => [
    x0 + from[i * 2]! / UNIT,
    z0 + from[i * 2 + 1]! / UNIT,
  ];
  // Rings of one polygon after the other: an odd number of them around a point means inside.
  let first = 0;
  for (const size of b.sizes) {
    houses.push(Array.from({ length: size }, (_, i) => at(b.points, first + i)));
    first += size;
  }
  let start = 0;
  r.sizes.forEach((size, k) => {
    if (r.level[k] === 0)
      for (let i = 1; i < size; i++)
        roads.push({
          a: at(r.points, start + i - 1),
          b: at(r.points, start + i),
          half: r.width[k]! / 8,
        });
    start += size;
  });
}
const toSegment = ([x, z]: P2, a: P2, b: P2): number => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)),
  );
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
};
const inHouse = ([x, z]: P2, of: readonly P2[][]): boolean =>
  of.some((ring) => {
    let inside = false;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      if (a[1] > z !== b[1] > z && x < a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
        inside = !inside;
    });
    return inside;
  });
const beside = ([x, z]: P2): number => {
  let [best, room] = [Infinity, 0];
  for (const p of points) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) [best, room] = [d, d - p.half];
  }
  return room;
};

interface Found {
  s: number;
  score: number;
  turn: number;
  at: [number, number, number];
}
const found: Found[] = [];
for (let s = 60; s < 5000; s += 6) {
  const [x, , z, way] = placeAt(course, s, [0, 0, 0, 0]);
  const half = points[Math.round(s / 4)]!.half;
  for (const side of [-1, 1])
    for (const out of [3, 4.5, 6, 8, 10])
      // Along the course as traffic goes on that side, then nose first out of a side street.
      for (const turn of [0, 1, 0.5]) {
        const d = side * (half + out);
        const middle: P2 = [x - Math.cos(way) * d, z + Math.sin(way) * d];
        const toCourse = Math.atan2(x - middle[0], z - middle[1]);
        // One drives on the left.
        const along = side < 0 ? way : way + Math.PI;
        const diff = Math.atan2(Math.sin(toCourse - along), Math.cos(toCourse - along));
        const heading = along + diff * turn;
        const [hx, hz] = [Math.sin(heading), Math.cos(heading)];
        const samples: P2[] = [];
        for (let l = -4.15; l <= 4.16; l += 1.66)
          for (const w of [-1.2, 0, 1.2])
            samples.push([middle[0] + hx * l - hz * w, middle[1] + hz * l + hx * w]);
        if (samples.some((p) => beside(p) < 1)) continue;
        const near = houses.filter((ring) =>
          ring.some((p) => Math.hypot(p[0] - middle[0], p[1] - middle[1]) < 60),
        );
        // From the course to the tram nothing stands in the way, and no wall is through it.
        const sight: P2[] = [0.25, 0.5, 0.75].map((t) => [
          x + (middle[0] - x) * t,
          z + (middle[1] - z) * t,
        ]);
        if ([...samples, ...sight].some((p) => inHouse(p, near))) continue;
        if (
          near.some((ring) =>
            ring.some((a, i) => {
              const b = ring[(i + 1) % ring.length]!;
              return samples.some((p) => toSegment(p, a, b) < 0.4);
            }),
          )
        )
          continue;
        const onRoad = samples.filter((p) =>
          roads.some((r) => toSegment(p, r.a, r.b) < r.half + 0.5),
        ).length;
        if (onRoad < samples.length * 0.6) continue;
        const score = onRoad / samples.length - out * 0.06;
        found.push({ s, score, turn, at: [middle[0], middle[1], heading] });
      }
}
// One in every stretch, the best there, far from the others.
const taken: Found[] = [];
for (let from = 60, k = 0; from < 5000; from += 500, k++) {
  // Every third one shows its face, at an angle out of a side street.
  const liked = (f: Found): number => f.score + (k % 3 === 1 && f.turn === 0.5 ? 0.6 : 0);
  const best = found
    .filter((f) => f.s >= from && f.s < from + 500)
    .filter((f) => taken.every((t) => Math.abs(t.s - f.s) > 180))
    .toSorted((a, b) => liked(b) - liked(a))[0];
  if (best) taken.push(best);
}
await writeFile(
  new URL("./trams.json", import.meta.url),
  `${JSON.stringify(taken.map((t) => t.at.map((v) => Math.round(v * 100) / 100)))}\n`,
);
console.log(
  `${taken.length} trams at ${taken.map((t) => t.s).join(", ")} (of ${found.length} places)`,
);
