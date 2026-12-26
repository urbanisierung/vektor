/**
 * Makes track of what a finger drew: smooth, never too tight, around things, up onto them and over other track. Heights
 * follow from the surfaces under the finger; where the track is higher than what lies beneath, somebody will have to stack blocks.
 */
import { CLEAR, ceilingAt, groundAt, type P3, pushOut } from "./room";

/** Metres are tenths here: a sample of track every 2.5 cm. */
export const STEP = 0.25;
/** The tightest curve. */
export const RADIUS = 1.7;
/** Climbs that look natural, and the steepest one there is. */
const SLOPE = 0.36;
const STEEP = 1.5;
/** No tower higher than this over the storey it stands on. */
const TALL = 9;

/** An end that is given: it meets other track there. */
export interface Joint {
  at: P3;
  /** Level, unit: the way the new track runs there, from its start to its end. */
  way: readonly [number, number];
}
/** Points that are there already, x y z each; those near a joint do not count as crossings. */
export interface Lying {
  points: Float32Array;
}
export interface Laid {
  /** x, y, z every `STEP` or a little more. */
  points: Float32Array;
  closed: boolean;
}

/** `n` points evenly along raw points of three numbers each. */
function resample(raw: readonly number[]): Float64Array {
  const along = [0];
  for (let i = 3; i < raw.length; i += 3)
    along.push(along.at(-1)! + Math.hypot(raw[i]! - raw[i - 3]!, raw[i + 2]! - raw[i - 1]!));
  const length = along.at(-1)!;
  const n = Math.max(2, Math.floor(length / STEP) + 1);
  const out = new Float64Array(n * 3);
  let k = 1;
  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * length;
    while (k < along.length - 1 && along[k]! < s) k++;
    const span = along[k]! - along[k - 1]! || 1;
    const t = (s - along[k - 1]!) / span;
    const [a, b] = [(k - 1) * 3, k * 3];
    out[i * 3] = raw[a]! + (raw[b]! - raw[a]!) * t;
    out[i * 3 + 2] = raw[a + 2]! + (raw[b + 2]! - raw[a + 2]!) * t;
    // Storeys are not blended.
    out[i * 3 + 1] = t < 0.5 ? raw[a + 1]! : raw[b + 1]!;
  }
  return out;
}

const lengthOf = (raw: readonly number[]): number => {
  let l = 0;
  for (let i = 3; i < raw.length; i += 3)
    l += Math.hypot(raw[i]! - raw[i - 3]!, raw[i + 2]! - raw[i - 1]!);
  return l;
};

/** How far the way turns at point `i`, per unit: 1 / radius. */
function bend(xz: Float64Array, a: number, i: number, b: number): number {
  const [ux, uz] = [xz[i * 2]! - xz[a * 2]!, xz[i * 2 + 1]! - xz[a * 2 + 1]!];
  const [vx, vz] = [xz[b * 2]! - xz[i * 2]!, xz[b * 2 + 1]! - xz[i * 2 + 1]!];
  const turn = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
  return (2 * turn) / (Math.hypot(ux, uz) + Math.hypot(vx, vz) || 1);
}

/**
 * The level run of the track. `fixed` points at both ends stay where they are. Works in place on x, z pairs; `levels` are storeys.
 */
function smooth(xz: Float64Array, levels: ArrayLike<number>, fixed: number, closed: boolean): void {
  const n = xz.length / 2;
  const next = new Float64Array(xz.length);
  const at = (i: number): number => (closed ? (i + n) % n : i);
  const [from, to] = closed ? [0, n] : [Math.max(1, fixed), n - Math.max(1, fixed)];
  const soften = (much: (i: number) => number): void => {
    next.set(xz);
    for (let i = from; i < to; i++) {
      const w = much(i);
      if (w === 0) continue;
      for (let k = 0; k < 2; k++) {
        const middle = (xz[at(i - 1) * 2 + k]! + xz[at(i + 1) * 2 + k]!) / 2;
        next[i * 2 + k] = xz[i * 2 + k]! + (middle - xz[i * 2 + k]!) * w;
      }
    }
    xz.set(next);
  };
  // The trembling of a small hand.
  for (let k = 0; k < 14; k++) soften(() => 0.8);
  const tight = new Uint8Array(n);
  for (let round = 0; round < 260; round++) {
    let any = false;
    tight.fill(0);
    // The first given point counts too: that is where the bend would meet it.
    for (
      let i = closed ? 0 : fixed > 1 ? from - 1 : from;
      i < (closed ? n : fixed > 1 ? to + 1 : to);
      i++
    ) {
      if (bend(xz, at(i - 1), i, at(i + 1)) < 1 / RADIUS) continue;
      any = true;
      for (let k = -6; k <= 6; k++) {
        const j = at(i + k);
        if (j >= from && j < to) tight[j] = 1;
      }
    }
    if (round % 12 === 0)
      for (let i = from; i < to; i++) {
        // Where it climbs from one storey to another it has to pass the edge.
        const edge =
          levels[at(Math.min(i + 5, closed ? i + 5 : n - 1))] !==
          levels[at(Math.max(i - 5, closed ? i - 5 : 0))];
        if (!edge && pushOut(xz, i * 2, levels[i]!)) any = true;
      }
    if (!any) break;
    soften((i) => (tight[i] ? 0.9 : 0));
  }
}

