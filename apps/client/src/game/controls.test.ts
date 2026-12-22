import { Button, packInput } from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import { readControls } from "./controls";

test("keys map to a packed input", () => {
  const devices = {
    keys: new Set(["KeyW", "ArrowLeft", "Space"]),
    gamepad: () => null,
    destroy() {},
  };
  expect(readControls(devices)).toBe(packInput(-1, 1, 0, Button.handbrake));
});
