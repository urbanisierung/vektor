/** Which pieces of a race track are drawn this frame, and which square metres beside it get blades. Pure, for track.ts. */
import { type Tier, type TrackDesc } from "../api";
import { type BladePlan, FARTHEST, LEVEL_AT, LEVEL_CAP, LEVELS, TILES } from "./turfplan";

export const TRACK_BLADES: Record<Tier, BladePlan | null> = {
  phone: null,
  low: null,
  medium: { most: 700, full: 2.5, reach: 18 },
  high: { most: 1500, full: 3, reach: 34 },
  ultra: { most: 2200, full: 3.5, reach: 42 },
};
/** Rows of quads in a piece. */
export const PIECE = 24;
/** Rows left out at each level, and from how many metres on. */
export const STRIDES = [1, 2, 4] as const;
const STRIDE_FROM = [0, 140, 420] as const;
export const POINT = 8;
export const SQUARE_FLOATS = 16;
/** Bits of `TrackPlan.sown`: whether grass or gravel may lie on a square metre. */
const SOWN = 1;

export interface TrackPlan {
  pieces: number;
  /** Min and max of each piece. */
  boxes: Float32Array;
  /** Metres beyond the edge that `sown` knows, whole. */
  far: number;
  /** Per metre of road, then side (left first), then metre beyond the edge. */
  sown: Uint8Array;
}

export function planTrack(desc: TrackDesc): TrackPlan {
  const { points, columns, cover, length } = desc;
  const rows = points.length / POINT / columns - 1;
  if (!Number.isInteger(rows / PIECE))
    throw new Error(`A track needs a multiple of ${PIECE} rows of quads, not ${rows}.`);
  const pieces = rows / PIECE;
  const boxes = new Float32Array(pieces * 6);
  for (let i = 0; i < pieces; i++) {
    boxes.fill(Infinity, i * 6, i * 6 + 3);
    boxes.fill(-Infinity, i * 6 + 3, i * 6 + 6);
    for (let v = i * PIECE * columns; v < ((i + 1) * PIECE + 1) * columns; v++)
      for (let k = 0; k < 3; k++) {
        const x = points[v * POINT + k]!;
        boxes[i * 6 + k] = Math.min(boxes[i * 6 + k]!, x);
        boxes[i * 6 + 3 + k] = Math.max(boxes[i * 6 + 3 + k]!, x);
      }
  }
  const far = Math.floor(cover.reach);
  const metres = Math.floor(length);
  const sown = new Uint8Array(metres * 2 * far);
  const half = cover.height / 2;
  for (let s = 0; s < metres; s++)
    for (let side = 0; side < 2; side++)
      for (let b = 0; b < far; b++) {
        // Asphalt, paint and concrete at the middle of the square: near an edge the shader decides.
        const u = Math.min(cover.width - 1, Math.floor(((s + 0.5) / length) * cover.width));
        const v = Math.min(half - 1, Math.floor(((b + 0.5) / cover.reach) * half)) + side * half;
        const o = (v * cover.width + u) * 4;
        const hard = cover.data[o]! + cover.data[o + 2]! + cover.data[o + 3]!;
        if (hard < 250) sown[(s * 2 + side) * far + b] = SOWN;
      }
  return { pieces, boxes, far, sown };
}

/** Triangles of one piece, for `drawIndexed` with a base vertex. */
export function pieceIndices(columns: number, stride: number): Uint16Array<ArrayBuffer> {
  const out = new Uint16Array((PIECE / stride) * (columns - 1) * 6);
  let n = 0;
  for (let r = 0; r < PIECE; r += stride)
    for (let c = 0; c + 1 < columns; c++) {
      const a = r * columns + c;
      const b = a + stride * columns;
      for (const i of [a, a + 1, b + 1, a, b + 1, b]) out[n++] = i;
    }
  return out;
}

const seen = (planes: Float32Array, boxes: Float32Array, o: number): boolean => {
  for (let p = 0; p < 4; p++) {
    const [a, b, c] = [planes[p * 4]!, planes[p * 4 + 1]!, planes[p * 4 + 2]!];
    const far =
      a * boxes[o + (a > 0 ? 3 : 0)]! +
      b * boxes[o + (b > 0 ? 4 : 1)]! +
      c * boxes[o + (c > 0 ? 5 : 2)]!;
    if (far + planes[p * 4 + 3]! < 0) return false;
  }
  return true;
};
export function away(boxes: Float32Array, o: number, eye: ArrayLike<number>): number {
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    const d = Math.max(boxes[o + k]! - eye[k]!, eye[k]! - boxes[o + 3 + k]!, 0);
    sum += d * d;
  }
  return Math.sqrt(sum);
}