/** Even steps again after the points have moved; storeys go along. */
function even(
  xz: Float64Array,
  levels: Float64Array,
  closed: boolean,
): [Float64Array, Float64Array] {
  const raw: number[] = [];
  const n = xz.length / 2;
  for (let i = 0; i < n + (closed ? 1 : 0); i++) {
    const k = i % n;
    raw.push(xz[k * 2]!, levels[k]!, xz[k * 2 + 1]!);
  }
  const p = resample(raw);
  const m = p.length / 3;
  const [xz2, l2] = [new Float64Array(m * 2), new Float64Array(m)];
  for (let i = 0; i < m; i++) {
    xz2[i * 2] = p[i * 3]!;
    xz2[i * 2 + 1] = p[i * 3 + 2]!;
    l2[i] = p[i * 3 + 1]!;
  }
  return [xz2, l2];
}

/** Heights that stay over `floor`, climb no steeper than need be and meet the given ends. */
function climb(
  floor: Float64Array,
  step: number,
  a: number | null,
  b: number | null,
  closed: boolean,
): Float64Array {
  const n = floor.length;
  const wide = 3;
  const at = (i: number): number =>
    closed ? ((i % (n - 1)) + n - 1) % (n - 1) : Math.min(n - 1, Math.max(0, i));
  const wanted = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let y = -Infinity;
    for (let k = -wide; k <= wide; k++) y = Math.max(y, floor[at(i + k)]!);
    wanted[i] = y;
  }
  // The ends are where they are.
  for (let k = 0; k <= wide; k++) {
    if (a !== null)
      wanted[k] =
        floor[k]! > a + k * step * STEEP ? floor[k]! : Math.min(wanted[k]!, Math.max(a, floor[k]!));
    if (b !== null)
      wanted[n - 1 - k] = Math.min(wanted[n - 1 - k]!, Math.max(b, floor[n - 1 - k]!));
  }
  if (a !== null) wanted[0] = a;
  if (b !== null) wanted[n - 1] = b;
  let out = new Float64Array(n);
  for (let slope = SLOPE; ; slope *= 1.2) {
    out = wanted.slice();
    const rounds = closed ? 2 : 1;
    for (let r = 0; r < rounds; r++) {
      for (let i = 1; i < n; i++) out[i] = Math.max(out[i]!, out[i - 1]! - slope * step);
      if (closed) out[0] = Math.max(out[0]!, out[n - 1]!);
      for (let i = n - 2; i >= 0; i--) out[i] = Math.max(out[i]!, out[i + 1]! - slope * step);
      if (closed) out[n - 1] = Math.max(out[0]!, out[n - 1]!);
    }
    const fits = (a === null || out[0]! <= a + 1e-6) && (b === null || out[n - 1]! <= b + 1e-6);
    if (fits || slope > STEEP) break;
  }
  if (a !== null) out[0] = a;
  if (b !== null) out[n - 1] = b;
  // Rounded where it begins and ends to climb. A mean over what `wide` has widened never gets under the floor.
  const soft = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    const reach = closed ? wide : Math.min(wide, i, n - 1 - i);
    for (let k = -reach; k <= reach; k++) sum += out[at(i + k)]!;
    soft[i] = sum / (reach * 2 + 1);
  }
  if (closed) soft[n - 1] = soft[0]!;
  return soft;
}

