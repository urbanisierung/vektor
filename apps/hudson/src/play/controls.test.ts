import { Button } from "@vektor/hudson-wasm";
import type { Controls } from "@vektor/shell";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { createControls, rumble } from "./controls";
import { defaultSettings } from "./settings";
import { lever, releaseTouch, touch } from "./touch";

afterEach(() => {
  releaseTouch();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup() {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const settings = defaultSettings();
  const keys = new Set<string>();
  const pad = {
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  };
  const controls = createControls(
    { keys, gamepad: () => pad as unknown as Gamepad, destroy() {} },
    settings,
  );
  const out: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  /** One frame of 0.1 s, as roll, nose up, nose right, throttle. */
  const read = (spring = false) => {
    now += 100;
    controls.read(out, spring);
    return {
      roll: out.x,
      pitch: 0 - out.y,
      rudder: 0 - out.yaw / (Math.PI / 2),
      throttle: out.pitch / (Math.PI / 2),
      buttons: out.buttons,
    };
  };
  const press = (i: number, value = 1) => Object.assign(pad.buttons[i]!, { pressed: true, value });
  return { settings, keys, pad, press, controls, read };
}

test("keys move the stick by and by, both layouts", () => {
  const h = setup();
  for (const k of ["ArrowRight", "KeyS", "KeyE", "ShiftLeft", "Space", "KeyF"]) h.keys.add(k);
  const first = h.read();
  expect(first.roll).toBeCloseTo(0.35);
  expect(first.pitch).toBeCloseTo(0.35);
  expect(first.rudder).toBeCloseTo(0.35);
  expect(first.throttle).toBeCloseTo(0.7);
  expect(first.buttons).toBe(Button.brakes | Button.flapsDown);
  h.keys.clear();
  for (const k of ["KeyA", "ArrowUp", "KeyQ", "ControlLeft", "KeyR"]) h.keys.add(k);
  h.read();
  const back = h.read();
  expect(back.roll).toBeLessThan(0);
  expect(back.pitch).toBeLessThan(0);
  expect(back.rudder).toBeLessThan(0);
  expect(back.throttle).toBeCloseTo(0.6);
  expect(back.buttons).toBe(Button.flapsUp);
});

test("pad: dead zone, sticks, triggers, bumpers", () => {
  const h = setup();
  h.pad.axes = [0.05, -0.05, 0.05, 0];
  expect(h.read()).toMatchObject({ roll: 0, pitch: 0, rudder: 0 });
  h.pad.axes = [1, -1, 1, 0];
  h.press(7);
  h.press(5);
  const out = h.read();
  expect(out).toMatchObject({ roll: 1, pitch: -1, buttons: Button.flapsDown });
  expect(out.rudder).toBeCloseTo(1);
  expect(out.throttle).toBeCloseTo(0.7);
  h.pad.buttons[7]!.value = h.pad.buttons[5]!.value = 0;
  h.pad.buttons[5]!.pressed = false;
  h.press(6);
  h.press(4);
  h.press(0);
  const less = h.read();
  expect(less.throttle).toBeCloseTo(0.65);
  expect(less.buttons).toBe(Button.flapsUp | Button.brakes);
});

test("touch steers, sets the throttle once and holds buttons", () => {
  const h = setup();
  Object.assign(touch, { roll: 0.5, pitch: -0.5, rudder: 0.25, throttle: 0.2 });
  touch.buttons = Button.brakes;
  const out = h.read();
  expect(out).toMatchObject({ roll: 0.5, pitch: -0.5, buttons: Button.brakes });
  expect(out.rudder).toBeCloseTo(0.25);
  expect(out.throttle).toBeCloseTo(0.2);
  expect(touch.throttle).toBeNull();
  h.keys.add("ShiftLeft");
  expect(h.read().throttle).toBeCloseTo(0.25);
});

test("sensitivity scales the stick within its travel, invertY turns pitch over", () => {
  const h = setup();
  h.settings.sensitivity = 2;
  h.settings.invertY = true;
  Object.assign(touch, { roll: 0.3, pitch: 0.8 });
  const out = h.read();
  expect(out.roll).toBeCloseTo(0.6);
  expect(out.pitch).toBe(-1);
});

test("the menu is asked for once per press, by Start or the finger", () => {
  const h = setup();
  expect(h.controls.menuPressed()).toBe(false);
  h.press(9);
  expect(h.controls.menuPressed()).toBe(true);
  expect(h.controls.menuPressed()).toBe(false);
  touch.menu = true;
  expect(h.controls.menuPressed()).toBe(true);
  expect(touch.menu).toBe(false);
});

test("rumble drives the pad's motor if it has one", () => {
  const playEffect = vi.fn(() => Promise.resolve("complete"));
  const pads: unknown[] = [null];
  vi.stubGlobal("navigator", { getGamepads: () => pads });
  expect(() => rumble(1, 100)).not.toThrow();
  pads[0] = {};
  expect(() => rumble(1, 100)).not.toThrow();
  pads[0] = { vibrationActuator: { playEffect } };
  rumble(2, 100);
  expect(playEffect).toHaveBeenCalledWith("dual-rumble", {
    duration: 100,
    strongMagnitude: 1,
    weakMagnitude: 1,
  });
});

test("a sprung throttle goes back to the middle when let go", () => {
  const h = setup();
  h.keys.add("ShiftLeft");
  for (let i = 0; i < 5; i++) h.read(true);
  expect(h.read(true).throttle).toBeCloseTo(0.95);
  expect(h.controls.held).toBe(true);
  h.keys.clear();
  for (let i = 0; i < 10; i++) h.read(true);
  expect(h.read(true).throttle).toBeCloseTo(0.5);
  expect(h.controls.held).toBe(false);
  // A thumb on the lever holds it.
  lever.held = true;
  touch.throttle = 0.8;
  h.read(true);
  expect(h.read(true).throttle).toBeCloseTo(0.8);
  lever.held = false;
});

test("a photograph is asked for once per press: C, the pad or the finger", () => {
  const h = setup();
  expect(h.controls.picturePressed()).toBe(false);
  h.keys.add("KeyC");
  expect(h.controls.picturePressed()).toBe(true);
  expect(h.controls.picturePressed()).toBe(false);
  h.keys.clear();
  expect(h.controls.picturePressed()).toBe(false);
  h.press(3);
  expect(h.controls.picturePressed()).toBe(true);
  touch.photo = true;
  expect(h.controls.picturePressed()).toBe(true);
  expect(touch.photo).toBe(false);
});
