import { expect, test } from "vite-plus/test";
import { gridFor, MAX_CAPTURES } from "./volumeplan";

test("captures stand inside the box, evenly", () => {
  const { min, step, count, total } = gridFor([-24, 0, -24], [24, 14, 24], 2.4);
  expect(count).toEqual([20, 6, 20]);
  expect(total).toBe(2400);
  for (let c = 0; c < 3; c++) {
    const last = min[c]! + step[c]! * (count[c]! - 1);
    expect(min[c]! + last).toBeCloseTo([0, 14, 0][c]!, 5);
  }
});

test("a large box is spaced wider, a flat one keeps a layer", () => {
  expect(gridFor([0, 0, 0], [200, 30, 200], 2.4).total).toBeLessThanOrEqual(MAX_CAPTURES);
  expect(gridFor([0, 0, 0], [10, 0.5, 10], 2.4).count[1]).toBe(1);
});
