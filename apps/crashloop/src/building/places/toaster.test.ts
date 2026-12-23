import { expect, test } from "vite-plus/test";
import { popped } from "./toaster";

test("the toast jumps up, settles, and goes down again", () => {
  expect(popped(0)).toBe(0);
  expect(popped(0.22)).toBeCloseTo(1.25);
  expect(popped(5)).toBeCloseTo(1);
  expect(popped(20)).toBe(0);
  // It never leaves the toaster, whose slot is half a metre deep.
  for (let t = 0; t < 30; t += 0.05) {
    expect(popped(t)).toBeGreaterThanOrEqual(0);
    expect(popped(t)).toBeLessThanOrEqual(1.25);
  }
});
