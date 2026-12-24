/**
 * Roofs over outlines. Points are x, z in turn in 1/UNIT metres; outlines run clockwise seen from above
 * with north up. Heights within a roof are 0 at its foot and 31 at the building's top.
 */
import earcut from "earcut";
import { UNIT } from "./tile";

/** Roof shapes of the map. */
export const Shape = {
  flat: 0,
  gabled: 1,
  hipped: 2,
  pyramidal: 3,
  round: 4,
  dome: 5,
  skillion: 6,
  /** Steep up to a kink, then nearly flat. */
  mansard: 7,
} as const;

export interface Roof {
  /** Triangles of x, z, height; three corners each, facing up. */
  top: number[];
  /** Upright triangles where the walls end below the roof, facing out. */
  gaps: number[];
  /** The way down its slope, x and z. */
  down: Way;
}
export type Way = readonly [number, number];

/** Twice the signed area: positive for an outline, negative for a courtyard. */
export function areaOf(ring: readonly number[]): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
    sum += ring[j]! * ring[i + 1]! - ring[i]! * ring[j + 1]!;
  return sum;
}

/** A way as the engine has it: 1 + degrees from north * 254 / 360. */
export function bearing(x: number, z: number): number {
  const degrees = ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360;
  return 1 + (Math.round((degrees * 254) / 360) % 254);
}
export function down(turn: number): Way {
  const a = ((turn - 1) / 254) * 2 * Math.PI;
  return [Math.sin(a), -Math.cos(a)];
}

/** The way the longest side faces. */
export function longestSide(ring: readonly number[]): Way {
  let most = 0;
  let way: Way = [0, -1];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const dx = ring[i]! - ring[j]!;
    const dz = ring[i + 1]! - ring[j + 1]!;
    const length = Math.hypot(dx, dz);
    if (length > most) [most, way] = [length, [dz / length, -dx / length]];
  }
  return way;
}

export interface Rectangle {
  /** The way of its long side. */
  x: number;
  z: number;
  long: number;
  short: number;
}

function hullOf(ring: readonly number[]): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < ring.length; i += 2) points.push([ring[i]!, ring[i + 1]!]);
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const hull: [number, number][] = [];
  for (let half = 0; half < 2; half++) {
    const first = hull.length;
    for (const p of points) {
      while (hull.length > first + 1) {
        const a = hull[hull.length - 2]!;
        const b = hull[hull.length - 1]!;
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        hull.pop();
      }
      hull.push(p);
    }
    hull.pop(); // the next half starts there
    points.reverse();
  }
  return hull;
}

/** How far the points reach along a way. */
export function extent(ring: readonly number[], x: number, z: number): [number, number] {
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    const v = ring[i]! * x + ring[i + 1]! * z;
    if (v < low) low = v;
    if (v > high) high = v;
  }
  return [low, high];
}

/** The smallest rectangle around a ring. */
export function rectangle(ring: readonly number[]): Rectangle {
  const hull = hullOf(ring);
  let best: Rectangle = { x: 1, z: 0, long: 0, short: 0 };
  let least = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i]!;
    const b = hull[(i + 1) % hull.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!length) continue;
    const x = (b[0] - a[0]) / length;
    const z = (b[1] - a[1]) / length;
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of hull) {
      const u = p[0] * x + p[1] * z;
      const v = p[1] * x - p[0] * z;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
    const [w, d] = [u1 - u0, v1 - v0];
    if (w * d < least) {
      least = w * d;
      best = w >= d ? { x, z, long: w, short: d } : { x: -z, z: x, long: d, short: w };
    }
  }
  return best;
}

/** Four corners with right angles. */
export function isRectangle(ring: readonly number[]): boolean {
  if (ring.length !== 8) return false;
  for (let k = 0; k < 4; k++) {
    const [a, b, c] = [k * 2, ((k + 1) % 4) * 2, ((k + 2) % 4) * 2];
    const ux = ring[b]! - ring[a]!;
    const uz = ring[b + 1]! - ring[a + 1]!;
    const vx = ring[c]! - ring[b]!;
    const vz = ring[c + 1]! - ring[b + 1]!;
    if (Math.abs(ux * vx + uz * vz) > 0.1 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) return false;
  }
  return true;
}

