/** What the paddock's models share: team colours, wheels, side profiles and signs. */
import type { Rgb } from "@vektor/engine";
import type { P2, Shape, V3 } from "@vektor/shell/shape";
import { printed } from "../brands";
import { type Kit, paint, print } from "../kit";

/** One channel of sRGB as linear light. */
const linearOf = (v: number): number =>
  v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);

/** Team colours are written as sRGB; materials want linear light. */
export function linear(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [linearOf((n >> 16) / 255), linearOf(((n >> 8) & 255) / 255), linearOf((n & 255) / 255)];
}

export const RUBBER = paint([0.018, 0.018, 0.02], 0.85);
export const TIMBER = paint([0.23, 0.12, 0.055], 0.75);
export const HEDGE = paint([0.035, 0.11, 0.025], 0.9);
export const FABRIC = paint([0.78, 0.78, 0.75], 0.7);

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/**
 * A wheel whose axle runs along `out`, which points away from the vehicle: tread, sidewall, a dished rim and the inner side.
 * Without `rim` it is a plain black disc.
 */
export function wheel(
  tyre: Shape,
  rim: Shape | null,
  centre: V3,
  [r, wide]: readonly [number, number],
  out: V3,
  n: number,
): void {
  const u: V3 = [out[2], 0, -out[0]];
  // out x u is straight up for a level axle.
  const ring = (radius: number, along: number): V3[] =>
    Array.from({ length: n }, (_, i): V3 => {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      const p = add(centre, out, along);
      return add(add(p, u, Math.cos(a) * radius), [0, 1, 0], Math.sin(a) * radius);
    });
  const near = ring(r, wide / 2);
  const far = ring(r, -wide / 2);
  const inner = ring(r * 0.62, wide / 2);
  const hub = add(centre, out, wide / 2 - r * 0.14);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tyre.face([far[i]!, far[j]!, near[j]!, near[i]!]);
    if (rim) {
      tyre.face([near[i]!, near[j]!, inner[j]!, inner[i]!]);
      rim.face([inner[i]!, inner[j]!, hub]);
    }
  }
  if (!rim) tyre.face(near);
  tyre.face(far.toReversed());
}

/** A side profile [z, y] pulled across from x0 to x1. */
export function across(shape: Shape, profile: readonly P2[], x0: number, x1: number): void {
  shape.plate(profile, [], [(x0 + x1) / 2, 0, 0], [0, 0, 1], [0, 1, 0], x1 - x0);
}
/** A profile [x, y] pulled back from z0 to z1. */
export function deep(shape: Shape, profile: readonly P2[], z0: number, z1: number): void {
  shape.plate(profile, [], [0, 0, (z0 + z1) / 2], [1, 0, 0], [0, 1, 0], z1 - z0);
}

/** A flat rectangle that looks along `out` (level), `wide` across and `high` up around `at`. */
export function panel(shape: Shape, at: V3, out: V3, wide: number, high: number): void {
  // The right hand of whoever looks at it.
  const right: V3 = [out[2], 0, -out[0]];
  const p = (a: number, b: number): V3 => add(add(at, right, (a * wide) / 2), [0, b, 0], high / 2);
  shape.face([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)]);
}

/** Something printed, placed like `panel`. */
export function signAt(
  kit: Kit,
  at: V3,
  out: V3,
  wide: number,
  high: number,
  cell: Parameters<typeof printed>[0],
): void {
  const right: V3 = [out[2], 0, -out[0]];
  const p = (a: number, b: number): V3 => add(add(at, right, (a * wide) / 2), [0, b, 0], high / 2);
  kit.of(print).face([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], printed(cell));
}

/** A box from its corners. */
export function block(
  shape: Shape,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): void {
  shape.box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0]);
}

/** A handrail along `path` at foot height: posts at most `apart` metres from each other, top and middle bar. */
export function rail(
  shape: Shape,
  path: readonly V3[],
  lean: boolean,
  apart = 2,
  high = 1.1,
): void {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / (lean ? apart * 2 : apart)),
    );
    const d: V3 = [(b[0] - a[0]) / steps, (b[1] - a[1]) / steps, (b[2] - a[2]) / steps];
    for (let k = 0; k <= steps; k++) {
      const p = add(a, d, k);
      shape.bar(p, add(p, [0, high, 0]), 0.045);
    }
    shape.bar(add(a, [0, high, 0]), add(b, [0, high, 0]), 0.06);
    if (!lean) shape.bar(add(a, [0, high / 2, 0]), add(b, [0, high / 2, 0]), 0.03);
  }
}
