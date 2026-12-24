/** Surfaces that bend: grids over functions, with smooth normals, and the bones that move them. */
import type { MeshData } from "@vektor/engine";

export type P3 = [number, number, number];
/** Bones and how strongly they pull; need not add up to 1. */
export type Pull = [bone: number, weight: number][];

export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 below `a`, 1 above `b`; `a` may be the larger. */
export function ramp(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const bump = (x: number, width: number): number => Math.exp(-(x * x) / (width * width));

/** Smooth curve through equally many values per station. `at` grows from station to station. */
export function curve(stations: readonly (readonly number[])[]): (at: number, i: number) => number {
  return (at, i) => {
    let k = 0;
    while (k < stations.length - 2 && at > stations[k + 1]![0]!) k++;
    const p1 = stations[k]!;
    const p2 = stations[k + 1]!;
    const p0 = stations[k - 1];
    const p3 = stations[k + 2];
    const span = p2[0]! - p1[0]!;
    const t = clamp((at - p1[0]!) / span);
    const slope = (p2[i]! - p1[i]!) / span;
    // Tangents that never overshoot by much: the mean of the slopes on both sides.
    const m1 = p0 ? (slope + (p1[i]! - p0[i]!) / (p1[0]! - p0[0]!)) / 2 : slope;
    const m2 = p3 ? (slope + (p3[i]! - p2[i]!) / (p3[0]! - p2[0]!)) / 2 : slope;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * p1[i]! +
      (t3 - 2 * t2 + t) * span * m1 +
      (3 * t2 - 2 * t3) * p2[i]! +
      (t3 - t2) * span * m2
    );
  };
}

const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(seed, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
/** Value noise, -1..1. With `period`, x repeats after that many units. */
export function noise(x: number, y: number, seed: number, period = 0): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const w = (n: number): number => (period ? ((n % period) + period) % period : n);
  return (
    2 *
      mix(
        mix(hash(w(i), j, seed), hash(w(i + 1), j, seed), a),
        mix(hash(w(i), j + 1, seed), hash(w(i + 1), j + 1, seed), a),
        b,
      ) -
    1
  );
}
/** Folds: round hills with sharp valleys between them, 0..1. */
export const folds = (n: number): number => 1 - Math.sqrt(Math.abs(clamp(n, -1, 1)));

export interface Sheet {
  /** Cells along u and v. */
  nu: number;
  nv: number;
  /** u = 1 is u = 0 again. */
  closed?: boolean;
  /** Faces look along cross(d/du, d/dv); this turns them round. */
  flip?: boolean;
  /** 0 <= u, v <= 1. */
  at(u: number, v: number, out: P3): void;
  /** Metres on the cloth. Default: measured along the grid. */
  uv?(u: number, v: number): readonly [number, number];
  pull(u: number, v: number, p: P3): Pull;
  /** A second skin this far inside, and a rim along the edges `rim` names. */
  thick?: number;
  rim?: readonly ("u0" | "u1" | "v0" | "v1")[];
  /** Leaves out cells, given by their middle. */
  hole?(u: number, v: number): boolean;
}

export interface Skinned {
  mesh: MeshData;
  joints: Uint8Array<ArrayBuffer>;
  weights: Uint8Array<ArrayBuffer>;
}

/** Collects sheets of one material into one mesh. `metres`: what one repeat of the texture covers. */
export class Mould {
  private readonly vertices: number[] = [];
  private readonly joints: number[] = [];
  private readonly weights: number[] = [];
  private readonly indices: number[] = [];

  /** Added to u of all that follows: tells a shader which part of a body it paints. */
  shift = 0;

  constructor(private readonly metres = 1) {}

  get empty(): boolean {
    return this.indices.length === 0;
  }
  get triangles(): number {
    return this.indices.length / 3;
  }

