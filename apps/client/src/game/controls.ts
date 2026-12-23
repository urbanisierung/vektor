import type { Devices } from "@vektor/engine";
import { Button, packInput } from "@vektor/sim-wasm";
import type { Bindings } from "./settings";
import { touch } from "./touch";
import { ui } from "./ui";

/** Standard-layout gamepad button indices. */
export const Pad = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lt: 6,
  rt: 7,
  start: 9,
  ls: 10,
  rs: 11,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;

const DEADZONE = 0.12;

/** Zero near the centre, rescaled so the travel stays continuous up to 1. */
export function deadzone(v: number): number {
  const size = Math.abs(v);
  return size <= DEADZONE ? 0 : Math.sign(v) * Math.min(1, (size - DEADZONE) / (1 - DEADZONE));
}

export function held(keys: ReadonlySet<string>, codes: readonly string[]): boolean {
  for (let i = 0; i < codes.length; i++) if (keys.has(codes[i]!)) return true;
  return false;
}

/** Maps keyboard, gamepad and touch to one packed input. */
export function readControls(devices: Devices, bindings: Readonly<Bindings> = ui.bindings): number {
  if (ui.menuOpen) return 0;
  const { keys } = devices;
  const pad = devices.gamepad();
  const steer = +held(keys, bindings.right) - +held(keys, bindings.left);
  let buttons = 0;
  if (held(keys, bindings.handbrake) || pad?.buttons[Pad.a]?.pressed) buttons |= Button.handbrake;
  if (held(keys, bindings.boost) || pad?.buttons[Pad.x]?.pressed) buttons |= Button.boost;
  if (held(keys, bindings.horn) || pad?.buttons[Pad.ls]?.pressed) buttons |= Button.horn;
  if (held(keys, bindings.reset) || pad?.buttons[Pad.y]?.pressed) buttons |= Button.reset;
  buttons |= touch.buttons;
  return packInput(
    steer || deadzone(pad?.axes[0] ?? 0) || touch.steer,
    Math.max(+held(keys, bindings.throttle), pad?.buttons[Pad.rt]?.value ?? 0, touch.throttle),
    Math.max(+held(keys, bindings.brake), pad?.buttons[Pad.lt]?.value ?? 0, touch.brake),
    buttons,
  );
}
