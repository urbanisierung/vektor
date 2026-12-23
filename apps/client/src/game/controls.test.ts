import { Button, packInput } from "@vektor/sim-wasm";
import { afterEach, expect, test } from "vite-plus/test";
import { deadzone, held, readControls } from "./controls";
import { defaultSettings } from "./settings";
import { ui } from "./ui";

const devices = (keys: string[], pad: Partial<Gamepad> | null = null) => ({
  keys: new Set(keys),
  gamepad: () => pad as Gamepad | null,
  destroy() {},
});

afterEach(() => {
  ui.menuOpen = false;
});

test("keys map to a packed input", () => {
  expect(readControls(devices(["KeyW", "ArrowLeft", "Space"]))).toBe(
    packInput(-1, 1, 0, Button.handbrake),
  );
});

test("bindings remap keys", () => {
  const { bindings } = defaultSettings();
  bindings.throttle = ["KeyI"];
  expect(readControls(devices(["KeyI"]), bindings)).toBe(packInput(0, 1, 0, 0));
  expect(readControls(devices(["KeyW"]), bindings)).toBe(packInput(0, 0, 0, 0));
});

test("an open menu swallows all input", () => {
  ui.menuOpen = true;
  expect(readControls(devices(["KeyW", "KeyD", "Space"]))).toBe(packInput(0, 0, 0, 0));
});

test("the stick deadzone rescales to keep full range", () => {
  expect(deadzone(0.1)).toBe(0);
  expect(deadzone(-0.1)).toBe(0);
  expect(deadzone(1)).toBe(1);
  expect(deadzone(-1)).toBe(-1);
  expect(deadzone(0.56)).toBeCloseTo(0.5);
  const pad = { axes: [0.05], buttons: [] };
  expect(readControls(devices([], pad))).toBe(packInput(0, 0, 0, 0));
});

test("held checks any code of a binding", () => {
  expect(held(devices(["KeyC"]).keys, ["KeyV", "KeyC"])).toBe(true);
  expect(held(devices([]).keys, ["KeyC"])).toBe(false);
});
