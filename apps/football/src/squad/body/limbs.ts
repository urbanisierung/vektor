/** The shapes of arm and leg that cloth is laid over. Metres at 1.80 m. */
import {
  ARM,
  bone,
  bump,
  chain,
  curve,
  mix,
  type Mould,
  type P3,
  type Pull,
  ramp,
} from "@vektor/people";
import type { Level } from "./mould";
import type { Kind } from "./person";
import { Region, shiftOf } from "./regions";

export interface Ctx {
  m: Mould;
  kind: Kind;
  level: Level;
  /** Bones of the kind, as moulded. */
  rest: Float32Array;
  /** Breadth of shoulders and flesh. */
  wide: number;
  flesh: number;
}

/** Bones are those of somebody 1.70 m tall, scaled up. */
export const K = 1.8 / 1.7;
export const pick = <T>(c: Ctx, far: T, mid: T, near: T): T => [far, mid, near][c.level]!;
/** Smallest way from angle b to angle a. */
export const off = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/**
 * A sheet over a list of rows: `u` runs 0..1, `row` is the listed value, `j` its number. `uv` gives s and v in metres,
 * `flip` as in Mould.
 */
export function rows(
  c: Ctx,
  region: Region,
  nu: number,
  list: readonly number[],
  o: {
    closed?: boolean;
    flip?: boolean;
    at(u: number, row: number, out: P3): void;
    uv(u: number, row: number): readonly [number, number];
    pull(u: number, row: number, p: P3): Pull;
  },
): void {
  const nv = list.length - 1;
  const of = (v: number): number => list[Math.round(v * nv)]!;
  c.m.shift = shiftOf(region);
  c.m.sheet({
    nu,
    nv,
    closed: o.closed ?? false,
    flip: o.flip ?? false,
    at: (u, v, out) => o.at(u, of(v), out),
    uv: (u, v) => o.uv(u, of(v)),
    pull: (u, v, p) => o.pull(u, of(v), p),
  });
}
/** n + 1 values from a to b. */
export const span = (a: number, b: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

// ---- trunk ----

/** What moves a point of the trunk; shoulders follow the arms a little. */
export function trunkPull(y: number, x: number): Pull {
  const w = chain(
    y / K,
    [bone("hips"), bone("spine"), bone("chest"), bone("neck")],
    [0, 1.02, 1.15, 1.44],
    [0, 0.07, 0.07, 0.03],
  );
  const side = Math.abs(x) / K;
  const cap = ramp(0.06, 0.15, side) * ramp(1.24, 1.38, y / K);
  const s = x < 0 ? "L" : "R";
  for (const p of w) p[1] *= 1 - cap * 0.75;
  w.push([bone(`clav${s}`), cap * 0.5], [bone(`arm${s}`), cap * 0.25 * ramp(0.12, 0.17, side)]);
  return w;
}

/** Point beside the axis of an arm, `across` metres outwards, `along` to the front. */
export function armFrame(
  c: Ctx,
  side: number,
  s: number,
  across: number,
  along: number,
  out: P3,
): void {
  // Straight down the arm, but over the shoulder the way turns in towards the neck.
  let x = 0.158 * c.wide;
  let y = 1.372;
  let dx: number = ARM[0];
  let dy: number = ARM[1];
  if (s >= 0.04) {
    x += dx * s;
    y += dy * s;
  } else {
    x += dx * 0.04;
    y += dy * 0.04;
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const at = 0.04 + ((s - 0.04) * (i + 1)) / steps;
      const down = mix(0.42, Math.asin(-ARM[1]), ramp(-0.05, 0.04, at));
      dx = Math.cos(down);
      dy = -Math.sin(down);
      x += (dx * (s - 0.04)) / steps;
      y += (dy * (s - 0.04)) / steps;
    }
  }
  out[0] = side * (x * K - dy * across);
  out[1] = y * K + dx * across;
  out[2] = 0.01 * K - along;
}
export function armPull(side: number, s: number, twist: boolean): Pull {
  const e = side < 0 ? "L" : "R";
  const [clav, up, fore, tw, hand] = ["clav", "arm", "fore", "twist", "hand"].map((n) =>
    bone(n + e),
  );
  return twist
    ? chain(
        s,
        [clav!, up!, fore!, tw!, hand!],
        [0, 0.015, 0.28, 0.4, 0.53],
        [0, 0.055, 0.045, 0.06, 0.02],
      )
    : chain(s, [clav!, up!, fore!, tw!], [0, 0.015, 0.28, 0.4], [0, 0.055, 0.045, 0.06]);
}

