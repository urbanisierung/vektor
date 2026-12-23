/** Keyboard to the walk's controls. The mouse is in the shell's `Look`. */
import type { Devices } from "@vektor/engine";
import type { Controls, Look } from "@vektor/shell";
import { Button } from "./walk";

const down = (keys: ReadonlySet<string>, a: string, b: string): number =>
  keys.has(a) || keys.has(b) ? 1 : 0;

/** `active` false: only the look, nobody moves. No Ctrl: with W it would close the tab. */
export function readControls(
  { keys }: Pick<Devices, "keys">,
  look: Pick<Look, "yaw" | "pitch">,
  active: boolean,
  out: Controls,
): void {
  out.yaw = look.yaw;
  out.pitch = look.pitch;
  out.x = out.y = out.buttons = 0;
  if (!active) return;
  out.x = down(keys, "KeyD", "ArrowRight") - down(keys, "KeyA", "ArrowLeft");
  out.y = down(keys, "KeyW", "ArrowUp") - down(keys, "KeyS", "ArrowDown");
  if (keys.has("Space")) out.buttons |= Button.jump;
  if (down(keys, "ShiftLeft", "ShiftRight")) out.buttons |= Button.run;
  if (keys.has("KeyC")) out.buttons |= Button.crouch;
}
