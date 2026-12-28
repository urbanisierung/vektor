/** Makes data/<city>.json, and the same for crates/greenwave, out of the map: `pnpm --filter @vektor/greenwave course [city ...]` */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { MODELLED } from "@vektor/newyork/modelled";
import { COLUMNS, HALF, MARKED, readLand, readTile, TILE } from "@vektor/newyork/tile";
import type { Way } from "../src/cities/city.ts";
import { packCourse, simFile, SPACING } from "../src/course/course.ts";
import { courseFrom } from "../src/course/make.ts";

const wanted = process.argv.slice(2);
const cities = [
  "new-york",
  "san-francisco",
  "paris",
  "london",
  "tokyo",
  "chicago",
  "hong-kong",
  "rome",
  "sydney",
  "vienna",
];
for (const city of cities.filter((c) => wanted.length === 0 || wanted.includes(c))) {
  const map = new URL(
    city === "new-york"
      ? "../../../packages/newyork/data/"
      : `../../../packages/cities/data/${city}/`,
    import.meta.url,
  );
  const open = async (name: string) =>
    new Uint8Array(gunzipSync(await readFile(new URL(name, map))));
  const { WAY } = (await import(`../src/cities/${city}/way.ts`)) as { WAY: Way };
  const { sizes } = JSON.parse(await readFile(new URL("index.json", map), "utf8")) as {
    sizes: number[];
  };
  // A tile more to all sides than the waypoints need.
  const span = (k: 0 | 1): [number, number] => {
    const at = WAY.waypoints.map((p) => Math.floor((p[k] + HALF) / TILE));
    return [Math.min(...at) - 1, Math.max(...at) + 1];
  };
  const [[c0, c1], [r0, r1]] = [span(0), span(1)];
  const tiles = [];
  for (let row = r0; row <= r1; row++)
    for (let column = c0; column <= c1; column++)
      if (sizes[row * COLUMNS + column])
        tiles.push({ column, row, tile: readTile(await open(`tiles/${column}_${row}.bin`)) });
  const course = courseFrom(
    tiles,
    readLand(await open("land.bin")),
    WAY,
    city === "new-york" ? MODELLED : MARKED,
  );
  await writeFile(
    new URL(`../data/${city}.json`, import.meta.url),
    `${JSON.stringify(packCourse(course)).replaceAll("],", "],\n")}\n`,
  );
  const crate = new URL("../../../crates/greenwave/courses/", import.meta.url);
  await mkdir(crate, { recursive: true });
  await writeFile(new URL(`${city}.bin`, crate), simFile(course));
  const { points, signals } = course;
  const room = points.map(({ half }) => half);
  const slope = points.slice(1).map((p, i) => Math.abs(p.y - points[i]!.y) / SPACING);
  console.log(
    `${city}: ${course.length} m, ${signals.length} signals, room ${Math.min(...room).toFixed(1)} to ${Math.max(...room).toFixed(1)} m a side, ${(Math.max(...slope) * 100).toFixed(0)} % at the steepest`,
  );
  points.forEach((p, i) => {
    if (p.half < 3.5 && !(points[i - 1] && points[i - 1]!.half < 3.5))
      console.log(`  narrow at ${i * SPACING} m: ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
  });
}