/** 0..1 by seed, another one for every `salt`. */
export function chance(seed: number, salt: number): number {
  let h = Math.imul(seed ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * The shape and height in decimetres a building's roof gets. `walls` is its height, top less base,
 * in decimetres; a height of 0 is a flat roof.
 */
export function roofFor(b: {
  shape: number;
  roofHeight: number;
  kind: number;
  seed: number;
  rings: readonly (readonly number[])[];
  walls: number;
}): { shape: number; height: number } {
  const flat = { shape: Shape.flat as number, height: 0 };
  const outline = b.rings[0]!;
  if (b.shape === Shape.flat) {
    if (b.kind !== 0 || b.rings.length !== 1) return flat;
    const area = areaOf(outline) / 2;
    if (area >= 350 * UNIT * UNIT) return flat;
    const r = rectangle(outline);
    if (area < 0.75 * r.long * r.short) return flat;
    const roll = chance(b.seed, 1);
    if (roll >= 0.9) return flat;
    const height = Math.round(Math.max(15, Math.min(32, (0.35 * r.short * 10) / UNIT)));
    if (b.walls - height < 23) return flat;
    return { shape: roll < 0.7 ? Shape.gabled : Shape.hipped, height };
  }
  if (b.shape > Shape.mansard) return flat;
  let height = b.roofHeight;
  if (!height) {
    const width = (rectangle(outline).short * 10) / UNIT;
    const share = b.shape === Shape.dome ? 0.5 : b.shape === Shape.skillion ? 0.2 : 0.35;
    height = Math.round(Math.min(share * width, 0.45 * b.walls));
  }
  height = Math.max(0, Math.min(height, b.walls, 1023));
  return height ? { shape: b.shape, height } : flat;
}

/** Sutherland-Hodgman: what of a ring lies where `a x + b z + c >= 0`. */
function clip(ring: number[], [a, b, c]: Plane): number[] {
  const out: number[] = [];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const p = a * ring[j]! + b * ring[j + 1]! + c;
    const q = a * ring[i]! + b * ring[i + 1]! + c;
    if (p >= -0.5 !== q >= -0.5 && Math.abs(p) > 0.5 && Math.abs(q) > 0.5) {
      const t = p / (p - q);
      out.push(
        ring[j]! + (ring[i]! - ring[j]!) * t,
        ring[j + 1]! + (ring[i + 1]! - ring[j + 1]!) * t,
      );
    }
    if (q >= -0.5) out.push(ring[i]!, ring[i + 1]!);
  }
  return out;
}

/** a x + b z + c, with a way of length 1. */
type Plane = readonly [number, number, number];
interface Faces {
  /** Each a convex region, between its planes. */
  faces: Plane[][];
  /** 0..1 at a place. */
  height: (x: number, z: number) => number;
  down: Way;
}

/** Strips along the ridge, through the middle of the outline, with a profile from eave to eave. */
function strips(ring: readonly number[], way: Way, at: number[], high: number[]): Faces {
  const [x, z] = way;
  const [low, top] = extent(ring, x, z);
  const mid = (low + top) / 2;
  const half = (top - low) / 2 || 1;
  const faces = at.slice(1).map((b, i): Plane[] => [
    [x, z, -mid - at[i]! * half],
    [-x, -z, mid + b * half],
  ]);
  const height = (px: number, pz: number) => {
    const s = Math.max(-1, Math.min(1, (px * x + pz * z - mid) / half));
    let i = 0;
    while (i < at.length - 2 && s > at[i + 1]!) i++;
    return high[i]! + ((high[i + 1]! - high[i]!) * (s - at[i]!)) / (at[i + 1]! - at[i]!);
  };
  return { faces, height, down: way };
}

const ROUND_AT = [0, 1, 2, 3, 4, 5, 6].map((k) => (k === 3 ? 0 : -Math.cos((k * Math.PI) / 6)));
const ROUND_HIGH = [0, 1, 2, 3, 4, 5, 6].map((k) => (k % 6 ? Math.sin((k * Math.PI) / 6) : 0));

/** Four planes down to the sides of the smallest rectangle. */
function hip(ring: readonly number[]): Faces {
  const r = rectangle(ring);
  const [s0, s1] = extent(ring, -r.z, r.x);
  const [t0, t1] = extent(ring, r.x, r.z);
  const [sm, tm] = [(s0 + s1) / 2, (t0 + t1) / 2];
  const W = (s1 - s0) / 2 || 1;
  const L = (t1 - t0) / 2;
  const R = Math.SQRT1_2;
  /** a s + b t + c >= 0, in x and z. */
  const plane = (a: number, b: number, c: number, length = 1): Plane => [
    (-a * r.z + b * r.x) * length,
    (a * r.x + b * r.z) * length,
    (c - a * sm - b * tm) * length,
  ];
  const faces: Plane[][] = [];
  for (const side of [1, -1]) {
    faces.push([plane(side, 0, 0), plane(side, -1, L - W, R), plane(side, 1, L - W, R)]);
    faces.push([plane(0, side, 0), plane(-1, side, W - L, R), plane(1, side, W - L, R)]);
  }
  const height = (x: number, z: number) => {
    const s = x * -r.z + z * r.x - sm;
    const t = x * r.x + z * r.z - tm;
    return Math.min(W - Math.abs(s), L - Math.abs(t)) / W;
  };
  return { faces, height, down: [-r.z, r.x] };
}

const level = (h: number) => Math.max(0, Math.min(31, Math.round(31 * h + 1e-6)));

/** Adds the triangles of one face of the roof, turned to face up. */
function lay(top: number[], points: number[], q: (i: number) => number, holes?: number[]): void {
  const made = earcut(points, holes);
  for (let t = 0; t < made.length; t += 3) {
    const i = made[t]!;
    let j = made[t + 1]!;
    let k = made[t + 2]!;
    const turn =
      (points[j * 2]! - points[i * 2]!) * (points[k * 2 + 1]! - points[i * 2 + 1]!) -
      (points[j * 2 + 1]! - points[i * 2 + 1]!) * (points[k * 2]! - points[i * 2]!);
    if (turn === 0) continue;
    if (turn > 0) [j, k] = [k, j]; // up is where x and z turn left
    for (const n of [i, j, k]) top.push(points[n * 2]!, points[n * 2 + 1]!, q(n));
  }
}

/** The upright triangles between the walls' end and the roof along every edge. `under`: they stay a little below it. */
function close(ring: readonly number[], { faces, height }: Faces, under: boolean): number[] {
  const end = under ? (h: number) => Math.max(0, Math.min(31, Math.floor(31 * h - 0.6))) : level;
  const gaps: number[] = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
    const cuts = [0, 1];
    for (const face of faces)
      for (const [a, b, c] of face) {
        const p = a * ax + b * az + c;
        const q = a * bx + b * bz + c;
        if (p > 0.5 !== q > 0.5 && Math.abs(p) > 0.5 && Math.abs(q) > 0.5) cuts.push(p / (p - q));
      }
    cuts.sort((a, b) => a - b);
    const line = cuts.map((t) => {
      const x = Math.round(ax + (bx - ax) * t);
      const z = Math.round(az + (bz - az) * t);
      return { t, x, z, q: end(height(ax + (bx - ax) * t, az + (bz - az) * t)) };
    });
    // Cuts where the line does not bend are not needed.
    for (let k = line.length - 2; k > 0; k--) {
      const [p, m, n] = [line[k - 1]!, line[k]!, line[k + 1]!];
      const straight = p.q + ((n.q - p.q) * (m.t - p.t)) / (n.t - p.t || 1);
      if (Math.abs(straight - m.q) < 0.75) line.splice(k, 1);
    }
    for (let k = 1; k < line.length; k++) {
      const p = line[k - 1]!;
      const q = line[k]!;
      if (p.x === q.x && p.z === q.z) continue;
      if (q.q) gaps.push(p.x, p.z, 0, q.x, q.z, q.q, q.x, q.z, 0);
      if (p.q) gaps.push(p.x, p.z, 0, p.x, p.z, p.q, q.x, q.z, q.q);
    }
  }
  return gaps;
}

