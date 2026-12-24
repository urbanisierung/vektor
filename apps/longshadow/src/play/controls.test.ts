import { Button } from "@vektor/longshadow-wasm";
import type { Controls, Look } from "@vektor/shell";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { createControls, deadzone } from "./controls";
import { defaultSettings } from "./settings";
import { releaseTouch, touch } from "./touch";

afterEach(() => {
  releaseTouch();
  touch.menu = false;
  vi.unstubAllGlobals();
});

function setup() {
  const window = new EventTarget();
  vi.stubGlobal("addEventListener", window.addEventListener.bind(window));
  const settings = defaultSettings();
  const look = { yaw: 0, pitch: 0, sensitivity: 0, invert: false, buttons: 0 };
  const keys = new Set<string>();
  const gamepad = {
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
  };
  const controls = createControls(settings, look as unknown as Look, {
    keys,
    gamepad: () => gamepad as unknown as Gamepad,
    destroy() {},
  });
  const out: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const read = (): Controls => {
    controls.poll(0.5);
    controls.read(out);
    return out;
  };
  const keyboard = (...codes: string[]): void => {
    keys.clear();
    for (const c of codes) keys.add(c);
  };
  const pad = (...down: number[]): void =>
    gamepad.buttons.forEach((b, i) => (b.pressed = down.includes(i)));
  const mouse = (movementX: number, movementY: number): void =>
    void window.dispatchEvent(Object.assign(new Event("mousemove"), { movementX, movementY }));
  return { settings, look, controls, gamepad, read, keyboard, pad, mouse };
}

test("keys, mouse buttons, pad and touch move and act", () => {
  const h = setup();
  h.keyboard("KeyW", "ArrowLeft", "Space", "KeyE", "KeyF", "KeyR", "KeyC");
  const all = Button.jump | Button.use | Button.lamp | Button.parasol | Button.dodge;
  expect(h.read()).toMatchObject({ x: -1, y: 1, buttons: all });
  h.keyboard("ShiftLeft");
  h.look.buttons = 1 | 2;
  expect(h.read().buttons).toBe(Button.sprint | Button.strike | Button.guard);
  h.keyboard();
  h.look.buttons = 0;
  h.pad(h.settings.pad.jump[0]!);
  h.gamepad.axes = [1, -1, 0, 0];
  expect(h.read()).toMatchObject({ x: 1, y: 1, buttons: Button.jump });
  h.pad();
  h.gamepad.axes = [0, 0, 0, 0];
  Object.assign(touch, { x: -0.5, y: 0.5, buttons: Button.lamp });
  expect(h.read()).toMatchObject({ x: -0.5, y: 0.5, buttons: Button.lamp });
});

test("stick and finger turn the view, within the dead zone nothing moves", () => {
  expect(deadzone(0.1)).toBe(0);
  const h = setup();
  h.gamepad.axes = [0.1, 0.1, 0.1, 0];
  expect(h.read()).toMatchObject({ x: 0, y: 0, yaw: 0 });
  h.gamepad.axes = [0, 0, 1, 0];
  expect(h.read().yaw).toBeCloseTo(-1.75);
  h.gamepad.axes = [0, 0, 0, 0];
  touch.lookX = 40;
  expect(h.read().yaw).toBeCloseTo(-1.95);
  expect(h.look.sensitivity).toBeCloseTo(0.0022);
});

test("toggled sprint and guard start and stop on presses", () => {
  const h = setup();
  Object.assign(h.settings.toggle, { sprint: true, guard: true });
  h.keyboard("ShiftLeft");
  h.look.buttons = 2;
  const both = Button.sprint | Button.guard;
  expect(h.read().buttons).toBe(both);
  h.keyboard();
  h.look.buttons = 0;
  expect(h.read().buttons).toBe(both);
  h.keyboard("ShiftLeft");
  expect(h.read().buttons).toBe(Button.guard);
});

