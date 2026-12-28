/** Writes `planes.json` and `pines.json` for `createTrees`: plane trees of the map along the Tiber, umbrella pines beside the old stones. `node src/cities/rome/make-trees.ts`. */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import {
  cornerOf,
  HALF,
  LAND_SIDE,
  readLand,
  readTile,
  UNIT,
} from "../../../../../packages/newyork/src/tile.ts";
import { type Packed, readCourse, SPACING } from "../../course/course.ts";

const root = new URL("../../../../../", import.meta.url);
const map = new URL("packages/cities/data/rome/", root);
const file = await readFile(new URL("apps/greenwave/data/rome.json", root), "utf8");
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
/** Metres to the course's walls, and the metre next to it. */
function beside(x: number, z: number): [room: number, s: number] {
  let best: [number, number] = [Infinity, 0];
  points.forEach((p, i) => {
    const room = Math.hypot(p.x - x, p.z - z) - p.half;
    if (room < best[0]) best = [room, i * SPACING];
  });
  return best;
}
/** Points on the walls of all houses, a metre apart, by squares of 8 m; roads likewise. */
const [walls, roads] = [
  new Map<string, [number, number][]>(),
  new Map<string, [number, number][]>(),
];
const square = (x: number, z: number): string => `${Math.floor(x / 8)}:${Math.floor(z / 8)}`;
const found: [number, number, number][] = [];
function lay(into: typeof walls, a: number[], b: number[]): void {
  const n = Math.ceil(Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!)) || 1;
  for (let i = 0; i < n; i++) {
    const at: [number, number] = [
      a[0]! + ((b[0]! - a[0]!) * i) / n,
      a[1]! + ((b[1]! - a[1]!) * i) / n,
    ];
    const key = square(...at);
    into.set(key, [...(into.get(key) ?? []), at]);
  }
}
for (const name of await readdir(new URL("tiles/", map))) {
  const [column, row] = name.slice(0, -4).split("_").map(Number) as [number, number];
  const [x0, z0] = cornerOf(column, row);
  if (!points.some((p) => p.x > x0 - 80 && p.x < x0 + 1104 && p.z > z0 - 80 && p.z < z0 + 1104))
    continue;
  const { buildings: b, roads: r, trees } = readTile(await unpacked(`tiles/${name}`));
  const corner = (list: Int16Array, i: number): number[] => [
    x0 + list[i * 2]! / UNIT,
    z0 + list[i * 2 + 1]! / UNIT,
  ];
  let first = 0;
  for (const size of b.sizes) {
    for (let k = 0; k < size; k++)
      lay(walls, corner(b.points, first + k), corner(b.points, first + ((k + 1) % size)));
    first += size;
  }
  first = 0;
  r.sizes.forEach((size, i) => {
    for (let k = 0; k < size - 1 && r.kind[i]! <= 6; k++)
      lay(roads, corner(r.points, first + k), corner(r.points, first + k + 1));
    first += size;
  });
  for (let i = 0; i < trees.length; i += 2) {
    const [x, z] = [x0 + trees[i]! / UNIT, z0 + trees[i + 1]! / UNIT];
    const [room, s] = beside(x, z);
    if (room > 1.3 && room < 65) found.push([x, z, s]);
  }
}
const nearest = (to: typeof walls, x: number, z: number): number => {
  let best = 8;
  for (const dx of [-8, 0, 8])
    for (const dz of [-8, 0, 8])
      for (const [a, b] of to.get(square(x + dx, z + dz)) ?? [])
        best = Math.min(best, Math.hypot(a - x, b - z));
  return best;
};
/** Metres of the course with pines: round the Castel, at the Vittoriano, from the Circus to the end. */
const isPine = (s: number): boolean => (s > 1380 && s < 1760) || (s > 4350 && s < 4760) || s > 5150;
const pines = found.filter(([, , s]) => isPine(s));
/** Rows that everybody knows, from and to in metres of the course: metres between trees, off the walls, and the side. */
const ROWS = [
  [5620, 6120, 27, 7, 0],
  [6140, 6540, 22, 4.5, 0],
  [6680, 7000, 30, 9, 1],
  [7300, 8200, 24, 6, 0],
] as const;
/** What the models stand on: x, z, metres. */
const KEEP = [
  [1020, 640, 100],
  [884, 692, 20],
  [710, 438, 48],
  [771, 543, 60],
  [225, 148, 92],
  [354, 21, 36],
] as const;
for (const [from, to, every, off, one] of ROWS)
  for (let s = from; s < to; s += every)
    for (const side of one ? [one] : [-1, 1]) {
      const i = Math.round((s + (side > 0 ? every / 2 : 0)) / SPACING);
      const [a, p, b] = [points[i - 1]!, points[i]!, points[i + 1]!];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      const out = side * (p.half + off + ((i * 7) % 5) * 0.5);
      const [x, z] = [p.x - ((b.z - a.z) / long) * out, p.z + ((b.x - a.x) / long) * out];
      if (nearest(walls, x, z) < 4 || nearest(roads, x, z) < 6.5) continue;
      if (KEEP.some(([kx, kz, r]) => Math.hypot(x - kx, z - kz) < r)) continue;
      if (pines.some((q) => Math.hypot(q[0] - x, q[1] - z) < 12)) continue;
      if (beside(x, z)[0] > 3) pines.push([x, z, s]);
    }
const write = async (name: string, list: typeof found): Promise<void> => {
  const data = list.flatMap(([x, z]) => [x * 4, ground(x, z) * 10, z * 4]);
  const places = Buffer.from(Int16Array.from(data, Math.round).buffer).toString("base64");
  await writeFile(
    new URL(name, import.meta.url),
    `${JSON.stringify({ count: list.length, places })}\n`,
  );
  console.log(name, list.length);
};
await write(
  "planes.json",
  found.filter(([, , s]) => !isPine(s)),
);
await write("pines.json", pines);
