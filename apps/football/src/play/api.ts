/** How the parts of `play` meet. */
import type { Controls } from "@vektor/shell";
import type { Part } from "../part";
import type { Action } from "./settings";

export type Device = "keys" | "pad" | "touch";

export interface Input extends Part {
  /** What the player used last: help names these. */
  readonly device: Device;
  /** Set by the menu; Escape, P, Start and the touch pause button call it. */
  onPause: () => void;
  /** Turns match controls and the touch buttons off while a menu is open. */
  setActive(on: boolean): void;
  controls(out: Controls): void;
  /** Whether the first player presses this now, by whatever is in their hands. */
  now(action: Action): boolean;
  /** The next key or gamepad button, for remapping; null cancels. */
  capture(kind: "key" | "pad", got: (value: string | number | null) => void): void;
}