  private vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    s: number,
    t: number,
    pull: readonly number[],
  ): number {
    this.vertices.push(x, y, z, nx, ny, nz, s / this.metres + this.shift, t / this.metres);
    for (let k = 0; k < 4; k++) {
      this.joints.push(pull[k]!);
      this.weights.push(pull[k + 4]!);
    }
    return this.vertices.length / 8 - 1;
  }

  sheet(s: Sheet): void {
    const { nu, nv, closed = false } = s;
    const rows = nv + 1;
    const cols = nu + 1;
    const at = new Float64Array(rows * cols * 3);
    const p: P3 = [0, 0, 0];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        s.at(closed && i === nu ? 0 : i / nu, j / nv, p);
        at.set(p, (j * cols + i) * 3);
      }
    // Normals from the faces around each point, seams and poles joined.
    const normals = new Float64Array(at.length);
    const sign = s.flip ? -1 : 1;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = (j * cols + i) * 3;
        const b = a + 3;
        const d = a + cols * 3;
        const c = d + 3;
        // Of the diagonals: exact for a plane, fair for a bent cell.
        const [ux, uy, uz] = [at[c]! - at[a]!, at[c + 1]! - at[a + 1]!, at[c + 2]! - at[a + 2]!];
        const [vx, vy, vz] = [at[d]! - at[b]!, at[d + 1]! - at[b + 1]!, at[d + 2]! - at[b + 2]!];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        for (const k of [a, b, c, d]) for (let o = 0; o < 3; o++) normals[k + o]! += n[o]! * sign;
      }
    if (closed)
      for (let j = 0; j < rows; j++) {
        const a = j * cols * 3;
        const b = a + nu * 3;
        for (let o = 0; o < 3; o++)
          normals[a + o] = normals[b + o] = normals[a + o]! + normals[b + o]!;
      }
    for (const j of [0, nv]) {
      const a = j * cols * 3;
      const q = a + Math.floor(nu / 2) * 3;
      if (Math.hypot(at[a]! - at[q]!, at[a + 1]! - at[q + 1]!, at[a + 2]! - at[q + 2]!) > 1e-6)
        continue;
      const sum = [0, 0, 0];
      for (let i = 0; i < cols; i++) for (let o = 0; o < 3; o++) sum[o]! += normals[a + i * 3 + o]!;
      for (let i = 0; i < cols; i++) normals.set(sum, a + i * 3);
    }
    for (let k = 0; k < normals.length; k += 3) {
      const l = Math.hypot(normals[k]!, normals[k + 1]!, normals[k + 2]!) || 1;
      for (let o = 0; o < 3; o++) normals[k + o]! /= l;
    }

    const pulls: number[][] = [];
    const uvs: (readonly [number, number])[] = [];
    // Measured: v along each column's mean length, u along the middle row.
    const across = new Float64Array(cols);
    const down = new Float64Array(rows);
    if (!s.uv) {
      const mid = nv >> 1;
      const d = (a: number, b: number): number =>
        Math.hypot(
          at[a * 3]! - at[b * 3]!,
          at[a * 3 + 1]! - at[b * 3 + 1]!,
          at[a * 3 + 2]! - at[b * 3 + 2]!,
        );
      for (let i = 1; i < cols; i++)
        across[i] = across[i - 1]! + d(mid * cols + i, mid * cols + i - 1);
      // A closed cloth ends on a whole repeat, so that no seam shows.
      if (closed) {
        const whole = Math.max(1, Math.round(across[nu]! / this.metres)) * this.metres;
        const f = whole / across[nu]!;
        for (let i = 1; i < cols; i++) across[i]! *= f;
      }
      for (let j = 1; j < rows; j++) {
        let sum = 0;
        for (let i = 0; i < 4; i++) {
          const c = Math.floor(((i + 0.5) / 4) * nu);
          sum += d(j * cols + c, (j - 1) * cols + c);
        }
        down[j] = down[j - 1]! + sum / 4;
      }
    }
    const inner = s.thick ?? 0;
    const front: number[] = [];
    const back: number[] = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        const o = k * 3;
        p[0] = at[o]!;
        p[1] = at[o + 1]!;
        p[2] = at[o + 2]!;
        const pull = strongest(s.pull(i / nu, j / nv, p));
        const uv = s.uv ? s.uv(i / nu, j / nv) : ([across[i]!, down[j]!] as const);
        pulls.push(pull);
        uvs.push(uv);
        const [nx, ny, nz] = [normals[o]!, normals[o + 1]!, normals[o + 2]!];
        front.push(this.vertex(p[0], p[1], p[2], nx, ny, nz, uv[0], uv[1], pull));
        if (inner > 0)
          back.push(
            this.vertex(
              p[0] - nx * inner,
              p[1] - ny * inner,
              p[2] - nz * inner,
              -nx,
              -ny,
              -nz,
              uv[0],
              uv[1],
              pull,
            ),
          );
      }
    const cell = (of: number[], a: number, b: number, c: number, d: number, turned: boolean) => {
      const [i, j, k, l] = [of[a]!, of[b]!, of[c]!, of[d]!];
      this.tri(i, turned ? k : j, turned ? j : k);
      this.tri(i, turned ? l : k, turned ? k : l);
    };
    const flip = s.flip ?? false;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        if (s.hole?.((i + 0.5) / nu, (j + 0.5) / nv)) continue;
        const a = j * cols + i;
        cell(front, a, a + 1, a + cols + 1, a + cols, flip);
        if (inner > 0) cell(back, a, a + 1, a + cols + 1, a + cols, !flip);
      }
    if (inner <= 0) return;
    for (const edge of s.rim ?? []) {
      const line: number[] = [];
      if (edge === "u0" || edge === "u1")
        for (let j = 0; j < rows; j++) line.push(j * cols + (edge === "u0" ? 0 : nu));
      else for (let i = 0; i < cols; i++) line.push((edge === "v0" ? 0 : nv) * cols + i);
      const turned = (edge === "u1" || edge === "v0") !== flip;
      this.rim(line, front, back, turned, (k) => ({ pull: pulls[k]!, uv: uvs[k]! }));
    }
  }

  /** The narrow strip between a sheet and its lining, with normals of its own. */
  private rim(
    line: number[],
    front: number[],
    back: number[],
    turned: boolean,
    of: (k: number) => { pull: number[]; uv: readonly [number, number] },
  ): void {
    const v = this.vertices;
    const read = (i: number): P3 => [v[i * 8]!, v[i * 8 + 1]!, v[i * 8 + 2]!];
    let last: [number, number] | undefined;
    for (let n = 0; n < line.length; n++) {
      const k = line[n]!;
      const a = read(front[line[Math.max(0, n - 1)]!]!);
      const b = read(front[line[Math.min(line.length - 1, n + 1)]!]!);
      const p = read(front[k]!);
      const q = read(back[k]!);
      const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const [wx, wy, wz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const g = turned ? -1 : 1;
      let [nx, ny, nz] = [
        g * (wy * uz - wz * uy),
        g * (wz * ux - wx * uz),
        g * (wx * uy - wy * ux),
      ];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      const { pull, uv } = of(k);
      const one = this.vertex(p[0], p[1], p[2], nx, ny, nz, uv[0], uv[1], pull);
      const two = this.vertex(q[0], q[1], q[2], nx, ny, nz, uv[0] + 0.01, uv[1] + 0.01, pull);
      if (last) {
        const [c, d] = last;
        if (turned) {
          this.tri(c, one, two);
          this.tri(c, two, d);
        } else {
          this.tri(c, two, one);
          this.tri(c, d, two);
        }
      }
      last = [one, two];
    }
  }

  /** Skips triangles without area, as at a pole. */
  private tri(a: number, b: number, c: number): void {
    const v = this.vertices;
    const e = (i: number, j: number, o: number): number => v[i * 8 + o]! - v[j * 8 + o]!;
    const x = e(b, a, 1) * e(c, a, 2) - e(b, a, 2) * e(c, a, 1);
    const y = e(b, a, 2) * e(c, a, 0) - e(b, a, 0) * e(c, a, 2);
    const z = e(b, a, 0) * e(c, a, 1) - e(b, a, 1) * e(c, a, 0);
    if (x * x + y * y + z * z > 1e-18) this.indices.push(a, b, c);
  }

  /** A solid made elsewhere, stuck to one bone. */
  add(mesh: MeshData, bone: number): void {
    const from = this.vertices.length / 8;
    mesh.vertices.forEach((x, i) => this.vertices.push(i % 8 === 6 ? x + this.shift : x));
    for (let i = 0; i < mesh.vertices.length / 8; i++) {
      this.joints.push(bone, 0, 0, 0);
      this.weights.push(255, 0, 0, 0);
    }
    for (const i of mesh.indices) this.indices.push(from + i);
  }

  build(): Skinned {
    return {
      mesh: { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) },
      joints: new Uint8Array(this.joints),
      weights: new Uint8Array(this.weights),
    };
  }
}

