import { expect, test } from "vite-plus/test";
import { dance } from "./boulevard";

test("jets never vanish, never pass their height, and end every figure low", () => {
  for (let time = 0; time < 60; time += 0.37)
    for (let i = 0; i < 40; i++) {
      expect(dance(i, time)).toBeGreaterThan(0.05);
      expect(dance(i, time)).toBeLessThan(1.5);
    }
  expect(dance(3, 12)).toBeCloseTo(0.12, 5);
});
