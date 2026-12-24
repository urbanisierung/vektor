/** Keyboard and gamepad to the walk's controls. The mouse is in the shell's `Look`. */
import type { Controls } from "@vektor/shell";
import { Button } from "./walk";

export const deadzone = (v: number, dead = 0.16): number =>
  Math.abs(v) < dead ? 0 : (v - Math.sign(v) * dead) / (1 - dead);
const unit = (v: number): number => Math.max(-1, Math.min(1, v));
/** The gamepad's right trigger and left stick button. */
const FAST = [7, 10] as const;

export function readControls(
  keys: ReadonlySet<string>,
  look: { readonly yaw: number; readonly pitch: number },
  active: boolean,
  out: Controls,
  pad: Gamepad | null = null,
): void {
  out.yaw = look.yaw;
  out.pitch = look.pitch;
  out.x = out.y = out.buttons = 0;
  if (!active) return;
  const held = (a: string, b: string): number => +(keys.has(a) || keys.has(b));
  out.x = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
  out.y = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
  if (keys.has("ShiftLeft") || keys.has("ShiftRight")) out.buttons |= Button.run;
  if (keys.has("KeyC")) out.buttons |= Button.crouch;
  if (keys.has("Space")) out.buttons |= Button.jump;
  if (!pad) return;
  out.x = unit(out.x + deadzone(pad.axes[0] ?? 0));
  out.y = unit(out.y - deadzone(pad.axes[1] ?? 0));
  for (const b of FAST) if (pad.buttons[b]?.pressed) out.buttons |= Button.run;
}