/** Writes 0 for pieces that are not in view, else 1 + their level. */
export function choose(
  out: Uint8Array,
  { pieces, boxes }: TrackPlan,
  planes: Float32Array,
  eye: ArrayLike<number>,
  zoom: number,
): void {
  for (let i = 0; i < pieces; i++) {
    out[i] = 0;
    if (!seen(planes, boxes, i * 6)) continue;
    const d = away(boxes, i * 6, eye) / zoom;
    out[i] = d >= STRIDE_FROM[2] ? 3 : d >= STRIDE_FROM[1] ? 2 : 1;
  }
}

/**
 * Fills `squares`, per level from `LEVEL_AT` on: the corners of a square metre (here, outwards, ahead, both), in their fourth numbers its metre
 * along the road, metre beyond the edge, and side.
 */
export function sowBeside(
  squares: Float32Array,
  counts: Uint32Array,
  desc: TrackDesc,
  { pieces, boxes, far, sown }: TrackPlan,
  ends: readonly number[],
  zoom: number,
  eye: ArrayLike<number>,
  planes: Float32Array,
): void {
  counts.fill(0);
  const { points, columns, length } = desc;
  const reach = Math.min(FARTHEST, ends[LEVELS - 1]! * zoom);
  const metres = Math.floor(length);
  const step = length / (pieces * PIECE);
  const [ex, ey, ez] = [eye[0]!, eye[1]!, eye[2]!];
  for (let i = 0; i < pieces; i++) {
    if (away(boxes, i * 6, eye) > reach || !seen(planes, boxes, i * 6)) continue;
    const to = Math.min(metres, Math.ceil((i + 1) * PIECE * step));
    for (let s = Math.ceil(i * PIECE * step); s < to; s++) {
      const row = Math.min(pieces * PIECE - 1, Math.floor(s / step));
      const [t0, t1] = [s / step - row, (s + 1) / step - row];
      for (let side = 0; side < 2; side++) {
        const sign = side ? 1 : -1;
        const start = desc.edges[side]!;
        // Outwards from the column at the road's edge.
        let c = start;
        const at = row * columns;
        const edge = Math.abs(points[(at + start) * POINT + 6]!);
        for (let b = 0; b < far; b++) {
          const own = (s * 2 + side) * far + b;
          while (Math.abs(points[(at + c + sign) * POINT + 6]!) < edge + b + 0.5) {
            c += sign;
            if (c + sign < 0 || c + sign >= columns) break;
          }
          if (c + sign < 0 || c + sign >= columns) break;
          if (!sown[own]) continue;
          const p = (at + c) * POINT;
          const q = p + sign * POINT;
          const [r, u] = [p + columns * POINT, q + columns * POINT];
          const from = Math.abs(points[p + 6]!);
          const wide = Math.abs(points[q + 6]!) - from;
          if (wide < 0.01) continue;
          const [k0, k1] = [(edge + b - from) / wide, (edge + b + 1 - from) / wide];
          // The middle first: most squares are too far or out of view.
          const mid = (axis: number, k: number, t: number): number =>
            (points[p + axis]! * (1 - k) + points[q + axis]! * k) * (1 - t) +
            (points[r + axis]! * (1 - k) + points[u + axis]! * k) * t;
          const [km, tm] = [(k0 + k1) / 2, (t0 + t1) / 2];
          const [x, y, z] = [mid(0, km, tm), mid(1, km, tm), mid(2, km, tm)];
          const d = Math.max(0, Math.hypot(x - ex, y - ey, z - ez) - 0.75);
          if (d > reach) continue;
          let visible = true;
          for (let n = 0; n < 4 && visible; n++)
            visible =
              planes[n * 4]! * x + planes[n * 4 + 1]! * y + planes[n * 4 + 2]! * z >
              -0.9 - planes[n * 4 + 3]!;
          if (!visible) continue;
          let level = 0;
          while (level < LEVELS - 1 && d > ends[level]! * zoom) level++;
          while (level < LEVELS && counts[level] === LEVEL_CAP[level]) level++;
          if (level === LEVELS) return;
          const o = (LEVEL_AT[level]! + counts[level]!++) * SQUARE_FLOATS;
          for (let axis = 0; axis < 3; axis++) {
            squares[o + axis] = mid(axis, k0, t0);
            squares[o + 4 + axis] = mid(axis, k1, t0);
            squares[o + 8 + axis] = mid(axis, k0, t1);
            squares[o + 12 + axis] = mid(axis, k1, t1);
          }
          squares[o + 3] = s;
          squares[o + 7] = b;
          squares[o + 11] = sign;
        }
      }
    }
  }
}
export const SQUARES = TILES;
