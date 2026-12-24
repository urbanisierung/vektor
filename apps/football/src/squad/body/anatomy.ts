/** The bodies that `bake/anatomy.mjs` has fitted to our bones, and how one person's are mixed from them. */
import { BONES, type Skinned } from "@vektor/people";
import type { Shape } from "./person";

export type PieceName = "head" | "armL" | "armR" | "legL" | "legR" | "lash";
interface Header {
  count: number;
  /** Metres of one step of a position. */
  unit: number;
  /** Indices of levels 0, 1, 2. */
  pieces: Record<PieceName, [number, number, number]>;
  morphs: Record<string, number>;
}
export interface Anatomy {
  count: number;
  /** Metres at 1.80 m, three per point; the last two points are the middles of the eyes, left and right. */
  at: Float32Array;
  joints: Uint8Array;
  weights: Uint8Array;
  pieces: Record<PieceName, readonly Uint16Array[]>;
  /** Which points move, and how far. */
  morphs: ReadonlyMap<string, { of: Uint16Array; by: Float32Array }>;
}

export function parseAnatomy(buffer: ArrayBuffer): Anatomy {
  const [length] = new Uint32Array(buffer, 0, 1);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as Header;
  let o = 4 + length!;
  const after = (bytes: number): number => {
    const from = o;
    o += Math.ceil(bytes / 4) * 4;
    return from;
  };
  const { count, unit } = head;
  const metres = (n: number): Float32Array =>
    Float32Array.from(new Int16Array(buffer, after(n * 2), n), (x) => x * unit);
  const words = (n: number): Uint16Array => new Uint16Array(buffer, after(n * 2), n);
  const at = metres((count + 2) * 3);
  const joints = new Uint8Array(buffer, after(count * 4), count * 4);
  const weights = new Uint8Array(buffer, after(count * 4), count * 4);
  const pieces = Object.fromEntries(
    Object.entries(head.pieces).map(([name, levels]) => [name, levels.map(words)]),
  ) as unknown as Anatomy["pieces"];
  const morphs = new Map(
    Object.entries(head.morphs).map(([name, n]) => [name, { of: words(n), by: metres(n * 3) }]),
  );
  return { count, at, joints, weights, pieces, morphs };
}

let anatomy: Anatomy | undefined;
export const setAnatomy = (made: Anatomy): void => {
  anatomy = made;
};
export function getAnatomy(): Anatomy {
  if (!anatomy) throw new Error("no anatomy yet: setAnatomy comes first");
  return anatomy;
}

/** All points of somebody. A signed trait takes `name-` or `name+`. */
export function shaped({ at, morphs }: Anatomy, shape: Shape): Float32Array {
  const out = at.slice();
  for (const [name, x] of Object.entries(shape)) {
    const morph = morphs.get(name) ?? morphs.get(name + (x < 0 ? "-" : "+"));
    if (!morph) throw new RangeError(`no trait ${name}`);
    const k = morphs.has(name) ? x : Math.abs(x);
    const { of, by } = morph;
    for (let i = 0; i < of.length; i++)
      for (let c = 0; c < 3; c++) out[of[i]! * 3 + c]! += by[i * 3 + c]! * k;
  }
  return out;
}

export interface Taken {
  points: Float32Array;
  indices: ArrayLike<number>;
  /** The finest triangles of the same points: a coarse piece keeps their normals, and so its features. */
  finest: ArrayLike<number>;
  joints: Uint8Array;
  weights: Uint8Array;
  /** Where point `i` is painted: u without its region, v. */
  uv(i: number): readonly [number, number];
  /** Metres after which u begins again: triangles across the seam get points of their own. */
  around: number;
  /** Added to u. */
  shift: number;
  /** Moves a point along its normal. */
  grow?(i: number): number;
  /** Leaves a triangle out. */
  hides?(a: number, b: number, c: number): boolean;
  /** Bones of a point instead of the baked ones: four, then their weights. */
  pull?(i: number): ArrayLike<number>;
}

