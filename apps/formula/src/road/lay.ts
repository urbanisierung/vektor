/** The ground of a circuit for the engine's `setTrack`: points, facts and a map of what lies where, out of the road that the cars drive on. */
import type { TrackDesc } from "@vektor/engine";
import { ANSWER, ASKED, type Edge, type Road, Surface } from "@vektor/formula-wasm";
import type { Ground } from "../part";

/** `KERB` in crates/racing/src/ribbon.rs. */
export const KERB = 1.3;
export const LINE = 0.15;
/** How far the ground goes on beyond the walls, sinking into the land. */
export const SKIRT = 5;
/** Metres beyond the edge of the road that the map knows. */
export const REACH = 52;
/** Quads along the road that belong together, see `trackplan.ts`. */
const PIECE = 24;
/** Columns: across the road as shares of its half width, and beyond its edge in metres. */
const ACROSS = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];
const BEYOND = [0.6 * KERB, KERB, 2.3, 3.8, 6, 10, 16, 26];
const OUTER = BEYOND.length + 3;
export const COLUMNS = ACROSS.length + 2 * OUTER;
export const EDGES = [OUTER, OUTER + ACROSS.length - 1] as const;

/** Painted ground beyond the road: stripes on the asphalt, metres along the road and beyond its edge. */
export interface Painted {
  from: number;
  to: number;
  side: "left" | "right";
  /** Beyond the edge, where it begins and ends. */
  out: readonly [number, number];
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Sides of the road between its nodes. */
export function sidesOf({ nodes, length }: Pick<Road, "nodes" | "length">) {
  const n = nodes.length;
  // As `Ribbon`: distances on the level between nodes.
  const at = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const [a, b] = [nodes[i]!.pos, nodes[(i + 1) % n]!.pos];
    at[i + 1] = at[i]! + Math.hypot(b[0] - a[0], b[2] - a[2]);
  }
  const seek = (s: number): [number, number] => {
    const x = ((s % length) + length) % length;
    let i = Math.min(n - 1, Math.floor((x / length) * n));
    while (i > 0 && at[i]! > x) i--;
    while (i < n - 1 && at[i + 1]! <= x) i++;
    return [i, (x - at[i]!) / (at[i + 1]! - at[i]!)];
  };
  return {
    value(s: number, right: boolean, key: keyof Edge): number {
      const [i, t] = seek(s);
      const [a, b] = [nodes[i]!, nodes[(i + 1) % n]!];
      return right ? lerp(a.right[key], b.right[key], t) : lerp(a.left[key], b.left[key], t);
    },
    /** The nearer node, whose surfaces count. */
    nearer(s: number, right: boolean): Edge {
      const [i, t] = seek(s);
      const node = nodes[t < 0.5 ? i : (i + 1) % n]!;
      return right ? node.right : node.left;
    },
  };
}

/** Where row `r` of the points lies, metres right of the middle, from left to right. */
export function acrossAt(
  sides: ReturnType<typeof sidesOf>,
  s: number,
  out: Float32Array | number[],
  skirt = SKIRT,
): void {
  for (const right of [false, true]) {
    const sign = right ? 1 : -1;
    const width = sides.value(s, right, "width");
    const end = Math.max(sides.value(s, right, "wall"), width + KERB);
    const put = (k: number, d: number): void => {
      out[right ? EDGES[1] + 1 + k : EDGES[0] - 1 - k] = sign * d;
    };
    BEYOND.forEach((b, k) => put(k, Math.min(width + b, end)));
    put(BEYOND.length, end);
    put(BEYOND.length + 1, end + skirt * 0.4);
    put(BEYOND.length + 2, end + skirt);
    ACROSS.forEach((share, k) => {
      if (right ? share >= 0 : share < 0) out[OUTER + k] = share * width;
    });
  }
}

