import { createLook, type Controls, type Look } from "@vektor/shell";
import { Button } from "@vektor/tag-wasm";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { ui } from "../ui";
import { createControls, deadzone, Pad } from "./controls";
import { defaultSettings } from "./settings";
import { releaseTouch, stick, touch } from "./touch";

afterEach(() => {
  ui.menuOpen = false;
  releaseTouch();
  vi.unstubAllGlobals();
});

function setup(keys: string[] = [], pad: { axes?: number[]; buttons?: number[] } | null = null) {
  const settings = defaultSettings();
  const look = { yaw: 0, pitch: 0, sensitivity: 0, invert: false, buttons: 0 };
  const gamepad = pad && {
    axes: pad.axes ?? [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: !!pad.buttons?.includes(i) })),
  };
  const controls = createControls(settings, look as unknown as Look, {
    keys: new Set(keys),
    gamepad: () => gamepad as unknown as Gamepad,
    destroy() {},
  });
  const out: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const read = (): Controls => {
    controls.poll(0.5);
    controls.read(out, 0.5);
    return out;
  };
  const press = (down: number[]): void =>
    gamepad?.buttons.forEach((b, i) => (b.pressed = down.includes(i)));
  return { settings, look, read, press };
}

test("keys and mouse buttons map to movement and actions", () => {
  expect(setup(["KeyW", "ArrowLeft", "Space"]).read()).toMatchObject({
    x: -1,
    y: 1,
    buttons: Button.jump,
  });
  for (const key of ["ControlLeft", "KeyC", "ShiftLeft"])
    expect(setup([key]).read().buttons).toBe(Button.crouch);
  expect(setup(["KeyF"]).read().buttons).toBe(Button.lunge);
  const h = setup();
  h.look.buttons = 1;
  expect(h.read().buttons).toBe(Button.lunge);
  h.settings.bindings.lunge = ["Mouse2"];
  expect(h.read().buttons).toBe(0);
  h.look.buttons = 2;
  expect(h.read().buttons).toBe(Button.lunge);
});

test("an open menu swallows input and does not turn the view", () => {
  ui.menuOpen = true;
  const h = setup(["KeyW", "Space"], { axes: [0, 0, 1, 0] });
  touch.lookX = 100;
  expect(h.read()).toMatchObject({ x: 0, y: 0, buttons: 0, yaw: 0 });
  expect(touch.lookX).toBe(0);
});

test("the gamepad moves, acts and turns the view", () => {
  const h = setup([], { axes: [1, -1, 1, 0], buttons: [Pad.a, Pad.ls, Pad.rt] });
  const out = h.read();
  expect(out).toMatchObject({ x: 1, y: 1, buttons: Button.jump | Button.crouch | Button.lunge });
  // Half a second at full stick: about 100 degrees to the right.
  expect(out.yaw).toBeCloseTo(-1.75);
  expect(setup([], { buttons: [Pad.x] }).read().buttons).toBe(Button.lunge);
  expect(setup([], { buttons: [Pad.b] }).read().buttons).toBe(Button.crouch);
});

test("the dead zone holds still and the response is finer near it", () => {
  expect(deadzone(0.1)).toBe(0);
  expect(deadzone(-1)).toBe(-1);
  expect(setup([], { axes: [0.1, 0.1, 0.1, -0.05] }).read()).toMatchObject({
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
  });
  expect(-setup([], { axes: [0, 0, 0.57, 0] }).read().yaw).toBeLessThan(1.75 / 3);
});

test("pitch stays within its limit and can be inverted", () => {
  const up = setup([], { axes: [0, 0, 0, -1] });
  for (let i = 0; i < 4; i++) up.read();
  expect(up.look.pitch).toBeCloseTo(1.54);
  const inverted = setup([], { axes: [0, 0, 0, -1] });
  inverted.settings.invertY = true;
  expect(inverted.read().pitch).toBeLessThan(0);
  expect(inverted.look.invert).toBe(true);
});

test("sensitivity reaches the mouse", () => {
  const h = setup();
  h.settings.sensitivity = 2;
  h.read();
  expect(h.look.sensitivity).toBeCloseTo(0.0044);
});

test("touch merges with the rest, keys win the direction", () => {
  Object.assign(touch, { x: -0.5, y: 1, buttons: Button.jump, lookX: 40 });
  const h = setup();
  expect(h.read()).toMatchObject({ x: -0.5, y: 1, buttons: Button.jump });
  expect(h.look.yaw).toBeCloseTo(-0.2);
  expect(setup(["KeyD"]).read().x).toBe(1);
});

test("the floating stick follows a thumb past its rim", () => {
  expect(stick(100, 100, 126, 100)).toMatchObject({ ax: 100, x: 0.5, y: 0 });
  expect(stick(100, 100, 100, 0)).toMatchObject({ ay: 52, x: 0, y: 1 });
});

test("the mouse looks up and down, or inverted", () => {
  const target = new EventTarget();
  const canvas = {};
  vi.stubGlobal("document", Object.assign(target, { pointerLockElement: canvas }));
  const look = createLook(canvas as HTMLElement);
  const move = () =>
    target.dispatchEvent(Object.assign(new Event("mousemove"), { movementX: 0, movementY: 10 }));
  move();
  expect(look.pitch).toBeCloseTo(-0.022);
  look.invert = true;
  move();
  expect(look.pitch).toBeCloseTo(0);
});

test("the pad's button that closed the menu does nothing until it is let go", () => {
  const pad = { buttons: [Pad.a] };
  ui.menuOpen = true;
  const h = setup([], pad);
  h.read();
  ui.menuOpen = false;
  expect(h.read().buttons).toBe(0);
  h.press([]);
  expect(h.read().buttons).toBe(0);
  h.press([Pad.a]);
  expect(h.read().buttons).toBe(Button.jump);
});
