import { expect, test } from "vite-plus/test";
import { aim, RANGE, releaseTouch, stick, touch } from "./touch";

test("the floating stick follows a thumb past its rim", () => {
  expect(stick(100, 100, 100 + RANGE / 2, 100)).toMatchObject({ ax: 100, x: 0.5, y: 0 });
  expect(stick(100, 100, 100, 0)).toMatchObject({ ay: RANGE, x: 0, y: 1 });
});

test("a drag picks within the unit circle, up is positive", () => {
  expect(aim(0, -RANGE / 2)).toEqual({ x: 0, y: 0.5 });
  expect(aim(RANGE * 4, 0)).toEqual({ x: 1, y: -0 });
});

test("release lets everything go", () => {
  Object.assign(touch, { x: 1, y: 1, buttons: 3, lookX: 4, lookY: 5, hour: true });
  releaseTouch();
  expect(touch).toMatchObject({ x: 0, y: 0, buttons: 0, lookX: 0, lookY: 0, hour: false });
});
