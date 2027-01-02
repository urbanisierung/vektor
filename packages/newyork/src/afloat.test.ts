/** No house stands in the water: the map has houseboats and river baths among its houses, and they once got the height of those on the quay. */
import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vite-plus/test";
import { Area, readTile, type Rings, UNIT } from "./tile";

const cities = new URL("../../cities/data/", import.meta.url);
/**
 * Higher than a boat and really there: halls on piers that the map has not drawn, tanks in their basins, rows on stilts, towers of bridges, moored
 * ships. The older maps, not made again since `afloat` in tool/build.py, have a few boats among them. More must not come without a look.
 */
const KNOWN: Readonly<Record<string, number>> = {
  "new-york": 61,
  allgaeu: 2,
  amsterdam: 31,
  barcelona: 9,
  chicago: 2,
  cinqueterre: 2,
  cologne: 5,
  costabrava: 5,
  "hong-kong": 14,
  iledefrance: 8,
  jungfrau: 2,
  karlsruhe: 98,
  latium: 9,
  london: 39,
  loreley: 3,
  paris: 8,
  riviera: 2,
  rome: 9,
  "san-francisco": 10,
  sydney: 7,
  tokyo: 7,
  venice: 4,
  vienna: 8,
};
/** Decimetres. */
const BOAT = 60;
/** Parts of a building from here up hang in the air. */
const HANGS = 30;

interface Shape {
  rings: Int16Array[];
  box: [number, number, number, number];
}
function shapes({ rings, sizes, points }: Rings): Shape[] {
  let [ring, point] = [0, 0];
  return Array.from(rings, (n) => {
    const all: Int16Array[] = [];
    for (let r = 0; r < n; r++) {
      const size = sizes[ring++]!;
      all.push(points.subarray(point * 2, (point + size) * 2));
      point += size;
    }
    const box: Shape["box"] = [Infinity, Infinity, -Infinity, -Infinity];
    all[0]!.forEach((v, i) => {
      box[i % 2] = Math.min(box[i % 2]!, v);
      box[2 + (i % 2)] = Math.max(box[2 + (i % 2)]!, v);
    });
    return { rings: all, box };
  });
}
function holds({ rings }: Shape, x: number, z: number): boolean {
  let inside = false;
  for (const p of rings)
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const [a, b] = [p[i + 1]!, p[j + 1]!];
      if (a > z !== b > z && x < ((p[j]! - p[i]!) * (z - a)) / (b - a) + p[i]!) inside = !inside;
    }
  return inside;
}

const at = (v: number, tile: number) => Math.round(v / UNIT + tile * 1024 - 20480);

/** What of a tile's high buildings stands for more than four fifths in the water: x, z, metres. */
function inTheWater(name: string, bytes: Uint8Array<ArrayBuffer>): string[] {
  const { buildings, areas } = readTile(bytes);
  // Painted in this order.
  const ground = shapes(areas)
    .map((shape, i) => ({ shape, kind: areas.kind[i]! }))
    .filter(({ kind }) => kind === Area.water || kind === Area.pier);
  if (ground.length === 0) return [];
  const [column, row] = name.split(/[_.]/).map(Number) as [number, number];
  return shapes(buildings).flatMap((house, i) => {
    if (buildings.top[i]! <= BOAT || buildings.base[i]! >= HANGS || buildings.mark[i]) return [];
    const [x0, z0, x1, z1] = house.box;
    const under = ground.filter(
      ({ shape: { box } }) => box[0] < x1 && box[2] > x0 && box[1] < z1 && box[3] > z0,
    );
    if (under.length === 0) return [];
    let [all, wet] = [0, 0];
    for (let k = 0; k < 64; k++) {
      const x = x0 + (((k % 8) + 0.5) / 8) * (x1 - x0);
      const z = z0 + ((Math.floor(k / 8) + 0.5) / 8) * (z1 - z0);
      if (!holds(house, x, z)) continue;
      all++;
      if (under.findLast(({ shape }) => holds(shape, x, z))?.kind === Area.water) wet++;
    }
    if (wet <= all * 0.8) return [];
    return `${at((x0 + x1) / 2, column)}, ${at((z0 + z1) / 2, row)}: ${buildings.top[i]! / 10} m`;
  });
}

const places = readdirSync(cities, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => [entry.name, new URL(`${entry.name}/tiles/`, cities)] as const);

it.each([["new-york", new URL("../data/tiles/", import.meta.url)] as const, ...places])(
  "%s",
  { timeout: 60_000 },
  (id, folder) => {
    const found = readdirSync(folder).flatMap((name) =>
      inTheWater(name, new Uint8Array(gunzipSync(readFileSync(new URL(name, folder))))),
    );
    expect(found.length, found.join("\n")).toBe(KNOWN[id] ?? 0);
  },
);
