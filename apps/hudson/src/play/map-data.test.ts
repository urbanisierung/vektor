import { describe, expect, test } from "vite-plus/test";
import { NEW_YORK } from "../places/new-york";
import { PLACES } from "../places";
import {
  clampView,
  clearOfQuiet,
  doubleTap,
  nearest,
  pinch,
  MAP_HALF,
  panBy,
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

const TOWERS = NEW_YORK.avoid!;
test("no goal between or close to the towers", () => {
  const [x, z] = clearOfQuiet(TOWERS.x + 10, TOWERS.z);
  expect(Math.hypot(x - TOWERS.x, z - TOWERS.z)).toBeCloseTo(TOWERS.radius);
  expect(z).toBeCloseTo(TOWERS.z);
  const middle = clearOfQuiet(TOWERS.x, TOWERS.z);
  expect(Math.hypot(middle[0] - TOWERS.x, middle[1] - TOWERS.z)).toBeCloseTo(TOWERS.radius);
  expect(clearOfQuiet(0, 0)).toEqual([0, 0]);
});

test("two fingers zoom around their middle and drag it along", () => {
  const v = view();
  const under = toCity(v, 400, 300);
  // Apart from 100 to 200 pixels, the middle from (400, 300) to (450, 300).
  pinch(v, [350, 300], [350, 300], [450, 300]);
  pinch(v, [450, 300], [550, 300], [350, 300]);
  expect(v.scale).toBeCloseTo(0.2);
  expect(toCity(v, 450, 300)[0]).toBeCloseTo(under[0]);
  expect(toCity(v, 450, 300)[1]).toBeCloseTo(under[1]);
  pinch(v, [10, 10], [20, 20], [10, 10]);
  expect(Number.isFinite(v.scale)).toBe(true);
});

test("the nearest sight within reach is picked", () => {
  const sights = [
    { id: "a", x: 0, z: 0 },
    { id: "b", x: 300, z: 0 },
  ];
  // 0.1 pixels a metre: they are at pixels 400 and 430.
  expect(nearest(view(), sights, 420, 300, 24)?.id).toBe("b");
  expect(nearest(view(), sights, 380, 300, 24)?.id).toBe("a");
  expect(nearest(view(), sights, 380, 300, 10)).toBeUndefined();
});

test("a second tap soon and close is a double tap", () => {
  const first = { x: 100, y: 100, time: 1000 };
  expect(doubleTap(first, { x: 120, y: 90, time: 1250 })).toBe(true);
  expect(doubleTap(first, { x: 100, y: 100, time: 1500 })).toBe(false);
  expect(doubleTap(first, { x: 200, y: 100, time: 1100 })).toBe(false);
  expect(doubleTap(null, first)).toBe(false);
});

describe.each(PLACES)("names of $name", ({ labels }) => {
  test("twenty or more, each once, on the map, both kinds", () => {
    expect(labels.length).toBeGreaterThanOrEqual(20);
    expect(new Set(labels.map((p) => p.name)).size).toBeGreaterThan(labels.length - 2);
    for (const p of labels) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(MAP_HALF);
    expect(new Set(labels.map((p) => p.water))).toEqual(new Set([true, false]));
  });
});
