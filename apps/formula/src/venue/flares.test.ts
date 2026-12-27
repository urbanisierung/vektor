import { Course, Phase } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { burning } from "./flares";

test("torches burn on the grid, die down after the start and burn again from the flag on", () => {
  expect(burning(Phase.lights, 900, 0)).toBe(1);
  expect(burning(Phase.race, 0, 0)).toBe(1);
  expect(burning(Phase.race, 750, 0)).toBeCloseTo(0.5);
  expect(burning(Phase.race, 6000, 0)).toBe(0);
  expect(burning(Phase.race, 6000, Course.chequered)).toBe(1);
  expect(burning(Phase.trial, 0, 0)).toBe(0);
});