/** The four strongest: joints, then weights that add up to 255. */
export function strongest(pull: Pull): number[] {
  const all = new Map<number, number>();
  for (const [b, w] of pull) if (w > 0) all.set(b, (all.get(b) ?? 0) + w);
  const best = [...all].toSorted((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = best.reduce((s, [, w]) => s + w, 0);
  if (sum === 0) throw new RangeError("a point without bones");
  const out = [0, 0, 0, 0, 0, 0, 0, 0];
  let left = 255;
  best.forEach(([b, w], k) => {
    out[k] = b;
    out[k + 4] = Math.round((w / sum) * 255);
    left -= out[k + 4]!;
  });
  out[4]! += left;
  return out;
}

/** Along a chain of bones: `bones[k]` moves what lies between `joints[k]` and `joints[k + 1]`, soft over `soft`. */
export function chain(
  s: number,
  bones: readonly number[],
  joints: readonly number[],
  soft: readonly number[],
): Pull {
  const out: Pull = [];
  for (let k = 0; k < bones.length; k++) {
    const above = k === 0 ? 1 : ramp(joints[k]! - soft[k]!, joints[k]! + soft[k]!, s);
    const below =
      k === bones.length - 1
        ? 1
        : 1 - ramp(joints[k + 1]! - soft[k + 1]!, joints[k + 1]! + soft[k + 1]!, s);
    out.push([bones[k]!, above * below]);
  }
  return out;
}
