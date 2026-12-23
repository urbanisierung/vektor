import { expect, test } from "vite-plus/test";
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
