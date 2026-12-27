/** Where the elevated railway runs: over Lake Street and Wabash Avenue, where one races below it, and over Wells Street with the west side of the Loop. */
import type { V3 } from "@vektor/shell";
import file from "../../../../data/chicago.json";
import { readCourse, SPACING } from "../../../course/course";

export type P2 = readonly [number, number];
/** From the road to the top of the rails, metres. */
export const OVER = 7.4;
/** From the middle to that of a track. */
export const TRACK = 2.05;
/** From one pair of posts to the next. */
export const BAY = 15;

/** In the middle between both tracks of the map. */
const LINES: readonly (readonly P2[])[] = [
  // From the west over the river along Lake Street, round the corner, down Wabash Avenue.
  [
    ...([
      [-1500, 476],
      [-1096, 475],
      [-1052, 474],
      [-840, 474],
      [-600, 473.5],
      [28, 471],
    ] as const),
    ...([
      [42, 473.5],
      [51, 479],
      [57.5, 487.5],
      [60, 499],
      [60.5, 523],
    ] as const),
    ...([
      [65, 750],
      [72, 1120],
      [77, 1417],
      [77.5, 1476],
      [79, 1605],
      [76, 1625],
    ] as const),
    ...([
      [64, 1662],
      [30, 1722],
      [18, 1752],
      [15, 1800],
      [25, 2395],
      [34, 2600],
    ] as const),
  ],
  // From the north over the river along Wells Street, then Van Buren Street.
  [
    ...([
      [-640, -8],
      [-612, 15],
      [-590, 36],
      [-581, 60],
      [-579, 150],
      [-576, 330],
      [-576, 440],
    ] as const),
    ...([
      [-575, 500],
      [-572, 640],
      [-557, 1435],
      [-552, 1448],
      [-541, 1457],
      [-528, 1460],
    ] as const),
    ...([
      [-296, 1457],
      [-88, 1452.5],
      [-15, 1447.5],
      [44, 1446.5],
      [62, 1443],
      [77, 1417],
    ] as const),
  ],
];
const { points } = readCourse(file);
const UNDER = points.filter(
  (p) => p.half < 7.2 && p.x < 100 && p.x > -825 && p.z > 460 && p.z < 1700,
);

/** Height of the rails: over the road below, but without its dips. */
function heightAt(x: number, z: number): number {
  let [sum, weight] = [0, 0];
  for (const p of UNDER) {
    const w = Math.exp(-((p.x - x) ** 2 + (p.z - z) ** 2) / (2 * 90 ** 2)) + 1e-9;
    sum += p.y * w;
    weight += w;
  }
  return sum / weight + OVER;
}

export interface Step {
  /** Top of the rails, in the middle. */
  at: V3;
  /** Ahead, unit. */
  ahead: P2;
  /** Metres along the line. */
  s: number;
}
/** The lines, a step every `every` metres. */
export function steps(line: number, every: number): Step[] {
  const path = LINES[line]!;
  const long = path.slice(1).map(([x, z], i) => Math.hypot(x - path[i]![0], z - path[i]![1]));
  const total = long.reduce((a, b) => a + b, 0);
  const put = (s: number): P2 => {
    let rest = Math.max(0, Math.min(total - 0.01, s));
    let i = 0;
    while (i < long.length - 1 && rest > long[i]!) rest -= long[i++]!;
    const [[ax, az], [bx, bz]] = [path[i]!, path[i + 1]!];
    const t = rest / long[i]!;
    return [ax + (bx - ax) * t, az + (bz - az) * t];
  };
  return Array.from({ length: Math.floor(total / every) + 1 }, (_, i) => {
    const s = i * every;
    // Rounded over some metres, so that a train does not turn in jerks.
    const [x, z] = [-6, 0, 6]
      .map((d) => put(s + d))
      .reduce<[number, number]>((m, p) => [m[0] + p[0] / 3, m[1] + p[1] / 3], [0, 0]);
    const [a, b] = [put(s - 5), put(s + 5)];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return {
      at: [x, heightAt(x, z), z],
      ahead: [(b[0] - a[0]) / size, (b[1] - a[1]) / size],
      s,
    };
  });
}
export const LINE_COUNT = LINES.length;

/** Whether a post at a place leaves the course and its crossings free. */
const crossings = readCourse(file).signals.map(({ x, z, s }) => ({
  x,
  z,
  i: Math.round(s / SPACING),
}));
export function isFree(x: number, z: number): boolean {
  for (const p of points)
    if (Math.abs(p.x - x) < 14 && Math.hypot(p.x - x, p.z - z) < p.half + 0.42) return false;
  return crossings.every(({ x: cx, z: cz }) => Math.hypot(cx - x, cz - z) > 12.5);
}
/** Where trains stop: x or z from, to; how far the platforms' edges are from the middle, and an old one or a new one. */
export const STATIONS = [
  { line: 0, along: "x", from: -430, to: -293, modern: false },
  { line: 0, along: "z", from: 768, to: 903, modern: true },
  { line: 0, along: "z", from: 1091, to: 1232, modern: false },
  { line: 1, along: "z", from: 105, to: 205, modern: false },
  { line: 1, along: "z", from: 778, to: 916, modern: false },
] as const;
export const stationAt = (line: number, [x, , z]: V3): (typeof STATIONS)[number] | undefined =>
  STATIONS.find((s) => {
    const v = s.along === "x" ? x : z;
    return s.line === line && v >= s.from && v <= s.to && (s.along === "z" || z > 400);
  });