/** Points of the finger: x, y of the surface, z. Null when it is too short for track. */
export function lay(
  raw: readonly number[],
  start: Joint | null,
  end: Joint | null,
  lying: readonly Lying[] = [],
  closed = false,
): Laid | null {
  if (lengthOf(raw) < 1.2) return null;
  const first = resample(raw);
  const count = first.length / 3 - (closed ? 1 : 0);
  let levels = new Float64Array(count);
  let xz = new Float64Array(count * 2);
  for (let i = 0; i < count; i++) {
    xz[i * 2] = first[i * 3]!;
    levels[i] = first[i * 3 + 1]!;
    xz[i * 2 + 1] = first[i * 3 + 2]!;
  }
  // Given ends run straight for a moment, so that the rails meet.
  const fixed = start || end ? Math.min(3, Math.floor((count - 1) / 2)) : 1;
  const pin = (joint: Joint, from: number, sign: number): void => {
    for (let k = 0; k < fixed; k++) {
      const i = from + sign * k;
      xz[i * 2] = joint.at[0] + joint.way[0] * STEP * k * sign;
      xz[i * 2 + 1] = joint.at[2] + joint.way[1] * STEP * k * sign;
    }
  };
  if (!closed && start) pin(start, 0, 1);
  if (!closed && end) pin(end, count - 1, -1);
  if (!start && !closed) pushOut(xz, 0, levels[0]!);
  if (!end && !closed) pushOut(xz, (count - 1) * 2, levels[count - 1]!);
  smooth(xz, levels, fixed, closed);
  [xz, levels] = even(xz, levels, closed) as [typeof xz, typeof levels];

  const n = levels.length;
  const step = Math.hypot(xz[2]! - xz[0]!, xz[3]! - xz[1]!);
  const floor = new Float64Array(n);
  for (let i = 0; i < n; i++) floor[i] = groundAt(xz[i * 2]!, xz[i * 2 + 1]!, levels[i]!);
  const [a, b] = [start?.at[1] ?? null, end?.at[1] ?? null];
  let y = climb(floor, step, closed ? null : a, closed ? null : b, closed);
  const near = 0.95;
  const apart = Math.ceil(3 / step);
  // Where it leaves other track, or meets it, the two lie side by side for as long as the finger followed.
  const beside = (i: number): boolean => {
    for (const { points } of lying)
      for (let k = 0; k < points.length; k += 3)
        if ((points[k]! - xz[i * 2]!) ** 2 + (points[k + 2]! - xz[i * 2 + 1]!) ** 2 < near * near)
          return true;
    return false;
  };
  const shared = Math.ceil(2.4 / step);
  let left = 0;
  let met = n - 1;
  if (start) {
    while (left < n && beside(left)) left++;
    if (left >= n) return null;
    left = Math.max(left, shared);
  }
  if (end) {
    while (met >= 0 && beside(met)) met--;
    met = Math.min(met, n - 1 - shared);
  }
  let last = n;
  for (let round = 0; round < 4; round++) {
    let raised = false;
    const over = (i: number, other: number): void => {
      if (y[i]! >= other + CLEAR - 0.05 || y[i]! <= other - CLEAR + 0.05) return;
      const wanted = other + CLEAR;
      // Under the bed there is no room for a bridge, and towers end somewhere: the track stops short.
      if (
        wanted > floor[i]! + TALL ||
        wanted + CLEAR > ceilingAt(xz[i * 2]!, xz[i * 2 + 1]!, levels[i]!)
      ) {
        last = Math.min(last, Math.max(0, i - 3));
        return;
      }
      if (floor[i]! < wanted) {
        floor[i] = wanted;
        raised = true;
      }
    };
    for (let i = 0; i < n; i++) {
      const [x, z] = [xz[i * 2]!, xz[i * 2 + 1]!];
      if (!(start && i < left) && !(end && i > met))
        for (const { points } of lying)
          for (let k = 0; k < points.length; k += 3) {
            const [dx, dz] = [points[k]! - x, points[k + 2]! - z];
            if (dx * dx + dz * dz < near * near) over(i, points[k + 1]!);
          }
      for (let j = 0; j < i - apart; j++) {
        if (closed && n - 1 - i + j < apart) continue;
        const [dx, dz] = [xz[j * 2]! - x, xz[j * 2 + 1]! - z];
        if (dx * dx + dz * dz < near * near) over(i, y[j]!);
      }
    }
    if (!raised) break;
    y = climb(floor, step, closed ? null : a, closed ? null : b, closed);
  }
  const whole = last >= n;
  const m = whole ? n : last;
  if (m * step < 1.2) return null;
  const points = new Float32Array(m * 3);
  for (let i = 0; i < m; i++) {
    points[i * 3] = xz[i * 2]!;
    points[i * 3 + 1] = y[i]!;
    points[i * 3 + 2] = xz[i * 2 + 1]!;
  }
  return { points, closed: closed && whole };
}
