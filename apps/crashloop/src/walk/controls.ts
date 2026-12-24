/** Keyboard and gamepad to the walk's controls. The mouse is in the shell's `Look`. */
import type { Devices } from "@vektor/engine";
import type { Controls, Look, Pad } from "@vektor/shell";
import { deadzone } from "../play/pad";
import { type Bindings, DEFAULT_BINDINGS } from "../settings";
import { Button } from "./walk";

/** The gamepad's triggers. */
const LT = 6;
const RT = 7;

function held(keys: ReadonlySet<string>, codes: readonly string[]): boolean {
  for (let i = 0; i < codes.length; i++) if (keys.has(codes[i]!)) return true;
  return false;
}

/** A thumb this far out runs. */
const RIM = 0.97;

const unit = (value: number): number => Math.max(-1, Math.min(1, value));

/** `active` false: only the look, nobody moves. No Ctrl: with W it would close the tab. */
export function readControls(
  { keys }: Pick<Devices, "keys">,
  look: Pick<Look, "yaw" | "pitch">,
  active: boolean,
  out: Controls,
  bindings: Readonly<Bindings> = DEFAULT_BINDINGS,
  pad: Gamepad | null = null,
  touch: Pick<Pad, "x" | "y" | "buttons"> | null = null,
): void {
  out.yaw = look.yaw;
  out.pitch = look.pitch;
  out.x = out.y = out.buttons = 0;
  if (!active) return;
  out.x = +held(keys, bindings.right) - +held(keys, bindings.left);
  out.y = +held(keys, bindings.forward) - +held(keys, bindings.back);
  if (held(keys, bindings.jump)) out.buttons |= Button.jump;
  if (held(keys, bindings.run)) out.buttons |= Button.run;
  if (held(keys, bindings.crouch)) out.buttons |= Button.crouch;
  if (touch) {
    out.x = unit(out.x + touch.x);
    out.y = unit(out.y + touch.y);
    out.buttons |= touch.buttons;
    if (Math.hypot(touch.x, touch.y) > RIM) out.buttons |= Button.run;
  }
  if (!pad) return;
  out.x = unit(out.x + deadzone(pad.axes[0] ?? 0));
  out.y = unit(out.y - deadzone(pad.axes[1] ?? 0));
  if (pad.buttons[RT]?.pressed) out.buttons |= Button.run;
  if (pad.buttons[LT]?.pressed) out.buttons |= Button.crouch;
}
