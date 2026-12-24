import { expect, test } from "vite-plus/test";
import { Aircraft, Flag } from "@vektor/hudson-wasm";
import {
  curve,
  DEAD,
  lean,
  RANGE,
  releaseTouch,
  slide,
  TRAVEL,
  stick,
  tilt,
  touch,
  useful,
} from "./touch";

test("the floating stick follows a thumb past its rim, down is positive", () => {
  expect(stick(100, 100, 100 + RANGE / 2, 100)).toMatchObject({ ax: 100, x: 0.5, y: 0 });
  expect(stick(100, 100, 100, 100 + RANGE * 2)).toMatchObject({ ay: 100 + RANGE, x: 0, y: 1 });
});

test("the throttle slides from where it stood, and small slips do nothing", () => {
  expect(slide(0.5, 4)).toBe(0.5);
  expect(slide(0.5, -TRAVEL / 4 - 8)).toBeCloseTo(0.75);
  expect(slide(0.5, TRAVEL * 2)).toBe(0);
  expect(slide(0.5, -TRAVEL * 2)).toBe(1);
});

test("tilt is read along the screen, however the phone is turned", () => {
  // Portrait: right edge down rolls right, top raised is nose up.
  expect(lean(0, 20, 0).roll).toBeCloseTo(20);
  expect(lean(30, 0, 0).pitch).toBeCloseTo(30);
  // Landscape, top of the phone to the left.
  expect(lean(10, -40, 90).roll).toBeGreaterThan(5);
  expect(lean(0, -40, 90).pitch).toBeCloseTo(40);
  // Landscape the other way.
  expect(lean(10, 40, 270).roll).toBeLessThan(-5);
  expect(lean(0, 40, 270).pitch).toBeCloseTo(40);
  // Held past upright, gamma flips sign; the answer does not jump.
  expect(lean(180, 80, 90).pitch).toBeCloseTo(100);
});

test("tilt steers from the way the phone was first held", () => {
  expect(tilt(0, 40, 40)).toEqual({ roll: 0, pitch: 0 });
  expect(tilt(1, 41, 40)).toEqual({ roll: 0, pitch: 0 });
  expect(tilt(90, 90, 40)).toEqual({ roll: 1, pitch: 1 });
  expect(tilt(-90, -10, 40)).toEqual({ roll: -1, pitch: -1 });
});

test("release lets everything go", () => {
  Object.assign(touch, { roll: 1, pitch: 1, rudder: 1, throttle: 1, buttons: 3, menu: true });
  releaseTouch();
  const off = { roll: 0, pitch: 0, rudder: 0, throttle: null, buttons: 0, menu: false };
  expect(touch).toMatchObject(off);
});

test("a thumb is fine near the middle and still reaches full", () => {
  expect(curve(0)).toBe(0);
  expect(curve(DEAD)).toBe(0);
  expect(curve(-DEAD / 2)).toBe(0);
  expect(curve(1)).toBe(1);
  expect(curve(-1)).toBe(-1);
  expect(curve(0.5)).toBeGreaterThan(0);
  expect(curve(0.5)).toBeLessThan(0.35);
  expect(curve(-0.5)).toBe(-curve(0.5));
});

test("a lever dragged directly has its own travel and no slip", () => {
  expect(slide(0.5, -50, 200, 0)).toBeCloseTo(0.75);
});

test("only the buttons that do something are offered", () => {
  expect(useful(Aircraft.light, Flag.touches, 0)).toEqual({ flaps: true, brakes: true });
  expect(useful(Aircraft.light, 0, 5)).toEqual({ flaps: true, brakes: true });
  expect(useful(Aircraft.light, 0, 200)).toEqual({ flaps: true, brakes: false });
  // Over water there is nothing to brake on; floats and skids have no brakes at all.
  expect(useful(Aircraft.light, Flag.floats, 0).brakes).toBe(false);
  expect(useful(Aircraft.sea, Flag.touches, 0)).toEqual({ flaps: true, brakes: false });
  expect(useful(Aircraft.heli, Flag.touches, 0)).toEqual({ flaps: false, brakes: false });
});
