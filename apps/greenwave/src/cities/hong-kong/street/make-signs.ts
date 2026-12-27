/**
 * Writes `signs.json`: where the neon signs hang, on the fronts beside the course and far out over it. After a new map or course:
 * `node src/cities/hong-kong/street/make-signs.ts` in apps/greenwave.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { cornerOf, readTile, UNIT } from "@vektor/newyork/tile";
import { type Packed, readCourse, SPACING } from "../../../course/course.ts";
import { HANG, SHAPES, sizeOf } from "./shapes.ts";
import { RAISED } from "../../../../../../packages/newyork/src/fronts/hong-kong-raised.ts";

const root = new URL("../../../../../../", import.meta.url);
const tiles = new URL("packages/cities/data/hong-kong/tiles/", root);
const course = readCourse(
  JSON.parse(await readFile(new URL("apps/greenwave/data/hong-kong.json", root), "utf8")) as Packed,
);
const { points } = course;
/** Signs to 100 m of street and side: Central, Admiralty, Wan Chai, Causeway Bay, Tin Hau, North Point, the harbour road. */
const crowd = (s: number): number =>
  s < 330 ? 4 : s < 1000 ? 1 : s < 2740 ? 11 : s < 3150 ? 12 : s < 3640 ? 3 : s < 5040 ? 9 : 0;
/** The lowest edge over the road: a tram and its wire fit below what hangs over the lanes, a cab below the rest. */
const [OVER, BESIDE] = [6.9, 4.4];

let seed = 11;
const chance = (): number => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
  return ((seed >>> 8) & 0xffff) / 65536;
};
interface Wall {
  a: readonly [number, number];
  u: readonly [number, number];
  long: number;
  high: number;
  ground: number;
}
const walls: Wall[] = [];
/** Roads overhead: nothing hangs in them. */
const raised: [number, number, number, number][] = [];
const gone = new Set(RAISED.map((r) => r.join(":")));
for (const file of (await readdir(tiles)).toSorted()) {
  const [column, row] = file.slice(0, -4).split("_").map(Number) as [number, number];
  const [x0, z0] = cornerOf(column, row);
  if (!points.some((p) => p.x > x0 - 40 && p.x < x0 + 1064 && p.z > z0 - 40 && p.z < z0 + 1064))
    continue;
  const { buildings: b, roads: r } = readTile(
    new Uint8Array(gunzipSync(await readFile(new URL(file, tiles)))),
  );
  let [ring, at] = [0, 0];
  b.rings.forEach((rings, i) => {
    const [first, size] = [at, b.sizes[ring]!];
    for (let k = 0; k < rings; k++) at += b.sizes[ring++]!;
    if (b.mark[i] || b.base[i] || b.top[i]! < 60) return;
    for (let k = 0; k < size; k++) {
      const p = (j: number): [number, number] => {
        const q = first + (j % size);
        return [x0 + b.points[q * 2]! / UNIT, z0 + b.points[q * 2 + 1]! / UNIT];
      };
      const [[ax, az], [bx, bz]] = [p(k), p(k + 1)];
      const long = Math.hypot(bx - ax, bz - az);
      if (long > 2.4)
        walls.push({
          a: [ax, az],
          u: [(bx - ax) / long, (bz - az) / long],
          long,
          high: b.top[i]! / 10,
          ground: b.ground[i]! / 10,
        });
    }
  });
  let first = 0;
  r.sizes.forEach((size, i) => {
    const x = x0 + r.points[first * 2]! / UNIT;
    const z = z0 + r.points[first * 2 + 1]! / UNIT;
    if (!gone.has(`${r.kind[i]!}:${x}:${z}`))
      for (let k = first; k < first + size; k++)
        if (r.height[k])
          for (let t = 0; t < (k + 1 < first + size ? 1 : 0.1); t += 0.1) {
            const mix = (j: number): number =>
              r.points[k * 2 + j]! * (1 - t) + (r.points[k * 2 + 2 + j] ?? 0) * t;
            raised.push([
              x0 + mix(0) / UNIT,
              z0 + mix(1) / UNIT,
              r.width[i]! / 8,
              r.height[k]! / 10,
            ]);
          }
    first += size;
  });
}
/** Places a sign could hang at: on a wall that faces the course. */
const places = walls.flatMap((w) => {
  const out = [w.u[1], -w.u[0]] as const;
  const found: {
    s: number;
    side: number;
    x: number;
    z: number;
    way: number;
    gap: number;
    wall: Wall;
  }[] = [];
  for (let t = 0.8; t < w.long - 0.5; t += 1.6) {
    const [x, z] = [w.a[0] + w.u[0] * t, w.a[1] + w.u[1] * t];
    let [best, near] = [0, Infinity];
    points.forEach((c, n) => {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < near) [best, near] = [n, d];
    });
    const c = points[best]!;
    if (near > 32 || c.deck) continue;
    if (((c.x - x) * out[0] + (c.z - z) * out[1]) / near < 0.72) continue;
    const e = points[Math.min(points.length - 1, best + 1)]!;
    const side = Math.sign((e.x - c.x) * (z - c.z) - (e.z - c.z) * (x - c.x)) || 1;
    const way = Math.atan2(out[0], out[1]);
    found.push({ s: best * SPACING, side, x, z, way, gap: near - c.half, wall: w });
  }
  return found;
});
/** x, y of its lower edge, z; the way out of the wall as an angle; index of its shape; metres a letter; metres from the wall. */
const signs: number[][] = [];
const hung: { x: number; z: number; low: number; high: number; reach: number }[] = [];
const free = (x: number, z: number, low: number, high: number, reach: number): boolean =>
  hung.every(
    (h) =>
      Math.hypot(h.x - x, h.z - z) > (h.reach + reach) * 0.55 + 1.2 ||
      h.low > high + 0.3 ||
      h.high < low - 0.3,
  ) &&
  raised.every(
    ([rx, rz, half, y]) =>
      Math.hypot(rx - x, rz - z) > half + reach + 1.5 || y > high + 2.5 || y < low - 7,
  );
