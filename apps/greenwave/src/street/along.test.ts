import { expect, test } from "vite-plus/test";
import { placeAt } from "../course/course";
import { NEW_YORK } from "../course/new-york";
import { along, merge, wide } from "./along";

test("right is right, up is up, and the middle is the course", () => {
  const road = along(NEW_YORK);
  for (const s of [10, 480, 1442, 5000, 8200, 9400]) {
    const [x, y, z, way] = placeAt(NEW_YORK, s, [0, 0, 0, 0]);
    const at = road.at([s, 0, s, 3]);
    expect(Math.hypot(at[0]! - x, at[1]! - y, at[2]! - z)).toBeLessThan(0.01);
    // In a bend the way of the four metres ahead and that of the point differ.
    const side = (at[8]! - at[0]!) * -Math.cos(way) + (at[10]! - at[2]!) * Math.sin(way);
    expect(side).toBeGreaterThan(2.6);
    expect(at[4]).toBeGreaterThan(0.95);
  }
});

test("a merged mesh points into its own vertices", () => {
  const one = { vertices: new Float32Array(24), indices: Uint32Array.of(0, 1, 2) };
  expect([...merge([one, one]).indices]).toEqual([0, 1, 2, 3, 4, 5]);
});

test("there is room for two cars side by side everywhere", () => {
  // The ramps of the bridge are the narrowest.
  for (let s = 0; s < NEW_YORK.length; s += 4)
    expect(wide(NEW_YORK, s)).toBeGreaterThan(s > 7400 && s < 9200 ? 3.1 : 4.5);
});
