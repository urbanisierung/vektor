import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vite-plus/test";
import { areaOf } from "../pitch";
import { cornerOf, readTile, type Tile, UNIT } from "../tile";
import { dress } from "./paris";

const load = (column: number, row: number): Tile =>
  readTile(
    new Uint8Array(
      gunzipSync(
        readFileSync(
          new URL(`../../../cities/data/paris/tiles/${column}_${row}.bin`, import.meta.url),
        ),
      ),
    ),
  );
/** First corner of each building, in metres from the origin. */
function corners({ buildings: { rings, sizes, points } }: Tile, column: number, row: number) {
  const [x0, z0] = cornerOf(column, row);
  let [ring, at] = [0, 0];
  return Array.from(rings, (count) => {
    const p = [x0 + points[at * 2]! / UNIT, z0 + points[at * 2 + 1]! / UNIT] as const;
    for (let r = 0; r < count; r++) at += sizes[ring++]!;
    return p;
  });
}

it("gives most houses a front of stone, and the same one on every load", () => {
  const [a, b] = [dress(load(20, 19), 20, 19), dress(load(20, 19), 20, 19)];
  expect(a.buildings.kind).toEqual(b.buildings.kind);
  expect(a.things).toEqual(b.things);
  const own = a.buildings.kind.filter((k) => k >= 80 && k < 90);
  expect(own.length / a.buildings.kind.length).toBeGreaterThan(0.5);
  a.buildings.kind.forEach((k, i) => {
    // Without a colour of its own a house of these kinds is black.
    if (k >= 64) expect(a.buildings.colour[i]).not.toBe(0);
  });
  expect(a.things!.length).toBeGreaterThan(1000);
});
it("raises the wings of the Louvre", () => {
  const [column, row] = [20, 20];
  const tile = load(column, row);
  const at = corners(tile, column, row);
  const low = Array.from(tile.buildings.top);
  dress(tile, column, row);
  const raised = low.flatMap((top, i) => (tile.buildings.top[i]! > top ? [i] : []));
  expect(raised.length).toBeGreaterThan(3);
  for (const i of raised) expect(Math.hypot(at[i]![0] - 950, at[i]![1] - 60)).toBeLessThan(500);
});
it("lets both tracks of the metro cross the river at one height", () => {
  const [column, row] = [18, 21];
  const { points, height, kind, sizes } = dress(load(column, row), column, row).roads;
  const [x0, z0] = cornerOf(column, row);
  let [at, seen] = [0, 0];
  sizes.forEach((size, r) => {
    for (let i = at; i < at + size; i++) {
      const [x, z] = [x0 + points[i * 2]! / UNIT, z0 + points[i * 2 + 1]! / UNIT];
      if (kind[r] !== 10 || Math.hypot(x + 2530, z - 676) > 100) continue;
      expect(height[i]).toBe(498);
      seen++;
    }
    at += size;
  });
  expect(seen).toBeGreaterThan(1);
});
it("leaves no house without windows", () => {
  const { buildings } = dress(load(18, 18), 18, 18);
  const { kind, mark, points, rings, sizes, top } = buildings;
  let [ring, at] = [0, 0];
  const bare = Array.from(rings, (count, i) => {
    const area = areaOf(Array.from(points.subarray(at * 2, (at + sizes[ring]!) * 2))) / 2;
    for (let r = 0; r < count; r++) at += sizes[ring++]!;
    return kind[i]! < 64 && top[i]! > 80 && !mark[i] && area > 45 * UNIT * UNIT;
  });
  expect(bare.filter(Boolean)).toHaveLength(0);
});
