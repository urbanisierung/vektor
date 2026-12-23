/** Many triangles that never move, sorted so that rays and boxes find the few that matter. */
import { cross, dot, sub, unit, type V3 } from "@vektor/shell";
import type { Obb } from "./geometry";

export interface Hit {
  /** Metres along the ray. */
  far: number;
  /** The surface was hit from behind: the ray began inside of something. */
  back: boolean;
  /** Out of the surface, a unit vector. */
  normal: V3;
}

/** Triangles per leaf. */
const LEAF = 6;
const INSIDE: readonly V3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

export class Soup {
  readonly count: number;
  /** Six floats per node: from, to. A node's children are `left` and the one behind it. */
  private readonly box: Float32Array;
  /** Children of a branch, or first triangle of a leaf. */
  private readonly first: Int32Array;
  /** Triangles of a leaf, 0 for a branch. */
  private readonly size: Int32Array;
  private readonly order: Uint32Array;
  private readonly stack = new Int32Array(128);

  /** Nine floats per triangle; `clear` marks those that looks go through. */
  constructor(
    private readonly corners: Float32Array,
    private readonly clear: Uint8Array,
  ) {
    const n = corners.length / 9;
    this.count = n;
    this.order = Uint32Array.from({ length: n }, (_, i) => i);
    const nodes = Math.max(1, 2 * n);
    this.box = new Float32Array(nodes * 6);
    this.first = new Int32Array(nodes);
    this.size = new Int32Array(nodes);
    this.build();
  }

  private build(): void {
    const { corners, order, box, first, size } = this;
    const middle = (t: number, k: number): number =>
      corners[t * 9 + k]! + corners[t * 9 + 3 + k]! + corners[t * 9 + 6 + k]!;
    let used = 1;
    const todo: [node: number, from: number, to: number][] = [[0, 0, this.count]];
    for (let job = todo.pop(); job; job = todo.pop()) {
      const [node, from, to] = job;
      const low = [Infinity, Infinity, Infinity];
      const high = [-Infinity, -Infinity, -Infinity];
      for (let i = from; i < to; i++)
        for (let c = 0; c < 9; c++) {
          const v = corners[order[i]! * 9 + c]!;
          const k = c % 3;
          if (v < low[k]!) low[k] = v;
          if (v > high[k]!) high[k] = v;
        }
      box.set([...low, ...high], node * 6);
      if (to - from <= LEAF) {
        first[node] = from;
        size[node] = to - from;
        continue;
      }
      const wide = low.map((v, k) => high[k]! - v);
      const k = wide.indexOf(Math.max(...wide));
      order.subarray(from, to).sort((a, b) => middle(a, k) - middle(b, k));
      const half = (from + to) >> 1;
      first[node] = used;
      todo.push([used, from, half], [used + 1, half, to]);
      used += 2;
    }
  }

  /** The first surface along the unit vector `ray` within `max` metres. `seen`: through glass. */
  ray(from: V3, ray: V3, max: number, seen = false): Hit | null {
    const { box, first, size, order, stack, corners } = this;
    if (this.count === 0) return null;
    let best = max;
    let back = false;
    let last = 0;
    let top = 0;
    stack[top++] = 0;
    while (top > 0) {
      const node = stack[--top]!;
      let [near, far] = [0, best];
      for (let k = 0; k < 3; k++) {
        const d = 1 / (Math.abs(ray[k]!) < 1e-9 ? 1e-9 : ray[k]!);
        const a = (box[node * 6 + k]! - 1e-5 - from[k]!) * d;
        const b = (box[node * 6 + 3 + k]! + 1e-5 - from[k]!) * d;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
      }
      if (near > far) continue;
      const n = size[node]!;
      if (n === 0) {
        stack[top++] = first[node]!;
        stack[top++] = first[node]! + 1;
        continue;
      }
      for (let i = first[node]!; i < first[node]! + n; i++) {
        const t = order[i]!;
        if (seen && this.clear[t]) continue;
        const hit = through(corners, t * 9, from, ray);
        if (hit !== 0 && Math.abs(hit) < best) {
          best = Math.abs(hit);
          back = hit < 0;
          last = t * 9;
        }
      }
    }
    return best < max ? { far: best, back, normal: normalOf(corners, last) } : null;
  }