for (const side of [-1, 1])
  for (let block = 0; block * 100 < course.length; block++) {
    const here = places.filter((p) => p.side === side && Math.floor(p.s / 100) === block);
    if (here.length === 0) continue;
    const want = crowd(block * 100 + 50) * (0.7 + 0.6 * chance());
    let made = 0;
    for (let n = 0; n < want * 14 && made < want; n++) {
      const p = here[Math.floor(chance() * here.length)]!;
      const shape = Math.floor(chance() * SHAPES.length);
      const [wide, tall] = sizeOf(shape);
      // Half of them reach over the lanes, the greater ones above.
      const over = chance() < 0.62;
      const size = over ? 1.25 + chance() * 1.15 : 0.95 + chance() * 0.6;
      const [w, h] = [wide * size, tall * size];
      if (w > 7.5 || h > 12) continue;
      const from = over ? Math.max(0.8, p.gap + 0.4 + chance() * 2.6) : 0.5 + chance() * 0.5;
      if (from > 9 || (over && from + w > p.gap + 8.5)) continue;
      const least = from + w > p.gap - 0.4 ? OVER : BESIDE;
      const top = Math.max(26, p.wall.high) - 1;
      const low = least + chance() ** 1.5 * Math.min(13, top - least - h - HANG);
      if (low < least || low + h + HANG > Math.min(top, 30)) continue;
      const mid = from + w / 2;
      const [x, z] = [p.x + Math.sin(p.way) * mid, p.z + Math.cos(p.way) * mid];
      if (course.signals.some((q) => Math.abs(q.s - p.s) < 9 && low < 9)) continue;
      const road = points[Math.round(p.s / SPACING)]!.y;
      const y = Math.max(road, p.wall.ground) + low;
      if (!free(x, z, y, y + h, w / 2)) continue;
      hung.push({ x, z, low: y, high: y + h, reach: w / 2 });
      signs.push([p.x, y, p.z, p.way, shape, size, from].map((v) => Math.round(v * 100) / 100));
      made++;
    }
  }
await writeFile(new URL("signs.json", import.meta.url), JSON.stringify(signs));
console.log(`${signs.length} signs`);
