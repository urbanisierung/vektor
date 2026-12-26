/** Makes data/new-york.json, and the same for crates/greenwave, out of the map: `pnpm --filter @vektor/greenwave course` */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { readLand, readTile } from "@vektor/newyork/tile";
import { packCourse, simFile } from "../src/course/course.ts";
import { courseFrom, type Waypoint } from "../src/course/make.ts";

const WAYPOINTS: readonly Waypoint[] = [
  [-1053, -4090], // Broadway below Columbus Circle
  [-1308, -3109], // Times Square
  [-1434, -2832], // 42nd Street
  [-1029, -2576], // Fifth Avenue
  [-1232, -2043], // Empire State Building
  [-1662, -1233], // Flatiron
  [-2261, 511], // Broadway at Houston Street
  [-2691, 1222], // Canal Street
  [-2143, 1565], // Manhattan Bridge
  [-1255, 3690], // Flatbush Avenue, Brooklyn
];
const map = new URL("../../../packages/newyork/data/", import.meta.url);
const open = async (name: string) => new Uint8Array(gunzipSync(await readFile(new URL(name, map))));

const tiles = [];
for (let row = 14; row < 26; row++)
  for (let column = 16; column < 21; column++)
    tiles.push({ column, row, tile: readTile(await open(`tiles/${column}_${row}.bin`)) });
const course = courseFrom(tiles, readLand(await open("land.bin")), WAYPOINTS, [
  // Over the Bowery, from Canal Street onto the plaza of the bridge.
  [
    [-2198, 1525],
    [-2143, 1565],
  ],
]);
await writeFile(
  new URL("../data/new-york.json", import.meta.url),
  `${JSON.stringify(packCourse(course)).replaceAll("],", "],\n")}\n`,
);
const crate = new URL("../../../crates/greenwave/courses/", import.meta.url);
await mkdir(crate, { recursive: true });
await writeFile(new URL("new-york.bin", crate), simFile(course));
const room = course.points.map(({ half }) => half);
console.log(
  `${course.length} m, ${course.signals.length} signals, room ${Math.min(...room).toFixed(1)} to ${Math.max(...room).toFixed(1)} m a side`,
);
