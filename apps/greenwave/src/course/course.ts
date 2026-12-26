/** A course as the game knows it, and its file. How it is made: `make.ts`. Metres, x east, y above the sea, z south. */

/** Between two points along the way. */
export const SPACING = 4;

export interface CoursePoint {
  x: number;
  y: number;
  z: number;
  /** Room to both sides of the line that may be driven on. */
  half: number;
}
export interface Signal {
  /** Along the way. */
  s: number;
  x: number;
  z: number;
  /** Where the crossing street leads: `atan2(x, z)`. */
  turn: number;
}
export interface Course {
  length: number;
  points: CoursePoint[];
  signals: Signal[];
}

/** Of the file: centimetres, all x, then all y, z and `half`. */
interface Packed {
  points: number[];
  signals: number[];
}
const UNIT = 100;
const cm = (v: number): number => Math.round(v * UNIT);

export function packCourse({ points, signals }: Course): Packed {
  const row = (of: (p: CoursePoint) => number): number[] => points.map((p) => cm(of(p)));
  return {
    points: [row((p) => p.x), row((p) => p.y), row((p) => p.z), row((p) => p.half)].flat(),
    signals: signals.flatMap(({ s, x, z, turn }) => [cm(s), cm(x), cm(z), Math.round(turn * 1000)]),
  };
}

export function readCourse({ points: all, signals }: Packed): Course {
  const count = all.length / 4;
  const at = (axis: number, i: number): number => all[axis * count + i]! / UNIT;
  return {
    length: (count - 1) * SPACING,
    points: Array.from({ length: count }, (_, i) => ({
      x: at(0, i),
      y: at(1, i),
      z: at(2, i),
      half: at(3, i),
    })),
    signals: Array.from({ length: signals.length / 4 }, (_, i) => ({
      s: signals[i * 4]! / UNIT,
      x: signals[i * 4 + 1]! / UNIT,
      z: signals[i * 4 + 2]! / UNIT,
      turn: signals[i * 4 + 3]! / 1000,
    })),
  };
}

/** Where one is after `s` metres: x, y, z and the way it goes there, `atan2(x, z)`. Writes and returns `out`. */
export function placeAt(course: Course, s: number, out: [number, number, number, number]) {
  const { points } = course;
  const u = Math.min(points.length - 1.001, Math.max(0, s / SPACING));
  const i = Math.floor(u);
  const [a, b] = [points[i]!, points[i + 1]!];
  const t = u - i;
  out[0] = a.x + (b.x - a.x) * t;
  out[1] = a.y + (b.y - a.y) * t;
  out[2] = a.z + (b.z - a.z) * t;
  out[3] = Math.atan2(b.x - a.x, b.z - a.z);
  return out;
}