  /** Whether a triangle reaches into the box, or the box is all inside of something closed. */
  clash(obb: Obb): boolean {
    const { box, first, size, order, stack, corners } = this;
    if (this.count === 0) return false;
    const { c, a, h } = obb;
    const reach = [0, 1, 2].map((k) =>
      a.reduce((sum, axis, i) => sum + Math.abs(axis[k]!) * h[i]!, 0),
    );
    let top = 0;
    stack[top++] = 0;
    while (top > 0) {
      const node = stack[--top]!;
      let apart = false;
      for (let k = 0; k < 3; k++)
        apart ||=
          box[node * 6 + k]! > c[k]! + reach[k]! || box[node * 6 + 3 + k]! < c[k]! - reach[k]!;
      if (apart) continue;
      const n = size[node]!;
      if (n === 0) {
        stack[top++] = first[node]!;
        stack[top++] = first[node]! + 1;
        continue;
      }
      for (let i = first[node]!; i < first[node]! + n; i++)
        if (cuts(corners, order[i]! * 9, obb)) return true;
    }
    let behind = 0;
    for (const ray of INSIDE) if (this.ray(c, ray, 100)?.back) behind++;
    return behind > 3;
  }
}

const corner = (t: Float32Array, i: number): V3 => [t[i]!, t[i + 1]!, t[i + 2]!];
const normalOf = (t: Float32Array, i: number): V3 => {
  const a = corner(t, i);
  return unit(cross(sub(corner(t, i + 3), a), sub(corner(t, i + 6), a)));
};

/** Metres to a triangle, negative when it is hit from behind, 0 when it is missed. */
function through(t: Float32Array, i: number, from: V3, ray: V3): number {
  const [ax, ay, az] = [t[i]! - from[0], t[i + 1]! - from[1], t[i + 2]! - from[2]];
  const [ux, uy, uz] = [t[i + 3]! - t[i]!, t[i + 4]! - t[i + 1]!, t[i + 5]! - t[i + 2]!];
  const [vx, vy, vz] = [t[i + 6]! - t[i]!, t[i + 7]! - t[i + 1]!, t[i + 8]! - t[i + 2]!];
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const down = nx * ray[0] + ny * ray[1] + nz * ray[2];
  if (Math.abs(down) < 1e-14) return 0;
  const far = (nx * ax + ny * ay + nz * az) / down;
  if (far <= 0) return 0;
  const [px, py, pz] = [ray[0] * far - ax, ray[1] * far - ay, ray[2] * far - az];
  const nn = nx * nx + ny * ny + nz * nz;
  const s = (nx * (py * vz - pz * vy) + ny * (pz * vx - px * vz) + nz * (px * vy - py * vx)) / nn;
  const r = (nx * (uy * pz - uz * py) + ny * (uz * px - ux * pz) + nz * (ux * py - uy * px)) / nn;
  if (s < -1e-5 || r < -1e-5 || s + r > 1 + 1e-5) return 0;
  return down < 0 ? far : -far;
}

/** Whether triangle and box share a point: no axis separates them. */
function cuts(t: Float32Array, i: number, { c, a, h }: Obb): boolean {
  // In the space of the box, where it lies around the origin.
  const own = [0, 3, 6].map((k): V3 => {
    const d = sub(corner(t, i + k), c);
    return [dot(d, a[0]), dot(d, a[1]), dot(d, a[2])];
  }) as [V3, V3, V3];
  for (let k = 0; k < 3; k++) {
    const [p, q, r] = [own[0][k]!, own[1][k]!, own[2][k]!];
    if (Math.min(p, q, r) > h[k]! || Math.max(p, q, r) < -h[k]!) return false;
  }
  const edges = [sub(own[1], own[0]), sub(own[2], own[1]), sub(own[0], own[2])] as const;
  const apart = (axis: V3): boolean => {
    const [p, q, r] = [dot(own[0], axis), dot(own[1], axis), dot(own[2], axis)];
    const wide =
      Math.abs(axis[0]) * h[0] + Math.abs(axis[1]) * h[1] + Math.abs(axis[2]) * h[2] + 1e-9;
    return Math.min(p, q, r) > wide || Math.max(p, q, r) < -wide;
  };
  const n = cross(edges[0], edges[1]);
  if (apart(unit(n))) return false;
  for (const [x, y, z] of edges)
    if (apart([0, -z, y]) || apart([z, 0, -x]) || apart([-y, x, 0])) return false;
  return true;
}
