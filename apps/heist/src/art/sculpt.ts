/** Sculpted meshes: a signed distance field turned into a light mesh with smooth normals. */
import type { MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";

export type Field = (x: number, y: number, z: number) => number;

export const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);

export function ellipsoid(
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
): number {
  const k0 = Math.hypot(x / a, y / b, z / c);
  const k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 === 0 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
}

/** Capsule from a to b whose radius goes from `ra` to `rb`. */
export function cone(
  x: number,
  y: number,
  z: number,
  a: V3,
  b: V3,
  ra: number,
  rb: number = ra,
): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
}

interface Soup {
  points: number[];
  tris: number[];
}

/** Surface nets over a grid of `cell` metres. The surface must lie inside min..max. */
function nets(field: Field, min: V3, max: V3, cell: number): Soup {
  const n = [0, 1, 2].map((i) => Math.ceil(((max[i] ?? 0) - (min[i] ?? 0)) / cell) + 2);
  const [nx, ny, nz] = n as [number, number, number];
  const value = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  const B = 4;
  const reach = cell * B * 1.4;
  for (let bk = 0; bk < nz; bk += B)
    for (let bj = 0; bj < ny; bj += B)
      for (let bi = 0; bi < nx; bi += B) {
        // Blocks far from the surface are filled with their sign.
        const mid = field(
          min[0] + (bi + B / 2) * cell,
          min[1] + (bj + B / 2) * cell,
          min[2] + (bk + B / 2) * cell,
        );
        const far = Math.abs(mid) > reach;
        for (let k = bk; k < Math.min(bk + B, nz); k++)
          for (let j = bj; j < Math.min(bj + B, ny); j++)
            for (let i = bi; i < Math.min(bi + B, nx); i++)
              value[at(i, j, k)] = far
                ? mid
                : field(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell) || 1e-9;
      }
  const points: number[] = [];
  const tris: number[] = [];
  const index = new Int32Array(nx * ny * nz).fill(-1);
  const corner = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let c = 0; c < 8; c++) {
          corner[c] = value[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))] ?? 1;
          if ((corner[c] ?? 1) < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        let x = 0;
        let y = 0;
        let z = 0;
        let count = 0;
        for (let c = 0; c < 8; c++)
          for (const bit of [1, 2, 4]) {
            if (c & bit) continue;
            const a = corner[c] ?? 0;
            const b = corner[c | bit] ?? 0;
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            x += (c & 1) + (bit === 1 ? t : 0);
            y += ((c >> 1) & 1) + (bit === 2 ? t : 0);
            z += (c >> 2) + (bit === 4 ? t : 0);
            count++;
          }
        index[at(i, j, k)] = points.length / 3;
        points.push(
          min[0] + (i + x / count) * cell,
          min[1] + (j + y / count) * cell,
          min[2] + (k + z / count) * cell,
        );
      }
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k);
        const a = value[o] ?? 1;
        for (let axis = 0; axis < 3; axis++) {
          if (a < 0 === (value[o + step[axis]!] ?? 1) < 0) continue;
          const u = step[(axis + 1) % 3]!;
          const v = step[(axis + 2) % 3]!;
          const q = [index[o - u - v]!, index[o - v]!, index[o]!, index[o - u]!];
          if (q.some((p) => p < 0)) continue;
          if (a >= 0) q.reverse();
          const [p0, p1, p2, p3] = q as [number, number, number, number];
          tris.push(p0, p1, p2, p0, p2, p3);
        }
      }
  return { points, tris };
}

