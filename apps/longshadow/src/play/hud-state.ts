/** What the display shows, without the DOM. */
import type { Camera } from "@vektor/engine";
import { Flag, Hour, UseKind } from "@vektor/longshadow-wasm";
import { SUN } from "./map-data";

/** Where a point is on a screen of `w` x `h`, into `out`. False behind the camera. Ignores roll. */
export function project(
  out: Float32Array,
  camera: Pick<Camera, "position" | "target" | "fov">,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
): boolean {
  const p = camera.position;
  let fx = camera.target[0]! - p[0]!;
  let fy = camera.target[1]! - p[1]!;
  let fz = camera.target[2]! - p[2]!;
  const length = Math.hypot(fx, fy, fz) || 1;
  fx /= length;
  fy /= length;
  fz /= length;
  const flat = Math.hypot(fx, fz) || 1;
  const rx = -fz / flat;
  const rz = fx / flat;
  const dx = x - p[0]!;
  const dy = y - p[1]!;
  const dz = z - p[2]!;
  const depth = dx * fx + dy * fy + dz * fz;
  if (depth <= 0.1) return false;
  const scale = depth * Math.tan(camera.fov / 2);
  const across = (dx * rx + dz * rz) / ((scale * w) / h);
  const up = (dx * -rz * fy + dy * (rz * fx - rx * fz) + dz * rx * fy) / scale;
  out[0] = ((across + 1) * w) / 2;
  out[1] = ((1 - up) * h) / 2;
  return true;
}

/** Of an hour on the ring: unit, x right and y down, the held hour at the top, clockwise. */
export function ringSpot(hour: number): [number, number] {
  const a = (hour * Math.PI) / 3;
  return [Math.round(Math.sin(a) * 1e6) / 1e6, -Math.round(Math.cos(a) * 1e6) / 1e6];
}

/** Aims shorter than this choose nothing. */
const DEAD = 0.35;

/** The hour in the direction of the aim (x right, y down), if it is free; else -1. */
export function pickHour(x: number, y: number, free: (hour: number) => boolean): number {
  if (Math.hypot(x, y) < DEAD) return -1;
  const hour = (Math.round(Math.atan2(x, -y) / (Math.PI / 3)) + 6) % 6;
  return free(hour) ? hour : -1;
}

/**
 * Which way shadows will fall, seen by one looking along `yaw`: x right, y down, the length 0..1 for how long.
 * Undefined with the sun down: all is shade. Allocates.
 */
export function shadowSketch(hour: number, yaw: number): { x: number; y: number } | undefined {
  const [compass, up] = SUN[hour]!;
  if (up <= 0) return undefined;
  const a = (compass * Math.PI) / 180;
  const sx = -Math.sin(a);
  const sz = Math.cos(a);
  const length = Math.max(0.2, Math.min(1, 0.3 / Math.tan((up * Math.PI) / 180)));
  return {
    x: (sx * Math.cos(yaw) - sz * Math.sin(yaw)) * length,
    y: (sx * Math.sin(yaw) + sz * Math.cos(yaw)) * length,
  };
}

export const HOUR_NAMES = ["twenty to five", "six", "nine", "noon", "dusk", "midnight"] as const;
/** By the `Hour` of each bell; the first has none. */
const BELLS = ["", "Corrie Wood", "the Glasswater", "the Stair", "Saltreach", "the Burn"] as const;
const TOOLS = ["the lamp", "the parasol", "the striker"] as const;
const USES: Readonly<Record<number, string>> = {
  [UseKind.lamp]: "Lamp",
  [UseKind.parasol]: "Parasol",
  [UseKind.talk]: "Talk",
  [UseKind.bell]: "Ring the bell",
  [UseKind.rest]: "Rest",
  [UseKind.turn]: "Turn",
  [UseKind.flag]: "Use",
};

export const useLabel = (kind: number): string => USES[kind] ?? "";

/** What to say when a flag is set; empty for most. */
export function flagNotice(flag: number): string {
  const bell = flag - Flag.BELLS;
  if (bell > Hour.held && bell <= Hour.midnight) return `The bell of ${BELLS[bell]} rings`;
  const hour = flag - Flag.HOURS;
  if (hour > Hour.held && hour <= Hour.midnight) return `A new hour: ${HOUR_NAMES[hour]}`;
  if (flag >= Flag.MINUTES && flag < Flag.MINUTES + 24) return "A lost minute";
  const tool = TOOLS[flag - Flag.TOOLS];
  return tool ? `Yours now: ${tool}` : "";
}

/** The last fifth of her breath: the edge of the picture darkens. There is no gauge. */
export const outOfBreath = (breath: number): boolean => breath < 0.2;

/** One short line at a time, `seconds` each. */
export function createNotices(seconds = 3.5) {
  const queue: string[] = [];
  let current = "";
  let left = 0;
  return {
    push(text: string): void {
      if (text && queue.push(text) > 6) queue.shift();
    },
    /** The line to show now, empty for none. */
    step(dt: number): string {
      left -= dt;
      if (!current || left <= 0) {
        current = queue.shift() ?? "";
        left = seconds;
      }
      return current;
    },
  };
}

/** Embers are shown only while she is hurt, or for `seconds` after their number changed. */
export function createEmbers(seconds = 3) {
  let last = -1;
  let left = 0;
  return {
    /** The most she was seen with; five at first. */
    most: 5,
    step(embers: number, dt: number): boolean {
      left = last >= 0 && embers !== last ? seconds : left - dt;
      last = embers;
      this.most = Math.max(this.most, embers);
      return embers < this.most || left > 0;
    },
  };
}
