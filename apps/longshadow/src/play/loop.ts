/** What the menu and the game loop work out without the DOM. */
import type { When } from "../story/types";
import { PLACES } from "./map-data";

const KEY_NAMES: Readonly<Record<string, string>> = {
  ShiftLeft: "Shift",
  ShiftRight: "Right Shift",
  ControlLeft: "Ctrl",
  ControlRight: "Right Ctrl",
  AltLeft: "Alt",
  AltRight: "Right Alt",
  Escape: "Esc",
  Mouse0: "Left click",
  Mouse1: "Middle click",
  Mouse2: "Right click",
  Mouse3: "Mouse 4",
  Mouse4: "Mouse 5",
};

export const keyLabel = (code: string | undefined): string =>
  code === undefined ? "-" : (KEY_NAMES[code] ?? code.replace(/^(Key|Digit|Arrow)/, ""));

/** Standard gamepad layout. */
const PAD_NAMES = [
  "A",
  "B",
  "X",
  "Y",
  "LB",
  "RB",
  "LT",
  "RT",
  "Select",
  "Start",
  "LS",
  "RS",
  "D-up",
  "D-down",
  "D-left",
  "D-right",
];

export const padLabel = (button: number | undefined): string =>
  button === undefined ? "-" : (PAD_NAMES[button] ?? `Button ${button}`);

export function holds(
  when: When,
  flags: (i: number) => boolean,
  hour: number,
  lamp: boolean,
): boolean {
  return (
    (when.has?.every((i) => flags(i)) ?? true) &&
    !when.not?.some((i) => flags(i)) &&
    (when.any?.some((i) => flags(i)) ?? true) &&
    (when.count?.every(([first, of, least]) => {
      let n = 0;
      for (let i = 0; i < of; i++) n += Number(flags(first + i));
      return n >= least;
    }) ??
      true) &&
    ((when.hours as readonly number[] | undefined)?.includes(hour) ?? true) &&
    (when.lamp === undefined || when.lamp === lamp)
  );
}

/** Index of `Place`. */
export function nearestPlace(x: number, z: number): number {
  let best = 0;
  let near = Infinity;
  PLACES.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < near) {
      near = d;
      best = i;
    }
  });
  return best;
}

export function playedLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** The next of `length` things to focus; -1 is none yet. */
export const step = (index: number, by: 1 | -1, length: number): number =>
  index < 0 ? (by > 0 ? 0 : length - 1) : (index + by + length) % length;

/** The camera yaw that faces the Needle from there. */
export function yawToNeedle(x: number, z: number): number {
  const needle = PLACES[1];
  return Math.atan2(x - needle.x, z - needle.z);
}

/** The title's camera: swings slowly about what it looks at. Does not allocate. */
export function titleEye(
  out: Float32Array,
  eye: readonly number[],
  at: readonly number[],
  time: number,
  still: boolean,
): void {
  const a = still ? 0 : Math.sin(time * 0.04) * 0.14;
  const x = eye[0]! - at[0]!;
  const z = eye[2]! - at[2]!;
  out[0] = at[0]! + x * Math.cos(a) + z * Math.sin(a);
  out[1] = eye[1]!;
  out[2] = at[2]! - x * Math.sin(a) + z * Math.cos(a);
}
