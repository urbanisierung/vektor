/** The course for things that follow it: `Course` of packages/racing, and frames to stand things in. */
import type { MeshData } from "@vektor/engine";
import type { Course as Strips } from "@vektor/racing";
import { type Course, type CoursePoint, SPACING } from "../course/course";

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

/** Room beside the middle at `s`: `half` or `road` of the points, in between. */
export function wide(course: Course, s: number, of: "half" | "road" = "half"): number {
  const { points } = course;
  const u = clamp(s / SPACING, 0, points.length - 1.001);
  const i = Math.floor(u);
  return points[i]![of] + (points[i + 1]![of] - points[i]![of]) * (u - i);
}

/** Unit, level, to the right of the way at each point: where the sim has it, across the neighbours. */
function rights(points: readonly CoursePoint[]): Float64Array {
  const out = new Float64Array(points.length * 2);
  points.forEach((_, i) => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
    const [x, z] = [b.x - a.x, b.z - a.z];
    const size = Math.hypot(x, z) || 1;
    out[i * 2] = -z / size;
    out[i * 2 + 1] = x / size;
  });
  return out;
}

export interface Along extends Strips {
  /** The same course, with `rise` metres added: for ground that lies on the city's. */
  lifted(rise: number): Strips;
}
export function along(course: Course): Along {
  const { points } = course;
  const right = rights(points);
  const of = (rise: number): Strips => ({
    length: course.length,
    at(places) {
      const out = new Float32Array(places.length * 4);
      for (let n = 0; n < places.length / 2; n++) {
        const u = clamp(places[n * 2]! / SPACING, 0, points.length - 1.0001);
        const d = places[n * 2 + 1]!;
        const i = Math.floor(u);
        const t = u - i;
        const [a, b] = [points[i]!, points[i + 1]!];
        const mix = (p: number, q: number): number => p + (q - p) * t;
        const [rx, rz] = [
          mix(right[i * 2]!, right[i * 2 + 2]!),
          mix(right[i * 2 + 1]!, right[i * 2 + 3]!),
        ];
        const lean = d < 0 ? mix(a.left, b.left) : mix(a.right, b.right);
        out[n * 8] = mix(a.x, b.x) + rx * d;
        out[n * 8 + 1] = mix(a.y, b.y) + Math.abs(d) * lean + rise;
        out[n * 8 + 2] = mix(a.z, b.z) + rz * d;
        const climb = (b.y - a.y) / SPACING;
        const side = d < 0 ? -lean : lean;
        // Ahead is right turned a quarter to the left.
        const [nx, nz] = [-climb * rz - side * rx, climb * rx - side * rz];
        const size = Math.hypot(nx, 1, nz);
        out[n * 8 + 3] = nx / size;
        out[n * 8 + 4] = 1 / size;
        out[n * 8 + 5] = nz / size;
      }
      return out;
    },
  });
  return { ...of(0), lifted: of };
}

/** One mesh out of several. */
export function merge(parts: readonly MeshData[]): MeshData {
  const floats = parts.reduce((n, p) => n + p.vertices.length, 0);
  const count = parts.reduce((n, p) => n + p.indices.length, 0);
  const vertices = new Float32Array(floats);
  const indices = new Uint32Array(count);
  let [v, i] = [0, 0];
  for (const part of parts) {
    vertices.set(part.vertices, v);
    for (const index of part.indices) indices[i++] = index + v / 8;
    v += part.vertices.length;
  }
  return { vertices, indices };
}