/** Edge collapse by quadric error (Garland and Heckbert) down to `target` triangles. */
function simplify({ points, tris }: Soup, target: number, detail?: Field): Soup {
  const count = points.length / 3;
  const quadric = new Float64Array(count * 10);
  const faces: number[][] = Array.from({ length: count }, () => []);
  const alive = new Uint8Array(tris.length / 3).fill(1);
  const version = new Int32Array(count);
  const normal = (a: number, b: number, c: number): [number, number, number] => {
    const ux = points[b * 3]! - points[a * 3]!;
    const uy = points[b * 3 + 1]! - points[a * 3 + 1]!;
    const uz = points[b * 3 + 2]! - points[a * 3 + 2]!;
    const vx = points[c * 3]! - points[a * 3]!;
    const vy = points[c * 3 + 1]! - points[a * 3 + 1]!;
    const vz = points[c * 3 + 2]! - points[a * 3 + 2]!;
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  for (let t = 0; t < tris.length / 3; t++) {
    const ids = [tris[t * 3]!, tris[t * 3 + 1]!, tris[t * 3 + 2]!] as const;
    const [x, y, z] = normal(...ids);
    const l = Math.hypot(x, y, z) || 1;
    const p = [x / l, y / l, z / l, 0];
    const o = ids[0] * 3;
    p[3] = -(p[0]! * points[o]! + p[1]! * points[o + 1]! + p[2]! * points[o + 2]!);
    for (const v of ids) {
      faces[v]!.push(t);
      let k = v * 10;
      // Where `detail` is high, an error counts for more and more triangles stay.
      const w = l * (detail?.(points[v * 3]!, points[v * 3 + 1]!, points[v * 3 + 2]!) ?? 1);
      for (let i = 0; i < 4; i++) for (let j = i; j < 4; j++) quadric[k++]! += p[i]! * p[j]! * w;
    }
  }
  interface Edge {
    cost: number;
    a: number;
    b: number;
    va: number;
    vb: number;
    at: number[];
  }
  const heap: Edge[] = [];
  const push = (e: Edge): void => {
    let i = heap.length;
    heap.push(e);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up]!.cost <= e.cost) break;
      heap[i] = heap[up]!;
      i = up;
    }
    heap[i] = e;
  };
  const pop = (): Edge => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length === 0) return top;
    let i = 0;
    for (;;) {
      let child = i * 2 + 1;
      if (child >= heap.length) break;
      if (child + 1 < heap.length && heap[child + 1]!.cost < heap[child]!.cost) child++;
      if (heap[child]!.cost >= last.cost) break;
      heap[i] = heap[child]!;
      i = child;
    }
    heap[i] = last;
    return top;
  };
  const q = new Float64Array(10);
  const error = (x: number, y: number, z: number): number =>
    q[0]! * x * x +
    q[4]! * y * y +
    q[7]! * z * z +
    q[9]! +
    2 * (q[1]! * x * y + q[2]! * x * z + q[3]! * x + q[5]! * y * z + q[6]! * y + q[8]! * z);
  const offer = (a: number, b: number): void => {
    for (let i = 0; i < 10; i++) q[i] = quadric[a * 10 + i]! + quadric[b * 10 + i]!;
    let best: number[] = [];
    let cost = Infinity;
    for (const t of [0.5, 0, 1]) {
      const p = [0, 1, 2].map((i) => points[a * 3 + i]! * (1 - t) + points[b * 3 + i]! * t);
      const length = Math.hypot(
        points[a * 3]! - points[b * 3]!,
        points[a * 3 + 1]! - points[b * 3 + 1]!,
        points[a * 3 + 2]! - points[b * 3 + 2]!,
      );
      // A little of the edge length keeps flat parts evenly meshed.
      const weight = detail?.(p[0]!, p[1]!, p[2]!) ?? 1;
      const c = error(p[0]!, p[1]!, p[2]!) + length ** 4 * 2e-3 * weight;
      if (c < cost) [cost, best] = [c, p];
    }
    push({ cost, a, b, va: version[a]!, vb: version[b]!, at: best });
  };
  const neighbours = (v: number): Set<number> => {
    const out = new Set<number>();
    for (const t of faces[v]!) if (alive[t]) for (let i = 0; i < 3; i++) out.add(tris[t * 3 + i]!);
    out.delete(v);
    return out;
  };
  for (let v = 0; v < count; v++) for (const w of neighbours(v)) if (w > v) offer(v, w);
  let left = tris.length / 3;
  while (left > target && heap.length > 0) {
    const e = pop();
    const { a, b } = e;
    if (version[a] !== e.va || version[b] !== e.vb) continue;
    const around = neighbours(a);
    let shared = 0;
    for (const v of neighbours(b)) if (around.has(v)) shared++;
    if (shared !== 2) continue;
    // Refuse collapses that fold a face over.
    const old = [0, 1, 2].map((i) => points[a * 3 + i]!);
    const other = [0, 1, 2].map((i) => points[b * 3 + i]!);
    let folds = false;
    for (const v of [a, b]) {
      for (const t of faces[v]!) {
        if (!alive[t]) continue;
        const ids = [tris[t * 3]!, tris[t * 3 + 1]!, tris[t * 3 + 2]!] as [number, number, number];
        if (ids.includes(a) && ids.includes(b)) continue;
        const before = normal(...ids);
        const keep = v === a ? old : other;
        for (let i = 0; i < 3; i++) points[v * 3 + i] = e.at[i]!;
        const after = normal(...ids);
        for (let i = 0; i < 3; i++) points[v * 3 + i] = keep[i]!;
        const dot = before[0] * after[0] + before[1] * after[1] + before[2] * after[2];
        if (dot <= 0.25 * Math.hypot(...before) * Math.hypot(...after)) folds = true;
      }
    }
    if (folds) continue;
    for (let i = 0; i < 3; i++) points[a * 3 + i] = e.at[i]!;
    for (let i = 0; i < 10; i++) quadric[a * 10 + i]! += quadric[b * 10 + i]!;
    for (const t of faces[b]!) {
      if (!alive[t]) continue;
      const ids = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
      if (ids.includes(a)) {
        alive[t] = 0;
        left--;
        continue;
      }
      tris[t * 3 + ids.indexOf(b)] = a;
      faces[a]!.push(t);
    }
    faces[a] = faces[a]!.filter((t) => alive[t]);
    faces[b] = [];
    version[a]!++;
    version[b]!++;
    for (const v of neighbours(a)) offer(a, v);
  }
  const out: Soup = { points: [], tris: [] };
  const made = new Map<number, number>();
  for (let t = 0; t < alive.length; t++) {
    if (!alive[t]) continue;
    for (let i = 0; i < 3; i++) {
      const v = tris[t * 3 + i]!;
      let id = made.get(v);
      if (id === undefined) {
        made.set(v, (id = made.size));
        out.points.push(points[v * 3]!, points[v * 3 + 1]!, points[v * 3 + 2]!);
      }
      out.tris.push(id);
    }
  }
  return out;
}

