import type { Devices } from "@vektor/engine";
import { Button, packInput } from "@vektor/sim-wasm";

/** Maps keyboard and gamepad to one packed input. */
export function readControls(devices: Devices): number {
  const { keys } = devices;
  const key = (...codes: string[]): number => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const pad = devices.gamepad();
  const button = (i: number): number => pad?.buttons[i]?.value ?? 0;
  const stick = pad?.axes[0] ?? 0;
  const steer = key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft");
  let buttons = 0;
  if (key("Space") || button(0)) buttons |= Button.handbrake;
  if (key("ShiftLeft", "ShiftRight") || button(2)) buttons |= Button.boost;
  if (key("KeyH") || button(10)) buttons |= Button.horn;
  if (key("KeyR") || button(3)) buttons |= Button.reset;
  return packInput(
    steer || (Math.abs(stick) > 0.12 ? stick : 0),
    Math.max(key("KeyW", "ArrowUp"), button(7)),
    Math.max(key("KeyS", "ArrowDown"), button(6)),
    buttons,
  );
}
