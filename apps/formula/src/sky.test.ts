import { expect, test } from "vite-plus/test";
import { cloudy, HOURS } from "./sky";

test("clouds come before the rain and close when it falls", () => {
  expect(cloudy(0, 0)).toBe(0);
  expect(cloudy(0, 0.3)).toBeGreaterThan(0.5);
  expect(cloudy(0, 1)).toBeLessThan(1);
  expect(cloudy(0.3, 0)).toBe(1);
});

test("the sun stands above the ranges in every hour but dusk", () => {
  for (const [name, { up }] of Object.entries(HOURS))
    if (name !== "dusk") expect(up).toBeGreaterThan(10);
});