/** Fans and rings around the middle, for outlines seen whole from there. */
function cone(
  ring: readonly number[],
  rings: readonly (readonly [number, number])[],
): number[] | null {
  let [cx, cz, sum] = [0, 0, 0];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const c = ring[j]! * ring[i + 1]! - ring[i]! * ring[j + 1]!;
    sum += c;
    cx += (ring[j]! + ring[i]!) * c;
    cz += (ring[j + 1]! + ring[i + 1]!) * c;
  }
  cx /= 3 * sum;
  cz /= 3 * sum;
  const top: number[] = [];
  const add = (points: number[], q: number[]) => lay(top, points, (n) => q[n]!);
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
    if ((ax - cx) * (bz - cz) - (az - cz) * (bx - cx) < 0) return null;
    const at = (x: number, z: number, scale: number): [number, number] => [
      Math.round(cx + (x - cx) * scale),
      Math.round(cz + (z - cz) * scale),
    ];
    for (let k = 0; k < rings.length; k++) {
      const [s, h] = rings[k]!;
      const [t, g] = rings[k + 1] ?? [0, 1];
      const a = at(ax, az, s);
      const b = at(bx, bz, s);
      if (!t) add([...a, ...b, ...at(ax, az, 0)], [level(h), level(h), 31]);
      else
        add(
          [...a, ...b, ...at(bx, bz, t), ...at(ax, az, t)],
          [level(h), level(h), level(g), level(g)],
        );
    }
  }
  return top;
}

