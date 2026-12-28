/** The logic of the display and the menu that needs no page. */
import type { Units } from "./api";

export const speedIn = (ms: number, units: Units): number =>
  Math.round(ms * (units === "aviation" ? 1.943844 : 3.6));

export const heightIn = (metres: number, units: Units): number =>
  Math.round(metres * (units === "aviation" ? 3.28084 : 1));

/** `ms` up is above 0. */
export function climbText(ms: number, units: Units): string {
  const v = units === "aviation" ? Math.round((ms * 196.85) / 100) * 100 : Math.round(ms * 10) / 10;
  if (v === 0) return "level";
  const size = units === "aviation" ? `${Math.abs(v)} ft/min` : `${Math.abs(v).toFixed(1)} m/s`;
  return `${v > 0 ? "▲" : "▼"} ${size}`;
}

export const distanceText = (metres: number, units: Units): string =>
  units === "aviation" ? `${(metres / 1852).toFixed(1)} NM` : `${(metres / 1000).toFixed(1)} km`;

/** From (x, z) to the goal: metres, and degrees clockwise from north, -z. Writes and returns `out`. */
export function toGoal(
  out: { distance: number; bearing: number },
  x: number,
  z: number,
  goalX: number,
  goalZ: number,
): { distance: number; bearing: number } {
  out.distance = Math.hypot(goalX - x, goalZ - z);
  out.bearing = ((Math.atan2(goalX - x, z - goalZ) * 180) / Math.PI + 360) % 360;
  return out;
}

export const Warning = { stall: 1, wind: 2, low: 4 } as const;

/** `attack` in radians, `wind` and `climb` in m/s, `clearance` above ground or roof in metres. */
export function warnings(attack: number, wind: number, clearance: number, climb: number): number {
  return (
    (attack > 0.22 ? Warning.stall : 0) |
    (wind > 9 ? Warning.wind : 0) |
    (clearance < 30 || (clearance < 60 && climb < -2) ? Warning.low : 0)
  );
}

/** True while the value has moved by `step` or more within the last `seconds`. */
export function createFader(step: number, seconds: number) {
  let at = NaN;
  let left = 0;
  return (value: number, dt: number): boolean => {
    if (!(Math.abs(value - at) < step)) {
      at = value;
      left = seconds;
    } else left -= dt;
    return left > 0;
  };
}

export const HINTS = {
  keys: [
    "Arrows or WASD steer",
    "Shift and Ctrl: more and less power",
    "Escape: menu and lessons. M: map",
  ],
  touch: [
    "Right thumb steers",
    "Left thumb: throttle and rudder",
    "Menu button: lessons, aircraft, map",
  ],
} as const;

/** `open` has a bit per hint of `HINTS` still to be shown. */
export function createHints() {
  let power: number | undefined;
  return {
    open: 7,
    /** What the pilot asked for: roll and pitch -1..1, throttle 0..1. */
    flown(roll: number, pitch: number, throttle: number): void {
      power ??= 0.65;
      if (Math.abs(roll) > 0.1 || Math.abs(pitch) > 0.1) this.open &= ~1;
      if (Math.abs(throttle - power) > 0.03) this.open &= ~2;
    },
    /** The menu or the map was opened. */
    menu(): void {
      this.open &= ~4;
    },
  };
}

/** The next of `length` places from `at`, going round; -1 is none yet. */
export const wrap = (at: number, by: 1 | -1, length: number): number =>
  at < 0 ? (by > 0 ? 0 : length - 1) : (at + by + length) % length;