/** A mesh of its own from some of the triangles, with smooth normals. */
export function take(t: Taken): Skinned {
  const { points, indices, finest } = t;
  const normals = new Float32Array(points.length);
  const kept: number[] = [];
  for (let k = 0; k < finest.length; k += 3) {
    const [a, b, c] = [finest[k]!, finest[k + 1]!, finest[k + 2]!];
    const e = (i: number, o: number): number => points[i * 3 + o]! - points[a * 3 + o]!;
    const nx = e(b, 1) * e(c, 2) - e(b, 2) * e(c, 1);
    const ny = e(b, 2) * e(c, 0) - e(b, 0) * e(c, 2);
    const nz = e(b, 0) * e(c, 1) - e(b, 1) * e(c, 0);
    for (const i of [a, b, c]) {
      normals[i * 3]! += nx;
      normals[i * 3 + 1]! += ny;
      normals[i * 3 + 2]! += nz;
    }
  }
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, c] = [indices[k]!, indices[k + 1]!, indices[k + 2]!];
    if (!t.hides?.(a, b, c)) kept.push(a, b, c);
  }
  const number = new Map<number, number>();
  const [vertices, joints, weights, out]: number[][] = [[], [], [], []];
  /** Point i, painted a turn further if `turn`. */
  const vertex = (i: number, u: number, turn: number): number => {
    const key = i * 3 + turn + 1;
    let n = number.get(key);
    if (n !== undefined) return n;
    n = vertices!.length / 8;
    number.set(key, n);
    const o = i * 3;
    const l = Math.hypot(normals[o]!, normals[o + 1]!, normals[o + 2]!) || 1;
    const d = t.grow?.(i) ?? 0;
    for (let c = 0; c < 3; c++) vertices!.push(points[o + c]! + (normals[o + c]! / l) * d);
    for (let c = 0; c < 3; c++) vertices!.push(normals[o + c]! / l);
    vertices!.push(u + turn * t.around + t.shift, t.uv(i)[1]);
    const pull = t.pull?.(i);
    for (let k = 0; k < 4; k++) {
      joints!.push(pull ? pull[k]! : t.joints[i * 4 + k]!);
      weights!.push(pull ? pull[k + 4]! : t.weights[i * 4 + k]!);
    }
    return n;
  };
  for (let k = 0; k < kept.length; k += 3) {
    const us = [0, 1, 2].map((j) => t.uv(kept[k + j]!)[0]);
    const most = Math.max(...us);
    for (let j = 0; j < 3; j++) {
      const behind = most - us[j]! > t.around / 2 ? 1 : 0;
      out!.push(vertex(kept[k + j]!, us[j]!, behind));
    }
  }
  return {
    mesh: { vertices: new Float32Array(vertices!), indices: new Uint32Array(out!) },
    joints: new Uint8Array(joints!),
    weights: new Uint8Array(weights!),
  };
}

/** Several pieces as one mesh. */
export function together(parts: readonly Skinned[]): Skinned {
  const sum = (of: (p: Skinned) => number): number => parts.reduce((s, p) => s + of(p), 0);
  const vertices = new Float32Array(sum((p) => p.mesh.vertices.length));
  const indices = new Uint32Array(sum((p) => p.mesh.indices.length));
  const joints = new Uint8Array(vertices.length / 2);
  const weights = new Uint8Array(vertices.length / 2);
  let [v, i] = [0, 0];
  for (const p of parts) {
    vertices.set(p.mesh.vertices, v);
    joints.set(p.joints, v / 2);
    weights.set(p.weights, v / 2);
    for (const x of p.mesh.indices) indices[i++] = x + v / 8;
    v += p.mesh.vertices.length;
  }
  if (joints.some((b) => b >= BONES)) throw new RangeError("a bone that nobody has");
  return { mesh: { vertices, indices }, joints, weights };
}

