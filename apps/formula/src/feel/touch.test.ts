import { expect, test } from "vite-plus/test";
import { drag, pedals, uncurve } from "./touch";

test("the anchor follows a thumb past the rim, and reaches full lock near an edge", () => {
  expect(drag(100, 128, 56)).toEqual({ anchor: 100, steer: 0.5 });
  expect(drag(100, 250, 56)).toEqual({ anchor: 194, steer: 1 });
  expect(drag(30, 6, 56, 24)).toEqual({ anchor: 30, steer: -1 });
});

test("with the automatic throttle only the brake lifts it", () => {
  expect(pedals(true, false, false)).toEqual({ throttle: 1, brake: 0 });
  expect(pedals(true, false, true)).toEqual({ throttle: 0, brake: 1 });
  expect(pedals(false, false, false)).toEqual({ throttle: 0, brake: 0 });
  expect(pedals(false, true, true)).toEqual({ throttle: 0, brake: 1 });
});

test("undoes the curve that the hands put on, so that a tilt is curved once", () => {
  expect(uncurve(0.125) ** 1.5).toBeCloseTo(0.125);
  expect(uncurve(-1)).toBe(-1);
});