/**
 * Meshes `field` (negative inside) with at most `triangles` triangles and smooth normals. `detail`
 * (default 1) says where the triangles matter.
 */
export function sculpt(
  field: Field,
  min: V3,
  max: V3,
  cell: number,
  triangles: number,
  detail?: Field,
): MeshData {
  const { points, tris } = simplify(nets(field, min, max, cell), triangles, detail);
  // Normals: mostly the triangles' own (area weighted), which never disagrees with what is drawn,
  // and a little of the field's, which hides the uneven mesh.
  const own = new Float64Array(points.length);
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [tris[t]! * 3, tris[t + 1]! * 3, tris[t + 2]! * 3];
    const u = [0, 1, 2].map((i) => points[b + i]! - points[a + i]!) as [number, number, number];
    const v = [0, 1, 2].map((i) => points[c + i]! - points[a + i]!) as [number, number, number];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const o of [a, b, c]) for (let i = 0; i < 3; i++) own[o + i]! += n[i]!;
  }
  const vertices = new Float32Array((points.length / 3) * 8);
  const e = cell * 0.6;
  for (let v = 0; v < points.length / 3; v++) {
    const [x, y, z] = [points[v * 3]!, points[v * 3 + 1]!, points[v * 3 + 2]!];
    const g = [
      field(x + e, y, z) - field(x - e, y, z),
      field(x, y + e, z) - field(x, y - e, z),
      field(x, y, z + e) - field(x, y, z - e),
    ];
    const gl = Math.hypot(...g) || 1;
    const ol = Math.hypot(own[v * 3]!, own[v * 3 + 1]!, own[v * 3 + 2]!) || 1;
    const n = [0, 1, 2].map((i) => (own[v * 3 + i]! / ol) * 0.55 + (g[i]! / gl) * 0.45);
    const l = Math.hypot(...n) || 1;
    vertices.set([x, y, z, n[0]! / l, n[1]! / l, n[2]! / l, x, y], v * 8);
  }
  return { vertices, indices: new Uint32Array(tris) };
}
