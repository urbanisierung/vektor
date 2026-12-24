/** Smooth round things: surface nets over a distance field, vertices pulled onto the surface. */
import { Mesher, type V3 } from "@vektor/shell";

export type Field = (x: number, y: number, z: number) => number;

export const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export function oval(x: number, y: number, z: number, at: V3, a: number, b: number, c: number) {
  const [px, py, pz] = [x - at[0], y - at[1], z - at[2]];
  const k0 = Math.hypot(px / a, py / b, pz / c);
  const k1 = Math.hypot(px / (a * a), py / (b * b), pz / (c * c));
  return k1 === 0 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
}

/** A capsule whose radius goes from `ra` to `rb`. */
export function stick(x: number, y: number, z: number, a: V3, b: V3, ra: number, rb = ra) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const p = [x - a[0], y - a[1], z - a[2]] as const;
  const t = Math.min(
    1,
    Math.max(
      0,
      (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]),
    ),
  );
  return Math.hypot(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - (ra + (rb - ra) * t);
}

function nets(field: Field, min: V3, max: V3, cell: number): V3[] {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((max[i]! - min[i]!) / cell) + 3) as [
    number,
    number,
    number,
  ];
  const origin = [min[0] - cell, min[1] - cell, min[2] - cell] as const;
  const id = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  const value = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        value[id(i, j, k)] =
          field(origin[0] + i * cell, origin[1] + j * cell, origin[2] + k * cell) || 1e-9;
  const vertex = new Map<number, V3>();
  const e = cell * 0.05;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = Array.from(
          { length: 8 },
          (_, c) => value[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!,
        );
        if (v.every((a) => a < 0) || v.every((a) => a >= 0)) continue;
        const sum = [0, 0, 0];
        let count = 0;
        for (let c = 0; c < 8; c++)
          for (const bit of [1, 2, 4]) {
            if (c & bit || v[c]! < 0 === v[c | bit]! < 0) continue;
            const t = v[c]! / (v[c]! - v[c | bit]!);
            sum[0]! += (c & 1) + (bit === 1 ? t : 0);
            sum[1]! += ((c >> 1) & 1) + (bit === 2 ? t : 0);
            sum[2]! += (c >> 2) + (bit === 4 ? t : 0);
            count++;
          }
        let p = [i, j, k].map((o, a) => origin[a]! + (o + sum[a]! / count) * cell) as [
          number,
          number,
          number,
        ];
        // One Newton step takes the steps of the grid out of the surface.
        const [x, y, z] = p;
        const f = field(x, y, z);
        const g = [field(x + e, y, z) - f, field(x, y + e, z) - f, field(x, y, z + e) - f] as const;
        const s = (f * e) / (g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1);
        if (Math.abs(f) < cell) p = [x - g[0] * s, y - g[1] * s, z - g[2] * s];
        vertex.set(id(i, j, k), p);
      }
  const tris: V3[] = [];
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = id(i, j, k);
        for (let axis = 0; axis < 3; axis++) {
          const inside = value[o]! < 0;
          if (inside === value[o + step[axis]!]! < 0) continue;
          const u = step[(axis + 1) % 3]!;
          const w = step[(axis + 2) % 3]!;
          const q = [o - u - w, o - w, o, o - u].map((c) => vertex.get(c)!);
          if (!inside) q.reverse();
          const [a, b, c, d] = q as [V3, V3, V3, V3];
          tris.push(a, b, c, a, c, d);
        }
      }
  return tris;
}

/** Adds the surface of `field` (negative inside, within min..max) with about `budget` triangles. */
export function sculpt(m: Mesher, field: Field, min: V3, max: V3, budget: number): void {
  let cell = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 24;
  let tris = nets(field, min, max, cell);
  for (let i = 0; i < 4; i++) {
    const ratio = tris.length / 3 / budget;
    if (ratio <= 1 && ratio > 0.82) break;
    cell *= Math.sqrt(ratio / 0.92);
    tris = nets(field, min, max, cell);
  }
  for (let i = 0; i < tris.length; i += 3) m.tri(tris[i]!, tris[i + 1]!, tris[i + 2]!);
}
