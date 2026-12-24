/** Meshes that several machines use. Metres; the front looks along +Z. */
import type { MeshData } from "@vektor/engine";
import type { Material } from "@vektor/engine";
import { Flat, glyphs, Mesher, textWidth, type V3 } from "@vektor/shell";
import type { Group, Piece, Pose } from "./stage";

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

const engraved = new Map<string, MeshData | null>();
function letterMesh(letter: string): MeshData | null {
  let mesh = engraved.get(letter);
  if (mesh === undefined) {
    const flat = new Flat();
    for (const outline of glyphs(letter, 1))
      flat.face(
        outline.map(([x, y]) => [x, y, 0]),
        [0, 0, 1],
      );
    engraved.set(letter, (mesh = flat.triangles > 0 ? flat.build() : null));
  }
  return mesh;
}

/** Writing for good, turned by `rz` in the plane of its front: up the back of a binder, on a crooked frame. */
export function engrave(
  group: Group,
  look: Material,
  at: Pose,
  text: string,
  size: number,
  [x, y, z]: V3,
  rz = 0,
): Engraved[] {
  const out: Engraved[] = [];
  // The middle of the line, half way up the capitals, is at x, y.
  const cos = Math.cos(rz);
  const sin = Math.sin(rz);
  const start = -textWidth(text, size) / 2;
  let before = "";
  for (const ch of text) {
    const mesh = letterMesh(ch);
    if (mesh) {
      const u = start + (before ? textWidth(`${before}.`, size) - textWidth(".", size) : 0);
      const px = x + cos * u + sin * size * 0.5;
      const py = y + sin * u - cos * size * 0.5;
      const fitting = [mesh, look, { castsShadow: false }] as const;
      const piece = group.put(fitting, at, px, py, z, size, size, 1, 0, 0, rz);
      out.push({ piece, x: px, y: py, z, sx: size, sy: size, sz: 1, rz });
    }
    before += ch;
  }
  return out;
}

/** A piece and where it was put, so that it can be moved later. */
export interface Engraved {
  piece: Piece;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rz: number;
}
