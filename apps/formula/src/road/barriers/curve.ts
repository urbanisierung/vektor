/** The line that cars hit, on one side of the road, and where things stand along it. */
import type { Road } from "@vektor/formula-wasm";
import type { Point } from "./mesh";

/** Metres between samples. */
const FINE = 0.5;

export interface Spot {
  /** On the ground, `off` metres behind the line. */
  p: Point;
  /** Level, away from the road. */
  n: Point;
}

export interface Curve {
  at(s: number, off?: number): Spot;
  /** Metres along the line from the start to `s`, and back. */
  arc(s: number): number;
  along(arc: number): number;
  readonly total: number;
}

export const wrap = (s: number, length: number): number => ((s % length) + length) % length;

/** `edge()` of road/index.ts: between two nodes. */
export function edge(road: Road, s: number, right: boolean, key: "wall" | "width"): number {
  const { nodes, length } = road;
  const place = wrap(s, length) / (length / nodes.length);
  const i = Math.floor(place) % nodes.length;
  const [a, b] = [nodes[i]!, nodes[(i + 1) % nodes.length]!];
  const [p, q] = right ? [a.right, b.right] : [a.left, b.left];
  return p[key] + (q[key] - p[key]) * (place - Math.floor(place));
}

export function wallCurve(road: Road, right: boolean): Curve {
  const n = Math.ceil(road.length / FINE);
  const step = road.length / n;
  const sign = right ? 1 : -1;
  const found = new Float64Array(n * 3);
  const places = new Float32Array(2048 * 2);
  for (let first = 0; first < n; first += 2048) {
    const count = Math.min(2048, n - first);
    for (let i = 0; i < count; i++) {
      const s = (first + i) * step;
      places.set([s, sign * edge(road, s, right, "wall")], i * 2);
    }
    const answer = road.at(places.subarray(0, count * 2));
    for (let i = 0; i < count; i++) found.set(answer.subarray(i * 8, i * 8 + 3), (first + i) * 3);
  }
  const point = (i: number, k: number): number => found[(((i % n) + n) % n) * 3 + k]!;
  const out = new Float64Array(n * 2);
  const arcs = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    // The road's own right, and the normal of the line where that is near it: on the inside of a hairpin the line
    // comes almost to a point and has none of its own.
    const sign2 = 2 * sign;
    const at = i * step;
    const wall = sign * edge(road, at, right, "wall");
    const across = road.at([at, wall, at, wall + sign2]);
    const [rx, rz] = [across[8]! - across[0]!, across[10]! - across[2]!];
    const r = Math.hypot(rx, rz) || 1;
    const [tx, tz] = [point(i + 2, 0) - point(i - 2, 0), point(i + 2, 2) - point(i - 2, 2)];
    const size = Math.hypot(tx, tz);
    let [nx, nz] = [(-tz * sign) / size, (tx * sign) / size];
    if (!(size > 0.5 && (nx * rx + nz * rz) / r > 0.25)) [nx, nz] = [rx / r, rz / r];
    out.set([nx, nz], i * 2);
    arcs[i + 1] =
      arcs[i]! + Math.hypot(point(i + 1, 0) - point(i, 0), point(i + 1, 2) - point(i, 2));
  }
  const total = arcs[n]!;
  return {
    total,
    at(s, off = 0) {
      const place = wrap(s, road.length) / step;
      const i = Math.floor(place) % n;
      const t = place - Math.floor(place);
      const j = (i + 1) % n;
      let nx = out[i * 2]! * (1 - t) + out[j * 2]! * t;
      let nz = out[i * 2 + 1]! * (1 - t) + out[j * 2 + 1]! * t;
      const size = Math.hypot(nx, nz) || 1;
      [nx, nz] = [nx / size, nz / size];
      const mix = (k: number): number => point(i, k) * (1 - t) + point(j, k) * t;
      return { p: [mix(0) + nx * off, mix(1), mix(2) + nz * off], n: [nx, 0, nz] };
    },
    arc(s) {
      const laps = Math.floor(s / road.length);
      const place = wrap(s, road.length) / step;
      const i = Math.min(n - 1, Math.floor(place));
      return laps * total + arcs[i]! + (arcs[i + 1]! - arcs[i]!) * (place - i);
    },
    along(arc) {
      const laps = Math.floor(arc / total);
      const rest = arc - laps * total;
      let [low, high] = [0, n];
      while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (arcs[mid]! <= rest) low = mid;
        else high = mid;
      }
      const span = arcs[high]! - arcs[low]! || 1;
      return laps * road.length + (low + (rest - arcs[low]!) / span) * step;
    },
  };
}