test("pause, map and journal are taken once per press, also in menus", () => {
  const h = setup();
  h.controls.setMenu(true);
  h.keyboard("KeyM");
  h.read();
  expect(h.controls.taken("map")).toBe(true);
  expect(h.controls.taken("map")).toBe(false);
  h.read();
  expect(h.controls.taken("map")).toBe(false);
  h.pad(h.settings.pad.pause[0]!);
  h.read();
  expect(h.controls.taken("pause")).toBe(true);
});

test("a menu is neutral and what was held must be let go first", () => {
  const h = setup();
  h.controls.setMenu(true);
  expect(touch.menu).toBe(true);
  h.keyboard("KeyW", "Space");
  h.gamepad.axes = [0, 0, 1, 0];
  touch.lookX = 100;
  expect(h.read()).toMatchObject({ x: 0, y: 0, buttons: 0, yaw: 0 });
  expect(touch.lookX).toBe(0);
  h.gamepad.axes = [0, 0, 0, 0];
  h.pad(h.settings.pad.use[0]!);
  h.controls.setMenu(false);
  expect(h.read().buttons).toBe(0);
  h.keyboard();
  h.pad();
  h.read();
  h.keyboard("Space");
  expect(h.read().buttons).toBe(Button.jump);
});

test("the hour ring stops movement and the view, and the mouse picks", () => {
  const h = setup();
  h.look.yaw = 1;
  h.keyboard("KeyQ", "KeyW");
  expect(h.read()).toMatchObject({ x: 0, y: 0, yaw: 1 });
  expect(h.controls.hourHeld).toBe(true);
  h.mouse(0, -60);
  h.look.yaw = 0.5;
  expect(h.read().yaw).toBe(1);
  expect(h.controls.hourAim).toEqual({ x: 0, y: 0.5 });
  h.mouse(0, -600);
  h.read();
  expect(h.controls.hourAim.y).toBeCloseTo(1);
  h.keyboard();
  h.read();
  expect(h.controls.hourHeld).toBe(false);
  // The pick stays readable after letting go.
  expect(h.controls.hourAim.y).toBeCloseTo(1);
  h.keyboard("KeyQ");
  h.read();
  expect(h.controls.hourAim).toEqual({ x: 0, y: 0 });
});

test("stick and finger aim the ring, toggled it opens and closes by presses", () => {
  const h = setup();
  h.settings.toggle.hour = true;
  h.pad(h.settings.pad.hour[0]!);
  h.read();
  h.pad();
  h.gamepad.axes = [0, 0, 1, 0];
  expect(h.read().yaw).toBe(0);
  expect(h.controls.hourHeld).toBe(true);
  expect(h.controls.hourAim).toEqual({ x: 1, y: -0 });
  h.gamepad.axes = [0, 0, 0, 0];
  Object.assign(touch, { hour: true, hourX: 0, hourY: -1 });
  h.read();
  expect(h.controls.hourHeld).toBe(false);
  touch.hour = false;
  h.settings.toggle.hour = false;
  Object.assign(touch, { hour: true, hourX: 0, hourY: 0 });
  h.read();
  Object.assign(touch, { hour: false, hourX: -1, hourY: 0 });
  h.read();
  expect(h.controls.hourAim).toEqual({ x: -1, y: 0 });
});

test("digit keys are taken once", () => {
  const h = setup();
  expect(h.controls.takeHourKey()).toBe(-1);
  h.keyboard("Digit4");
  h.read();
  expect(h.controls.takeHourKey()).toBe(3);
  expect(h.controls.takeHourKey()).toBe(-1);
  h.read();
  expect(h.controls.takeHourKey()).toBe(-1);
});

test("toggled or not, the ring a finger opened closes when the finger's hour is let go", () => {
  const h = setup();
  h.settings.toggle.hour = true;
  touch.hour = true;
  h.read();
  expect(h.controls.hourHeld).toBe(true);
  touch.hour = false;
  h.read();
  expect(h.controls.hourHeld).toBe(false);
});