/** `tight`: there, on a bridge, the ground ends at the barriers. */
export function layPoints(
  road: Road,
  step = 2,
  tight?: { from: number; to: number },
): Float32Array<ArrayBuffer> {
  const rows = Math.round(road.length / step / PIECE) * PIECE + 1;
  const points = new Float32Array(rows * COLUMNS * 8);
  const sides = sidesOf(road);
  const row = new Float32Array(COLUMNS);
  const places = new Float32Array(rows * COLUMNS * 2);
  const isTight = (s: number): boolean => !!tight && s >= tight.from && s <= tight.to;
  for (let r = 0; r < rows; r++) {
    const s = (road.length * r) / (rows - 1);
    acrossAt(sides, s, row, isTight(s) ? 0.4 : SKIRT);
    for (let c = 0; c < COLUMNS; c++) places.set([s, row[c]!], (r * COLUMNS + c) * 2);
  }
  for (let first = 0; first < rows * COLUMNS; first += ASKED) {
    const n = Math.min(ASKED, rows * COLUMNS - first);
    const found = road.at(places.subarray(first * 2, (first + n) * 2));
    for (let i = 0; i < n; i++) {
      const o = (first + i) * 8;
      const c = (first + i) % COLUMNS;
      const deep = c === 0 || c === COLUMNS - 1 ? 1.2 : c === 1 || c === COLUMNS - 2 ? 0.1 : 0;
      for (let k = 0; k < 6; k++) points[o + k] = found[i * ANSWER + k]!;
      points[o + 1]! -= isTight(places[(first + i) * 2]!) ? deep * 0.05 : deep;
      points[o + 6] = places[(first + i) * 2 + 1]!;
      points[o + 7] = places[(first + i) * 2]!;
    }
  }
  return points;
}

/** Two rows, one number of each per metre. */
export function layFacts(road: Road): Float32Array<ArrayBuffer> {
  const n = Math.round(road.length);
  const step = road.length / n;
  const out = new Float32Array(n * 8);
  const sides = sidesOf(road);
  const line = new Float32Array(n);
  const speed = new Float32Array(n);
  for (let first = 0; first < n; first += ASKED) {
    const some = Float32Array.from({ length: Math.min(ASKED, n - first) }, (_, i) => first + i);
    const found = road.ideal(some.map((i) => i * step));
    for (let i = 0; i < some.length; i++) {
      line[first + i] = found[i * 2]!;
      speed[first + i] = found[i * 2 + 1]!;
    }
  }
  const at = (list: Float32Array, i: number): number => list[((i % n) + n) % n]!;
  // The line's bend: that of its points in the plane, over 8 m each way.
  const spots = new Float32Array(n * 2);
  for (let first = 0; first < n; first += ASKED) {
    const count = Math.min(ASKED, n - first);
    const ask = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) ask.set([(first + i) * step, line[first + i]!], i * 2);
    const found = road.at(ask);
    for (let i = 0; i < count; i++)
      spots.set([found[i * ANSWER]!, found[i * ANSWER + 2]!], (first + i) * 2);
  }
  const bend = (i: number): number => {
    const p = (k: number): [number, number] => {
      const j = (((i + k) % n) + n) % n;
      return [spots[j * 2]!, spots[j * 2 + 1]!];
    };
    const [a, b, c] = [p(-8), p(0), p(8)];
    const [ux, uz, vx, vz] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
    const around = Math.hypot(ux, uz) * Math.hypot(vx, vz) * Math.hypot(ux + vx, uz + vz);
    return (2 * (ux * vz - uz * vx)) / Math.max(around, 1e-6);
  };
  for (let i = 0; i < n; i++) {
    const s = i * step;
    out.set(
      [
        sides.value(s, false, "width"),
        sides.value(s, true, "width"),
        sides.value(s, false, "kerb"),
        sides.value(s, true, "kerb"),
      ],
      i * 4,
    );
    // Deceleration over 16 m; 40 m/s² is all they have.
    const slows = (at(speed, i - 8) ** 2 - at(speed, i + 8) ** 2) / (2 * 16 * step);
    out.set([line[i]!, speed[i]!, Math.max(0, Math.min(1, slows / 40)), bend(i)], (n + i) * 4);
  }
  return out;
}