/** How far a head reaches from its middle in every direction, for hair to grow on. */
export type Reach = (x: number, y: number, z: number) => number;
const [WIDE, HIGH] = [128, 64];
export function reachOf(
  points: Float32Array,
  indices: ArrayLike<number>,
  at: readonly number[],
  size: number,
): Reach {
  const grid = new Float32Array(WIDE * (HIGH + 1)).fill(9);
  const p = [0, 1, 2].map(() => [0, 0, 0]);
  for (let k = 0; k < indices.length; k += 3) {
    let [low, high, left, right] = [9, -9, 9, -9];
    for (let j = 0; j < 3; j++) {
      const q = p[j]!;
      for (let c = 0; c < 3; c++) q[c] = (points[indices[k + j]! * 3 + c]! - at[c]!) / size;
      const el = Math.asin(q[1]! / (Math.hypot(q[0]!, q[1]!, q[2]!) || 1));
      const az = Math.atan2(q[0]!, -q[2]!);
      low = Math.min(low, el);
      high = Math.max(high, el);
      left = Math.min(left, az);
      right = Math.max(right, az);
    }
    // Around the poles and across the back a triangle may lie anywhere.
    const all = right - left > 2.5;
    const [a, b, c] = p as [number[], number[], number[]];
    const [ex, ey, ez] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const [fx, fy, fz] = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const j0 = Math.max(0, Math.floor((low / Math.PI + 0.5) * HIGH) - 1);
    const j1 = high > 1.35 ? HIGH : Math.min(HIGH, Math.ceil((high / Math.PI + 0.5) * HIGH) + 1);
    const i0 = all ? 0 : Math.floor((left / Math.PI / 2 + 0.5) * WIDE);
    const i1 = all ? WIDE - 1 : Math.ceil((right / Math.PI / 2 + 0.5) * WIDE);
    for (let j = j0; j <= j1; j++) {
      const el = (j / HIGH - 0.5) * Math.PI;
      const [y, w] = [Math.sin(el), Math.cos(el)];
      for (let i = i0; i <= i1; i++) {
        const az = (i / WIDE - 0.5) * Math.PI * 2;
        const [x, z] = [Math.sin(az) * w, -Math.cos(az) * w];
        // Where the ray from the middle meets the triangle.
        const [px, py, pz] = [y * fz - z * fy, z * fx - x * fz, x * fy - y * fx];
        const det = ex * px + ey * py + ez * pz;
        if (Math.abs(det) < 1e-12) continue;
        const [tx, ty, tz] = [-a[0]!, -a[1]!, -a[2]!];
        const u = (tx * px + ty * py + tz * pz) / det;
        if (u < -1e-4 || u > 1.0001) continue;
        const [qx, qy, qz] = [ty * ez - tz * ey, tz * ex - tx * ez, tx * ey - ty * ex];
        const v = (x * qx + y * qy + z * qz) / det;
        if (v < -1e-4 || u + v > 1.0001) continue;
        const r = (fx * qx + fy * qy + fz * qz) / det;
        const cell = j * WIDE + (i % WIDE);
        // The outermost of lips and chin, where a beard grows; elsewhere the skull, not the ear that lies over it.
        const beard = Math.abs(az) < 1.25 && el < -0.35;
        if (r < 0.055 || (beard && r > 0.155)) continue;
        if (grid[cell]! > 1 || (beard ? r > grid[cell]! : r < grid[cell]!)) grid[cell] = r;
      }
    }
  }
  for (let i = 0; i < grid.length; i++) if (grid[i]! > 1) grid[i] = 0.1;
  return (x, y, z) => {
    const i = ((Math.atan2(x, -z) / Math.PI / 2 + 0.5) * WIDE + WIDE) % WIDE;
    const j = Math.min(
      HIGH - 1e-4,
      (Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + 0.5) * HIGH,
    );
    const [a, b] = [Math.floor(i), Math.floor(j)];
    const g = (m: number, n: number): number => grid[n * WIDE + (m % WIDE)]!;
    const [u, v] = [i - a, j - b];
    return (
      (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - v) +
      (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * v
    );
  };
}
