/** The shell as a mesh: plates with rings of growth, the scalloped edge, her underside, and the green on top. */
import type { MeshData } from "@vektor/engine";
import { breathe, type Mesher, type V3 } from "@vektor/shell";
import { groundAt, heightAt, LONG, outward, SITES, WIDE } from "../core/shell";
import { hills, smooth } from "./noise";

/** Metres of the green over the horn. */
export const PAD = 0.16;
/** Where soles are: on the green, in the seams, on a step. */
export function footing(x: number, z: number): number {
  const { high, seam } = groundAt(x, z);
  return high + PAD * smooth(1.05, 1.5, seam);
}

/** Its top. The rings run along the seams, as they do on a real one. */
export async function growTop(across: number): Promise<MeshData> {
  const rows = Math.round((across * LONG) / WIDE);
  const [w, h] = [across + 1, rows + 1];
  const place = new Float32Array(w * h * 6);
  for (let j = 0; j < h; j++) {
    if (j % 12 === 0) await breathe();
    for (let i = 0; i < w; i++) {
      const [u, v] = [(i / across) * 2 - 1, (j / rows) * 2 - 1];
      const x = u * Math.sqrt(1 - (v * v) / 2) * WIDE;
      const z = v * Math.sqrt(1 - (u * u) / 2) * LONG;
      const e = 0.16;
      const nx = heightAt(x - e, z) - heightAt(x + e, z);
      const nz = heightAt(x, z - e) - heightAt(x, z + e);
      const l = Math.hypot(nx, 2 * e, nz);
      const bump = 0.05 * hills(x / 1.7, z / 1.7, 5) + 0.03 * hills(x / 0.6, z / 0.6, 6);
      place.set([x, heightAt(x, z) + bump, z, nx / l, (2 * e) / l, nz / l], (j * w + i) * 6);
    }
  }
  const vertices: number[] = [];
  const indices = new Uint32Array(across * rows * 6);
  const made = new Map<number, number>();
  let n = 0;
  for (let j = 0; j < rows; j++) {
    if (j % 12 === 0) await breathe();
    for (let i = 0; i < across; i++) {
      const a = j * w + i;
      for (const t of [
        [a, a + w, a + w + 1],
        [a, a + w + 1, a + 1],
      ]) {
        let [cx, cz] = [0, 0];
        for (const k of t) [cx, cz] = [cx + place[k * 6]! / 3, cz + place[k * 6 + 2]! / 3];
        const { site, other } = groundAt(cx, cz);
        const [p, q] = [SITES[site]!, SITES[other]!];
        const l = Math.hypot(q.x - p.x, q.z - p.z);
        const [dx, dz] = [(q.x - p.x) / l, (q.z - p.z) / l];
        for (const k of t) {
          const key = k * 4096 + site * 64 + other;
          let at = made.get(key);
          if (at === undefined) {
            made.set(key, (at = vertices.length / 8));
            const [x, y, z] = [place[k * 6]!, place[k * 6 + 1]!, place[k * 6 + 2]!];
            // From the seam, and along it.
            const from = l / 2 - ((x - p.x) * dx + (z - p.z) * dz);
            const along = (x - p.x) * dz - (z - p.z) * dx;
            vertices.push(x, y, z, place[k * 6 + 3]!, place[k * 6 + 4]!, place[k * 6 + 5]!, along / 4 + site * 0.37, from / 4); // prettier-ignore
          }
          indices[n++] = at;
        }
      }
    }
  }
  return { vertices: new Float32Array(vertices), indices };
}

/** Out from the edge and down from it, by row. `free`: how much of it bulges with each plate. */
const SKIRT: readonly (readonly [out: number, y: number, free: number])[] = [
  [0, 0, 0],
  [0.55, -0.12, 0.5],
  [1.35, -0.75, 1],
  [1.75, -1.6, 1],
  [1.5, -2.5, 0.9],
  [0.6, -3.1, 0.5],
  [-1.2, -3.4, 0],
  [-4, -4.4, 0],
  [-8, -5.6, 0],
  [-13, -6.2, 0],
  [-24.9, -6.4, 0],
];
/** How far the edge is lifted, over her neck and over her tail. */
const lift = (a: number): number =>
  1.5 * smooth(0.55, 0.1, Math.abs(a)) + 0.8 * smooth(Math.PI - 0.3, Math.PI, Math.abs(a));
