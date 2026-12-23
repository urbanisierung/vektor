/** Shapes that the props share. */
import type { MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Finish } from "./finish";
import type { Face, Model, Sheet } from "./types";

/** Collects a model: `of(finish)` gives the mesher for a material. */
export class Build {
  readonly parts = new Map<Finish, Mesher>();
  readonly sheets: Sheet[] = [];
  readonly faces: Face[] = [];

  of(finish: Finish): Mesher {
    let mesher = this.parts.get(finish);
    if (!mesher) this.parts.set(finish, (mesher = new Mesher()));
    return mesher;
  }
  done(size: V3): Model {
    return { parts: this.parts, sheets: this.sheets, size, faces: this.faces };
  }
}

/**
 * A surface over `columns` x `rows` cells for a drawing: `at(s, t)` is the point at s to the right and t down,
 * both 0..1. It faces the reader for whom s runs to the right.
 */
export function patch(columns: number, rows: number, at: (s: number, t: number) => V3): MeshData {
  const vertices = new Float32Array((columns + 1) * (rows + 1) * 8);
  const indices = new Uint32Array(columns * rows * 6);
  const d = 1e-3;
  let o = 0;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const [s, t] = [i / columns, j / rows];
      const p = at(s, t);
      const [a, b] = [at(s - d, t), at(s + d, t)];
      const [e, f] = [at(s, t - d), at(s, t + d)];
      const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const [vx, vy, vz] = [e[0] - f[0], e[1] - f[1], e[2] - f[2]];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
      const length = Math.hypot(...n) || 1;
      vertices.set([...p, n[0] / length, n[1] / length, n[2] / length, s, t], o);
      o += 8;
    }
  o = 0;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i;
      const c = a + columns + 1;
      indices.set([a, c, a + 1, a + 1, c, c + 1], o);
      o += 6;
    }
  return { vertices, indices };
}

/** A flat upright rectangle around `middle`, facing +Z. */
export const panel = (width: number, height: number, middle: V3 = [0, 0, 0]): MeshData =>
  patch(1, 1, (s, t) => [middle[0] + (s - 0.5) * width, middle[1] + (0.5 - t) * height, middle[2]]);

/** The other side of a mesh, for paper seen from behind. */
export function flipped({ vertices, indices }: MeshData): MeshData {
  const v = vertices.slice();
  for (let i = 0; i < v.length; i += 8) for (let k = 3; k < 6; k++) v[i + k] = -v[i + k]!;
  const order = indices.slice();
  for (let i = 0; i < order.length; i += 3)
    [order[i + 1], order[i + 2]] = [order[i + 2]!, order[i + 1]!];
  return { vertices: v, indices: order };
}
