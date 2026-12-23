import { expect, test } from "vite-plus/test";
import { TOWERS } from "./map-data";
import { nearSight, SIGHTS } from "./sights";

const empire = SIGHTS.find((s) => s.id === "empire-state")!;

test("about sixteen sights, two sentences each, on the map", () => {
  expect(SIGHTS.length).toBeGreaterThanOrEqual(16);
  expect(new Set(SIGHTS.map((s) => s.id)).size).toBe(SIGHTS.length);
  for (const s of SIGHTS) {
    expect(s.about.split(/(?<=\.)\s+(?=[A-Z])/), s.id).toHaveLength(2);
    expect(Math.max(Math.abs(s.x), Math.abs(s.z))).toBeLessThan(20480);
  }
});

test("the places agree with the map's own tall buildings", () => {
  expect(Math.hypot(empire.x + 1321, empire.z + 2048)).toBeLessThan(100);
});

test("of the World Trade Center only the memorial is a sight", () => {
  const close = SIGHTS.filter((s) => Math.hypot(s.x - TOWERS.x, s.z - TOWERS.z) < TOWERS.radius);
  expect(close.map((s) => s.id)).toEqual(["memorial"]);
  expect(close[0]!.height).toBe(0);
});

test("a sight appears when near and stays until well away", () => {
  const { x, z } = empire;
  expect(nearSight(x - 700, z, 200)).toBeNull();
  expect(nearSight(x - 500, z, 200)).toBe(empire);
  expect(nearSight(x - 700, z, 200, empire)).toBe(empire);
  expect(nearSight(x - 900, z, 200, empire)).toBeNull();
  expect(nearSight(x, z, empire.height + 900)).toBeNull();
});
