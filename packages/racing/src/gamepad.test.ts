import { expect, test } from "vite-plus/test";
import { shapeStick, shapeTrigger } from "./gamepad";

test("a stick is still in its dead zone, starts from nothing and is full at the end", () => {
  expect(shapeStick(0.08)).toBe(0);
  expect(shapeStick(-0.05)).toBe(0);
  expect(shapeStick(0.0801)).toBeLessThan(0.001);
  expect(shapeStick(1)).toBe(1);
  expect(shapeStick(-1)).toBe(-1);
  expect(shapeStick(1.2)).toBe(1);
  expect(shapeStick(0.54, 0.08, 1)).toBeCloseTo(0.5);
  expect(shapeStick(-0.54, 0.08, 2)).toBeCloseTo(-0.25);
});

test("a trigger has a small dead zone", () => {
  expect(shapeTrigger(0.02)).toBe(0);
  expect(shapeTrigger(1)).toBe(1);
  expect(shapeTrigger(0.515)).toBeCloseTo(0.5);
});
