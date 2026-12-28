import { expect, test } from "vite-plus/test";
import { steaming, wallAt } from "./storm";

test("the wall arrives with the rain that the forecast tells, and leaves on the other side", () => {
  let at = 6000;
  const run = (seconds: number, rain: number, soon: number): void => {
    for (let t = 0; t < seconds * 10; t++) at = wallAt(at, rain, soon, 0.1);
  };
  run(60, 0, 0);
  expect(at).toBe(6000);
  run(60, 0, 0.6);
  expect(at).toBeCloseTo(3000, 0);
  run(60, 0, 0.6);
  expect(at).toBe(700);
  run(60, 0.6, 0.6);
  expect(at).toBe(0);
  run(60, 0, 0);
  expect(at).toBeCloseTo(-3000, 0);
  run(80, 0, 0);
  expect(at).toBe(6000);
});

test("a wet road steams only once the rain is over", () => {
  expect(steaming(0.8, 0.5)).toBe(0);
  expect(steaming(0.8, 0)).toBe(1);
  expect(steaming(0.02, 0)).toBe(0);
});
