/** A course as the game knows it, and its file. How it is made: `make.ts`. Metres, x east, y above the sea, z south. */

/** Between two points along the way. */
export const SPACING = 4;

export interface CoursePoint {
  x: number;
  y: number;
  z: number;
  /** Room to both sides of the line that may be driven on. */
  half: number;
  /** Of it the road; the rest is pavement. */
  road: number;
  /** Rise per metre to the left and to the right. */
  left: number;
  right: number;
  /** On a ramp or a bridge. */
  deck: boolean;
}
export interface Signal {
  /** Along the way. */
  s: number;
  x: number;
  z: number;
  /** Where the crossing street leads: `atan2(x, z)`. */
  turn: number;
  /** It goes on on the other side of the course. */
  through: boolean;
}
export interface Course {
  length: number;
  points: CoursePoint[];
  signals: Signal[];
}

/** The file: a row per point (centimetres, thousandths for the rises) and per signal. */
export interface Packed {
  points: number[][];
  signals: number[][];
}
const round = (v: number, unit = 100): number => Math.round(v * unit);

export const packCourse = ({ points, signals }: Course): Packed => ({
  points: points.map((p) => [
    ...[p.x, p.y, p.z, p.half, p.road].map((v) => round(v)),
    round(p.left, 1000),
    round(p.right, 1000),
    Number(p.deck),
  ]),
  signals: signals.map((q) => [
    ...[q.s, q.x, q.z].map((v) => round(v)),
    round(q.turn, 1000),
    Number(q.through),
  ]),
});

export const readCourse = ({ points, signals }: Packed): Course => ({
  length: (points.length - 1) * SPACING,
  points: points.map(
    ([x = 0, y = 0, z = 0, half = 0, road = 0, left = 0, right = 0, deck = 0]) => ({
      x: x / 100,
      y: y / 100,
      z: z / 100,
      half: half / 100,
      road: road / 100,
      left: left / 1000,
      right: right / 1000,
      deck: deck === 1,
    }),
  ),
  signals: signals.map(([s = 0, x = 0, z = 0, turn = 0, through = 0]) => ({
    s: s / 100,
    x: x / 100,
    z: z / 100,
    turn: turn / 1000,
    through: through === 1,
  })),
});

/** Of `Surface` in crates/racing. */
const CONCRETE = 5;
/** For the sim: "TRK1" as `Ribbon::read` in crates/racing has it, and after it a count and six floats a signal: s, x, y, z, turn, and 1 for a way through. */
export function simFile({ points, signals }: Course): Uint8Array {
  const out = new Uint8Array(12 + points.length * 76 + 4 + signals.length * 24);
  const view = new DataView(out.buffer);
  out.set(new TextEncoder().encode("TRK1"));
  view.setUint32(4, points.length, true);
  let at = 12;
  const put = (...values: number[]): void => {
    for (const v of values) {
      view.setFloat32(at, v, true);
      at += 4;
    }
  };
  for (const { x, y, z, half, road, left, right } of points) {
    put(x, y, z);
    for (const rise of [left, right]) put(road, rise, 0, rise, half, half, CONCRETE, CONCRETE);
  }
  view.setUint32(at, signals.length, true);
  at += 4;
  for (const { s, x, z, turn, through } of signals)
    put(
      s,
      x,
      points[Math.min(points.length - 1, Math.round(s / SPACING))]!.y,
      z,
      turn,
      Number(through),
    );
  return out;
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
