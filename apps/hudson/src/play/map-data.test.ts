import { describe, expect, test } from "vite-plus/test";
import {
  clampView,
  clearOfTowers,
  MAP_HALF,
  PLACES,
  panBy,
  TOWERS,
  toCanvas,
  toCity,
  visibleTiles,
  type View,
  zoomAt,
} from "./map-data";

const view = (): View => ({ x: 0, z: 0, scale: 0.1, width: 800, height: 600 });

test("the middle of the canvas is the middle of the view, north up", () => {
  expect(toCanvas(view(), 0, 0)).toEqual([400, 300]);
  expect(toCanvas(view(), 1000, -1000)).toEqual([500, 200]);
  expect(toCity(view(), 500, 200)).toEqual([1000, -1000]);
});

test("zoom keeps the point under the pointer", () => {
  const v = view();
  const before = toCity(v, 100, 50);
  zoomAt(v, 100, 50, 2);
  expect(v.scale).toBeCloseTo(0.2);
  expect(toCity(v, 100, 50)[0]).toBeCloseTo(before[0]);
  expect(toCity(v, 100, 50)[1]).toBeCloseTo(before[1]);
});

test("zoom and pan stay within the map", () => {
  const v = view();
  zoomAt(v, 400, 300, 1e-9);
  expect(v.scale).toBeCloseTo(600 / (2 * MAP_HALF));
  zoomAt(v, 400, 300, 1e9);
  expect(v.scale).toBe(2);
  panBy(v, 1e9, -1e9);
  expect([v.x, v.z]).toEqual([MAP_HALF, -MAP_HALF]);
  v.x = Number.NaN;
  clampView(v);
  expect(v.x).toBe(0);
});

test("visible tiles cover the view, nearest first, inside the map", () => {
  const tiles = visibleTiles(view());
  expect(tiles).toHaveLength(8 * 6);
  expect([19, 20]).toContain(tiles[0]!.column);
  const corner = visibleTiles({ ...view(), x: MAP_HALF, z: MAP_HALF });
  expect(corner.every((t) => t.column < 40 && t.row < 40)).toBe(true);
});

test("no goal between or close to the towers", () => {
  const [x, z] = clearOfTowers(TOWERS.x + 10, TOWERS.z);
  expect(Math.hypot(x - TOWERS.x, z - TOWERS.z)).toBeCloseTo(TOWERS.radius);
  expect(z).toBeCloseTo(TOWERS.z);
  const middle = clearOfTowers(TOWERS.x, TOWERS.z);
  expect(Math.hypot(middle[0] - TOWERS.x, middle[1] - TOWERS.z)).toBeCloseTo(TOWERS.radius);
  expect(clearOfTowers(0, 0)).toEqual([0, 0]);
});

describe("names", () => {
  test("about thirty, each once, on the map, both kinds", () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(PLACES.map((p) => p.name)).size).toBe(PLACES.length);
    for (const p of PLACES) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(MAP_HALF);
    expect(new Set(PLACES.map((p) => p.water))).toEqual(new Set([true, false]));
  });
});
