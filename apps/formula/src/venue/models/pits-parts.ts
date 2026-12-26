/** What the buildings and stands of the pit lane are all put together from. */
import type { Rgb } from "@vektor/engine";
import type { Shape, V3 } from "@vektor/shell/shape";
import { printed } from "../brands";
import { paint, type Stuff } from "../kit";

const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** The colours of brands.ts are sRGB, the engine's are linear. */
export const rgb = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [linear((n >> 16) / 255), linear(((n >> 8) & 255) / 255), linear((n & 255) / 255)];
};

/** White inside a lit room: a little light of its own, or the garages are black holes against the evening sun. */
export const INSIDE: Stuff = {
  ...paint([0.5, 0.51, 0.52], 0.4),
  emissive: [0.07, 0.066, 0.058],
};
export const TIMBER = paint([0.23, 0.11, 0.045], 0.7);
/** Glass one looks through: balustrades and lounges. */
export const CLEAR: Stuff = { baseColor: [0.4, 0.52, 0.6], roughness: 0.05, opacity: 0.25 };

/** A box from corner to corner, which is how buildings are drawn. */
export function block(
  s: Shape,
  [x0, x1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  [z0, z1]: readonly [number, number],
  bottom = true,
): void {
  s.box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], bottom);
}

/** An upright rectangle that looks towards the road (-z). */
export function front(s: Shape, x0: number, x1: number, y0: number, y1: number, z: number): void {
  s.face([
    [x1, y0, z],
    [x0, y0, z],
    [x0, y1, z],
    [x1, y1, z],
  ]);
}
/** The same looking away from the road. */
export function rear(s: Shape, x0: number, x1: number, y0: number, y1: number, z: number): void {
  s.face([
    [x0, y0, z],
    [x1, y0, z],
    [x1, y1, z],
    [x0, y1, z],
  ]);
}
/** A rectangle seen from above. */
export function top(s: Shape, x0: number, x1: number, z0: number, z1: number, y: number): void {
  s.face([
    [x0, y, z0],
    [x0, y, z1],
    [x1, y, z1],
    [x1, y, z0],
  ]);
}

type Cell = Parameters<typeof printed>[0];
/** Print that reads right from the road, or with `away` from behind. Middle at (x, y). */
export function sign(
  s: Shape,
  cell: Cell,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  away = false,
): void {
  const k = away ? -1 : 1;
  s.face(
    [
      [x + (k * w) / 2, y - h / 2, z],
      [x - (k * w) / 2, y - h / 2, z],
      [x - (k * w) / 2, y + h / 2, z],
      [x + (k * w) / 2, y + h / 2, z],
    ],
    printed(cell),
  );
}

/** A disc that looks towards the road. */
export function disc(s: Shape, [x, y, z]: V3, r: number, sides: number): void {
  s.face(
    Array.from({ length: sides }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return [x - Math.cos(a) * r, y + Math.sin(a) * r, z];
    }),
  );
}

/** A short cylinder whose axis runs along z: a tyre standing in its rack. */
export function drum(s: Shape, [x, y, z]: V3, r: number, deep: number, sides: number): void {
  const ring = (at: number): V3[] =>
    Array.from({ length: sides }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return [x - Math.cos(a) * r, y + Math.sin(a) * r, at];
    });
  const [near, far] = [ring(z - deep / 2), ring(z + deep / 2)];
  s.face(near);
  s.face(far.toReversed());
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    s.face([near[i]!, far[i]!, far[j]!, near[j]!]);
  }
}
