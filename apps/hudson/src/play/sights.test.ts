import { expect, test } from "vite-plus/test";
import { nearSight, QUIET_SIGHTS, SIGHTS } from "./sights";

const empire = SIGHTS.find((s) => s.id === "empire-state")!;

test("the places agree with the map's own tall buildings", () => {
  expect(Math.hypot(empire.x + 1321, empire.z + 2048)).toBeLessThan(100);
});

test("the World Trade Center is named, never a sight to find", () => {
  expect(QUIET_SIGHTS.map((s) => s.id).toSorted()).toEqual(["memorial", "one-world-trade"]);
  expect(SIGHTS.filter((s) => QUIET_SIGHTS.includes(s))).toEqual([]);
});

test("a sight appears when near and stays until well away", () => {
  const { x, z } = empire;
  expect(nearSight(x - 700, z, 200, null, [empire])).toBeNull();
  expect(nearSight(x - 500, z, 200, null, [empire])).toBe(empire);
  expect(nearSight(x - 700, z, 200, empire, [empire])).toBe(empire);
  expect(nearSight(x - 900, z, 200, empire, [empire])).toBeNull();
  expect(nearSight(x, z, empire.height + 900, null, [empire])).toBeNull();
});