/** Height, half breadth, depth in front and behind of the bare leg. */
const LEGS = curve([
  [0.02, 0.034, 0.035, 0.04],
  [0.11, 0.033, 0.035, 0.04],
  [0.17, 0.035, 0.037, 0.044],
  [0.24, 0.043, 0.04, 0.055],
  [0.33, 0.055, 0.045, 0.07],
  [0.4, 0.059, 0.051, 0.081],
  [0.46, 0.056, 0.053, 0.078],
  [0.51, 0.055, 0.057, 0.066],
  [0.56, 0.053, 0.054, 0.051],
  [0.63, 0.063, 0.065, 0.062],
  [0.72, 0.075, 0.077, 0.074],
  [0.82, 0.083, 0.085, 0.09],
  [0.95, 0.087, 0.09, 0.104],
]);
/** Middle of the leg at a height. */
export const legX = (y: number): number => 0.0911 * (1 + 0.04 * ramp(0.93, 0.1, y));
export const legZ = (y: number): number =>
  0.005 - 0.014 * bump(y - 0.513, 0.2) + 0.008 * ramp(0.42, 0.1, y);
/** The bare leg, `more` metres outside; `a` from the outside to the front. */
export function legPoint(c: Ctx, side: number, y: number, a: number, more: number, out: P3): void {
  const bulge = (at: number, long: number, where: number, broad: number): number =>
    bump(y - at, long) * bump(off(a, where), broad);
  const front = Math.PI / 2;
  const d =
    // Calf: two heads, and the furrow between them.
    0.012 * bulge(0.335, 0.05, -2.2, 0.6) +
    0.01 * bulge(0.36, 0.045, -0.95, 0.55) -
    0.003 * bulge(0.33, 0.06, -front, 0.18) +
    // Kneecap, its tendon, the hollow behind with its two strings.
    0.011 * bulge(0.525, 0.022, front, 0.4) +
    0.004 * bulge(0.48, 0.022, front, 0.25) -
    0.006 * bulge(0.51, 0.03, -front, 0.32) +
    0.004 * (bulge(0.54, 0.05, -0.85, 0.18) + bulge(0.54, 0.05, -2.3, 0.18)) +
    // Thigh.
    0.01 * bulge(0.59, 0.038, 2.2, 0.5) +
    0.007 * bulge(0.69, 0.09, 0.45, 0.6) +
    0.005 * bulge(0.71, 0.09, 1.55, 0.35) -
    0.003 * bulge(0.67, 0.1, 1.0, 0.18) +
    0.005 * bulge(0.118, 0.016, 0, 0.35) +
    0.006 * bulge(0.128, 0.016, Math.PI, 0.35) +
    0.0025 * bulge(0.3, 0.12, 1.85, 0.22);
  const w = Math.sqrt(c.flesh);
  const s = Math.sin(a);
  const half = LEGS(y, 1) * w + d + more;
  // Thighs touch, but do not reach into each other.
  out[0] = side * Math.max(0.003, legX(y) + Math.cos(a) * half);
  out[1] = y;
  out[2] = legZ(y) - s * (LEGS(y, s > 0 ? 2 : 3) * w + d + more);
}
export function legPull(side: number, y: number): Pull {
  const e = side < 0 ? "L" : "R";
  return chain(
    -y,
    [bone("hips"), bone(`thigh${e}`), bone(`shin${e}`), bone(`foot${e}`)],
    [0, -0.925, -0.513, -0.105],
    [0, 0.07, 0.05, 0.025],
  );
}
