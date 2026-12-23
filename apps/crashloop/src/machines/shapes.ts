/** Meshes that several machines use. Metres; the front looks along +Z. */
import type { MeshData } from "@vektor/engine";
import { Flat, Mesher, type V3 } from "@vektor/shell";

/** Boxes, straight edged or bevelled, as one mesh: middle, half size, bevel. */
export function boxes(...list: readonly (readonly [at: V3, half: V3, bevel?: number])[]): MeshData {
  const flat = new Flat();
  for (const [at, half, bevel = 0] of list) flat.box(at, half, bevel);
  return flat.build();
}

/** Something round or welded. `crease` in degrees. */
export function sculpt(make: (m: Mesher) => void, crease = 40): MeshData {
  const mesher = new Mesher();
  make(mesher);
  return mesher.build(crease);
}

/** 1 x 1 x 1 around the origin: for things that stretch. */
export const CUBE = boxes([
  [0, 0, 0],
  [0.5, 0.5, 0.5],
]);
/** Length 1 along +Y from the origin, radius 1: for `Piece.span`. */
export const ROD = sculpt((m) =>
  m.lathe(
    [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
    ],
    10,
    [0, 0, 0],
    "y",
  ),
);
/** Radius 1 around the origin. */
export const BALL = sculpt((m) => {
  const steps = 8;
  m.lathe(
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = (i / steps) * Math.PI;
      return [-Math.cos(a), Math.sin(a)] as const;
    }),
    14,
    [0, 0, 0],
    "y",
  );
}, 60);
