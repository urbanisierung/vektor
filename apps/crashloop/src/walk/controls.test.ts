import { expect, test } from "vite-plus/test";
import { DEFAULT_BINDINGS } from "../settings";
import { readControls } from "./controls";
import { Button } from "./walk";

test("keys become controls, and nothing moves while inactive", () => {
  const out = { x: 9, y: 9, buttons: 9, yaw: 0, pitch: 0 };
  const keys = new Set(["KeyW", "ArrowRight", "ShiftLeft", "KeyC"]);
  readControls({ keys }, { yaw: 1, pitch: 0.5 }, true, out);
  expect(out).toEqual({ x: 1, y: 1, buttons: Button.run | Button.crouch, yaw: 1, pitch: 0.5 });
  readControls({ keys }, { yaw: 2, pitch: 0 }, false, out);
  expect(out).toEqual({ x: 0, y: 0, buttons: 0, yaw: 2, pitch: 0 });
});

const still = () => ({ x: 9, y: 9, buttons: 9, yaw: 0, pitch: 0 });
const look = { yaw: 0, pitch: 0 };

test("other bindings replace the keys", () => {
  const out = still();
  const bindings = { ...DEFAULT_BINDINGS, forward: ["KeyI"], jump: ["KeyJ"] };
  readControls({ keys: new Set(["KeyI", "KeyJ"]) }, look, true, out, bindings);
  expect(out).toMatchObject({ y: 1, buttons: Button.jump });
  readControls({ keys: new Set(["KeyW", "Space"]) }, look, true, out, bindings);
  expect(out).toMatchObject({ y: 0, buttons: 0 });
});

test("the left stick walks, the triggers run and crouch, and keys do not add up past 1", () => {
  const pad = {
    axes: [1, -1, 0, 0],
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 6 || i === 7 })),
  } as unknown as Gamepad;
  const out = still();
  readControls({ keys: new Set(["KeyD"]) }, look, true, out, DEFAULT_BINDINGS, pad);
  expect(out).toMatchObject({ x: 1, y: 1, buttons: Button.run | Button.crouch });
  readControls({ keys: new Set() }, look, false, out, DEFAULT_BINDINGS, pad);
  expect(out).toMatchObject({ x: 0, y: 0, buttons: 0 });
});

test("the thumb walks, and runs when pushed to the rim", () => {
  const out = still();
  const none = { keys: new Set<string>() };
  readControls(none, look, true, out, DEFAULT_BINDINGS, null, { x: 0, y: 0.5, buttons: 0 });
  expect(out).toMatchObject({ x: 0, y: 0.5, buttons: 0 });
  readControls(none, look, true, out, DEFAULT_BINDINGS, null, { x: 0, y: 1, buttons: Button.jump });
  expect(out).toMatchObject({ y: 1, buttons: Button.jump | Button.run });
  readControls(none, look, false, out, DEFAULT_BINDINGS, null, { x: 0, y: 1, buttons: 1 });
  expect(out).toMatchObject({ y: 0, buttons: 0 });
});