export function growSkirt(): MeshData {
  const n = 24 * 12;
  const rows = SKIRT.map(([out, y, free]) =>
    Array.from({ length: n }, (_, i): V3 => {
      const a = (i / n) * Math.PI * 2;
      const bulge = Math.abs(Math.cos(12 * a)) ** 0.7;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const o = out > 0 ? out * (1 - free * 0.55 * (1 - bulge)) : out;
      const x = o < -20 ? 0 : s * (WIDE + o);
      const z = c * (o < -20 ? 9 : LONG + o);
      const top = heightAt(s * WIDE * 0.999, c * LONG * 0.999);
      const raise = lift(a > Math.PI ? a - Math.PI * 2 : a);
      return [x, y === 0 ? top : y + top * Math.max(0, 1 + y / 2.4) + raise * Math.min(1, -y / 2), z]; // prettier-ignore
    }),
  );
  const vertices: number[] = [];
  const indices: number[] = [];
  const w = n + 1;
  let along = 0;
  rows.forEach((row, r) => {
    const before = rows[r - 1];
    if (before) along += Math.hypot(row[0]![0] - before[0]![0], row[0]![1] - before[0]![1], row[0]![2] - before[0]![2]); // prettier-ignore
    for (let i = 0; i <= n; i++) {
      const p = row[i % n]!;
      const [l, m] = [row[(i + n - 1) % n]!, row[(i + 1) % n]!];
      const [u, d] = [(rows[r - 1] ?? row)[i % n]!, (rows[r + 1] ?? row)[i % n]!];
      const [ax, ay, az] = [m[0] - l[0], m[1] - l[1], m[2] - l[2]];
      const [bx, by, bz] = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
      const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const size = Math.hypot(x, y, z) || 1;
      vertices.push(...p, x / size, y / size, z / size, (i / n) * 46, along / 4 + 0.02);
      if (r > 0 && i < n) {
        const [a, b] = [(r - 1) * w + i, r * w + i];
        indices.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  });
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** Moss in the seams: cushions along the borders of plates. */
export function growSeams(out: Mesher): void {
  const step = 0.55;
  for (let z = -LONG; z < LONG; z += step)
    for (let x = -WIDE; x < WIDE; x += step) {
      const [px, pz] = [x + 0.2 * hills(x, z, 8), z + 0.2 * hills(x, z, 9)];
      if (outward(px, pz) > 0.97) continue;
      const { high, seam } = groundAt(px, pz);
      const much = hills(px / 5, pz / 5, 10);
      if (seam > 0.3 || much < -0.15) continue;
      const r = 0.34 + 0.22 * much + 0.12 * hills(px * 3, pz * 3, 11);
      cushion(out, px, high - 0.05, pz, r, r * 0.55);
    }
}
export function cushion(out: Mesher, x: number, y: number, z: number, r: number, h: number): void {
  const turn = x * 7 + z * 3;
  const ring = (k: number, up: number): V3[] =>
    Array.from({ length: 7 }, (_, i) => {
      const a = turn + (i / 7) * Math.PI * 2;
      const q = r * k * (1 + 0.18 * Math.sin(a * 3 + turn));
      return [x + Math.sin(a) * q, y + up, z + Math.cos(a) * q];
    });
  out.grid([ring(1, -0.06), ring(0.86, h * 0.55), ring(0.5, h * 0.92), ring(0.02, h)], true);
}

/** The green on a plate, from its middle to a ragged edge. */
export function growPad(out: Mesher, site: number, least: number): void {
  const { x: cx, z: cz } = SITES[site]!;
  const n = 56;
  const reach = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const want = least + 0.42 * hills(Math.sin(a) * 2.2 + site * 9, Math.cos(a) * 2.2, 12);
    let r = 0.4;
    for (; r < 10; r += 0.1) {
      const [x, z] = [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
      const g = groundAt(x, z);
      if (g.site !== site || g.seam < want || outward(x, z) > 0.975) break;
    }
    return r;
  });
  const soft = reach.map((_, i) => {
    const at = (k: number): number => reach[(i + k + n) % n]!;
    return at(0) * 0.4 + (at(-1) + at(1)) * 0.22 + (at(-2) + at(2)) * 0.08 + 0.06 * hills(i / 1.3, site, 13); // prettier-ignore
  });
  const ring = (k: number, up: number): V3[] =>
    soft.map((r, i) => {
      const a = (i / n) * Math.PI * 2;
      const [x, z] = [cx + Math.sin(a) * r * k, cz + Math.cos(a) * r * k];
      return [x, heightAt(x, z) + up + 0.03 * hills(x / 1.3, z / 1.3, 14) * Math.min(1, up / PAD), z]; // prettier-ignore
    });
  out.grid([ring(1.03, -0.1), ring(1, PAD * 0.55), ring(0.95, PAD * 0.95), ring(0.85, PAD), ring(0.65, PAD), ring(0.4, PAD), ring(0.01, PAD)], true); // prettier-ignore
}