/** What lies beside the road: `TrackDesc.cover`. */
export function layCover(
  road: Road,
  painted: readonly Painted[],
  coarse = false,
  /** What grass is drawn as. */
  verge?: "gravel",
  /** No gap where hard ground, gravel and grass meet: the engine draws nothing where none of them has half. */
  closed = false,
): TrackDesc["cover"] {
  // Rows for each side; metres along the road for a texel. Phones get a quarter of the memory.
  const HALF = coarse ? 52 : 104;
  const width = Math.min(8192, Math.round(road.length / (coarse ? 2 : 1)));
  const raw = new Float32Array(width * HALF * 2 * 4);
  const sides = sidesOf(road);
  const cell = REACH / HALF;
  for (let x = 0; x < width; x++) {
    const s = ((x + 0.5) / width) * road.length;
    for (const right of [false, true]) {
      const { near, far } = sides.nearer(s, right);
      const w = sides.value(s, right, "width");
      const apron = Math.max(0, sides.value(s, right, "apron") - w);
      const paints = painted.filter(
        (p) =>
          (p.side === "right") === right &&
          (p.from <= p.to ? s >= p.from && s < p.to : s >= p.from || s < p.to),
      );
      for (let y = 0; y < HALF; y++) {
        const o = ((y + (right ? HALF : 0)) * width + x) * 4;
        // The share of the cell that the apron covers, so that its edge lies where it is and not where cells end.
        const inner = Math.max(0, Math.min(1, apron / cell - y));
        const put = (surface: number, share: number): void => {
          if (surface === Surface.asphalt) raw[o]! += share;
          else if (surface === Surface.gravel || (verge && surface === Surface.grass))
            raw[o + 1]! += share;
          else if (surface === Surface.paint) raw[o + 2]! += share;
          else if (surface === Surface.concrete) raw[o + 3]! += share;
        };
        put(near, inner);
        put(far, 1 - inner);
        for (const { out } of paints) {
          const [a, b] = [Math.max(out[0] / cell, y), Math.min(out[1] / cell, y + 1)];
          const share = Math.min(Math.max(0, b - a), raw[o]!);
          raw[o]! -= share;
          raw[o + 2]! += share;
        }
      }
    }
  }
  // Round corners: a box over 9 m along the road and 1.5 m across, on each side for itself.
  const soft = new Float32Array(raw.length);
  const long = coarse ? 2 : 4;
  for (let y = 0; y < HALF * 2; y++)
    for (let k = 0; k < 4; k++) {
      const at = (x: number): number => raw[(y * width + (((x % width) + width) % width)) * 4 + k]!;
      let sum = 0;
      for (let x = -long; x <= long; x++) sum += at(x);
      for (let x = 0; x < width; x++) {
        soft[(y * width + x) * 4 + k] = sum / (2 * long + 1);
        sum += at(x + long + 1) - at(x - long);
      }
    }
  const data = new Uint8Array(raw.length);
  for (let y = 0; y < HALF * 2; y++) {
    const [low, high] = y < HALF ? [0, HALF - 1] : [HALF, 2 * HALF - 1];
    const [a, b] = [Math.max(low, y - 1) * width * 4, Math.min(high, y + 1) * width * 4];
    const o = y * width * 4;
    for (let i = 0; i < width * 4; i++)
      data[o + i] = Math.round(((soft[a + i]! + soft[o + i]! + soft[b + i]!) / 3) * 255);
  }
  if (closed)
    for (let o = 0; o < data.length; o += 4) {
      const gravel = data[o + 1]!;
      const hard = data[o]! + data[o + 2]! + data[o + 3]!;
      // The least of the three goes and the other two share its place, so one of them has half.
      const least = Math.min(hard, gravel, 255 - hard - gravel);
      if (least <= 0 || 255 - 3 * least <= 0) continue;
      const grown = 255 / (255 - 3 * least);
      const kept = ((hard - least) / hard) * grown;
      for (const k of [0, 2, 3]) data[o + k] = Math.round(data[o + k]! * kept);
      data[o + 1] = Math.round((gravel - least) * grown);
    }
  return { width, height: HALF * 2, reach: REACH, data };
}

const UNDER = 0.2;
/** Lowers the land to 0.2 m under a place; whether it had to. */
export function sinkAt(
  { side, spacing, heights }: Ground,
  x: number,
  y: number,
  z: number,
): boolean {
  const half = ((side - 1) * spacing) / 2;
  const [u, v] = [(x + half) / spacing, (z + half) / spacing];
  const i = Math.floor(v) * side + Math.floor(u);
  // As it is drawn: each cell is split from its first corner to its last.
  const [a, b] = [u - Math.floor(u), v - Math.floor(v)];
  const [first, last] = [heights[i]!, heights[i + side + 1]!];
  const land =
    a > b
      ? first + (heights[i + 1]! - first) * a + (last - heights[i + 1]!) * b
      : first + (heights[i + side]! - first) * b + (last - heights[i + side]!) * a;
  const much = land - y + UNDER;
  if (much <= 0.01) return false;
  for (const k of [i, i + 1, i + side, i + side + 1]) heights[k]! -= much;
  return true;
}

/** Lowers the land where it would come through the ground laid by `layPoints`: its samples lie 4 m apart, bends do not. */
export function sinkUnder(points: Float32Array, ground: Ground): void {
  // Lowering a corner helps its neighbours: the second round finds little, on a steep slope the fifth still something.
  for (let round = 0, found = true; found && round < 8; round++) {
    found = false;
    for (let o = 0; o < points.length; o += 8) {
      const c = (o / 8) % COLUMNS;
      if (c < 3 || c > COLUMNS - 4) continue;
      if (sinkAt(ground, points[o]!, points[o + 1]!, points[o + 2]!)) found = true;
    }
  }
}
