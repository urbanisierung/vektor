import type { MeshData } from "@vektor/engine";

/** The road, as far as meshes need it. `Road` of a game's wasm package fits. */
export interface Course {
  readonly length: number;
  /** For pairs s, d: x, y, z, normal, surface, 0 each. */
  at(places: ArrayLike<number>): ArrayLike<number>;
}
const ANSWER = 8;
const VERTEX = 8;

/**
 * A strip along the course from `from` to `to` (metres, may run past the end of a lap): at every step a row of points, `across` metres
 * right of the centre, written by `across(s, out)`; always equally many, from left to right. `lift` raises (or lowers) them,
 * by default nothing. uv is d and s in metres, so textures can follow the road. `keep` leaves out quads between two columns.
 */
export function strip(
  course: Course,
  from: number,
  to: number,
  step: number,
  columns: number,
  across: (s: number, out: Float64Array) => void,
  lift?: (s: number, column: number) => number,
  keep?: (s: number, column: number) => boolean,
): MeshData {
  const rows = Math.max(1, Math.round((to - from) / step)) + 1;
  const places = new Float32Array(rows * columns * 2);
  const row = new Float64Array(columns);
  for (let r = 0; r < rows; r++) {
    const s = from + ((to - from) * r) / (rows - 1);
    across(s, row);
    for (let c = 0; c < columns; c++) {
      places[(r * columns + c) * 2] = s;
      places[(r * columns + c) * 2 + 1] = row[c]!;
    }
  }
  const vertices = new Float32Array(rows * columns * VERTEX);
  const most = 2048;
  for (let first = 0; first < rows * columns; first += most) {
    const n = Math.min(most, rows * columns - first);
    const found = course.at(places.subarray(first * 2, (first + n) * 2));
    for (let i = 0; i < n; i++) {
      const o = (first + i) * VERTEX;
      for (let k = 0; k < 6; k++) vertices[o + k] = found[i * ANSWER + k]!;
      const s = places[(first + i) * 2]!;
      vertices[o + 1] = vertices[o + 1]! + (lift?.(s, (first + i) % columns) ?? 0);
      vertices[o + 6] = places[(first + i) * 2 + 1]!;
      vertices[o + 7] = s;
    }
  }
  const indices: number[] = [];
  for (let r = 1; r < rows; r++) {
    const s = from + ((to - from) * (r - 0.5)) / (rows - 1);
    for (let c = 1; c < columns; c++) {
      if (keep && !keep(s, c - 1)) continue;
      const a = (r - 1) * columns + c - 1;
      const b = a + columns;
      // Ahead is into the picture, right is right: counter-clockwise from above.
      indices.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  return { vertices, indices: new Uint32Array(indices) };
}

/**
 * Something with one profile along the course: walls, fences, rails. `profile`: points (metres right of `along(s)`, metres over the
 * ground there), seen with the course running away from you, in an order that keeps the outside on the left. Flat shaded.
 */
export function extrude(
  course: Course,
  from: number,
  to: number,
  step: number,
  along: (s: number) => number,
  profile: readonly (readonly [number, number])[],
): MeshData {
  const rows = Math.max(1, Math.round((to - from) / step)) + 1;
  const spots = new Float32Array(rows * 4);
  for (let r = 0; r < rows; r++) {
    const s = from + ((to - from) * r) / (rows - 1);
    const d = along(s);
    spots.set([s, d, s, d + 1], r * 4);
  }
  // Copied: the answer belongs to the next question, too.
  const found = Float32Array.from(course.at(spots));
  const faces = profile.length - 1;
  const vertices = new Float32Array(rows * faces * 2 * VERTEX);
  const indices: number[] = [];
  for (let r = 0; r < rows; r++) {
    const a = r * 2 * ANSWER;
    const [rx, rz] = [found[a + ANSWER]! - found[a]!, found[a + ANSWER + 2]! - found[a + 2]!];
    const size = Math.hypot(rx, rz) || 1;
    let run = 0;
    for (let f = 0; f < faces; f++) {
      const [p, q] = [profile[f]!, profile[f + 1]!];
      const [du, dv] = [q[0] - p[0], q[1] - p[1]];
      const long = Math.hypot(du, dv) || 1;
      for (let e = 0; e < 2; e++) {
        const [u, v] = e ? q : p;
        vertices.set(
          [
            found[a]! + (rx / size) * u,
            found[a + 1]! + v,
            found[a + 2]! + (rz / size) * u,
            ((-dv / long) * rx) / size,
            du / long,
            ((-dv / long) * rz) / size,
            run + e * long,
            spots[r * 4]!,
          ],
          (r * faces + f) * 2 * VERTEX + e * VERTEX,
        );
      }
      run += long;
      if (r === 0) continue;
      const b = (r * faces + f) * 2;
      const c = b - faces * 2;
      indices.push(c, c + 1, b + 1, c, b + 1, b);
    }
  }
  return { vertices, indices: new Uint32Array(indices) };
}
