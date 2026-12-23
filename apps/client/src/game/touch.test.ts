import { Button, packInput } from "@vektor/sim-wasm";
import { afterEach, expect, test } from "vite-plus/test";
import { readControls } from "./controls";
import { drag, releaseTouch, touch } from "./touch";
import { ui } from "./ui";

const devices = (keys: string[] = []) => ({
  keys: new Set(keys),
  gamepad: () => null,
  destroy() {},
});

afterEach(() => {
  releaseTouch();
  ui.menuOpen = false;
});

test("a drag steers by its distance from where the thumb came down", () => {
  expect(drag(100, 100, 50)).toEqual({ anchor: 100, steer: 0 });
  expect(drag(100, 125, 50)).toEqual({ anchor: 100, steer: 0.5 });
  expect(drag(100, 50, 50)).toEqual({ anchor: 100, steer: -1 });
});

test("a drag past full lock pulls the anchor along, so turning back answers at once", () => {
  const out = drag(100, 250, 50);
  expect(out).toEqual({ anchor: 200, steer: 1 });
  expect(drag(out.anchor, 225, 50).steer).toBe(0.5);
});

test("fingers map to a packed input", () => {
  Object.assign(touch, { steer: -0.5, throttle: 1, buttons: Button.handbrake });
  expect(readControls(devices())).toBe(packInput(-0.5, 1, 0, Button.handbrake));
});

test("keys win the steering over a resting thumb", () => {
  touch.steer = -1;
  expect(readControls(devices(["KeyD"]))).toBe(packInput(1, 0, 0, 0));
});

test("an open menu swallows touches too", () => {
  Object.assign(touch, { throttle: 1, brake: 1 });
  ui.menuOpen = true;
  expect(readControls(devices())).toBe(packInput(0, 0, 0, 0));
});

test("releasing lifts every finger", () => {
  Object.assign(touch, { steer: 1, throttle: 1, brake: 1, buttons: 3, lookBack: true });
  releaseTouch();
  expect(touch).toEqual({ steer: 0, throttle: 0, brake: 0, buttons: 0, lookBack: false });
});

test("a thumb near the screen edge still reaches full lock towards it", () => {
  expect(drag(30, 6, 56, 24)).toEqual({ anchor: 30, steer: -1 });
  expect(drag(30, 86, 56, 24).steer).toBe(1);
});