const POINT = [[1, 0]] as const;
const DOME = [0, 1, 2].map(
  (k) => [Math.cos((k * Math.PI) / 6), Math.sin((k * Math.PI) / 6)] as const,
);

/**
 * The roof of an outline and its courtyards, or null when the shape does not fit them. `way` is the way down,
 * null when unknown. `eaves`: where the roof ends when it reaches out over the outline.
 */
export function makeRoof(
  rings: readonly (readonly number[])[],
  shape: number,
  way: Way | null,
  eaves: readonly number[] = rings[0]!,
): Roof | null {
  const outline = rings[0]!;
  const top: number[] = [];
  let gaps: number[] = [];
  let slope: Way;
  if (shape === Shape.flat) {
    const points = rings.flat();
    const holes: number[] = [];
    for (let r = 1, at = rings[0]!.length; r < rings.length; at += rings[r]!.length, r++)
      holes.push(at / 2);
    lay(top, points, () => 0, holes);
    return { top, gaps, down: longestSide(outline) };
  }
  if (rings.length !== 1) return null;
  if (shape === Shape.pyramidal || shape === Shape.dome) {
    const made = cone(outline, shape === Shape.dome ? DOME : POINT);
    if (!made) return null;
    for (const v of made) top.push(v);
    slope = way ?? longestSide(outline);
  } else {
    let across = way;
    if (!across) {
      const r = rectangle(outline);
      across = [-r.z, r.x];
    }
    let faces: Faces;
    if (shape === Shape.hipped) faces = hip(eaves);
    else if (shape === Shape.round) faces = strips(eaves, across, ROUND_AT, ROUND_HIGH);
    else if (shape === Shape.mansard)
      faces = strips(eaves, across, [-1, -0.74, 0, 0.74, 1], [0, 0.8, 1, 0.8, 0]);
    else if (shape === Shape.skillion) {
      const [low, high] = extent(eaves, across[0], across[1]);
      const [x, z] = across;
      faces = {
        faces: [[]],
        height: (px, pz) => (high - px * x - pz * z) / (high - low || 1),
        down: across,
      };
    } else faces = strips(eaves, across, [-1, 0, 1], [0, 1, 0]);
    for (const planes of faces.faces) {
      let part = eaves as number[];
      for (const plane of planes) part = clip(part, plane);
      if (part.length < 6) continue;
      const points = part.map(Math.round);
      lay(top, points, (n) => level(faces.height(part[n * 2]!, part[n * 2 + 1]!)));
    }
    // Rounding must not let a wall come through a roof that reaches out over it.
    gaps = close(outline, faces, eaves !== outline);
    slope = faces.down;
  }
  let covered = 0;
  for (let i = 0; i < top.length; i += 9)
    covered +=
      (top[i + 4]! - top[i + 1]!) * (top[i + 6]! - top[i]!) -
      (top[i + 3]! - top[i]!) * (top[i + 7]! - top[i + 1]!);
  const own = areaOf(shape === Shape.pyramidal || shape === Shape.dome ? outline : eaves);
  // Rounding the ridge's ends alone is more than 1 % of a very small roof.
  return own > 0 && Math.abs(covered - own) <= Math.max(0.01 * own, 32)
    ? { top, gaps, down: slope }
    : null;
}
