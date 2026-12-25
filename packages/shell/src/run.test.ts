import { expect, test } from "vite-plus/test";
import { frameTime } from "./run";

test("time never runs backwards, not even in the first frame", () => {
  expect(frameTime(990, 1000)).toBe(0);
  expect(frameTime(1016, 1000)).toBeCloseTo(0.016);
  expect(frameTime(9000, 1000)).toBeLessThan(0.5);
});
