/** Bodies modelled like clay: soft shapes that run into each other, made into a skin when the game starts. */
import type { SkinDesc } from "@vektor/engine";
import type { V3 } from "@vektor/shell";

/** Metres to the surface, negative inside. */
export type Field = (x: number, y: number, z: number) => number;
const { abs, hypot, max, min, sqrt, ceil } = Math;

/** A ball with a radius of its own for each direction. */
export const blob =
  ([cx, cy, cz]: V3, [rx, ry, rz]: V3): Field =>
  (x, y, z) => {
    const [dx, dy, dz] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
    const k = sqrt(dx * dx + dy * dy + dz * dz);
    const g = sqrt((dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2);
    return g < 1e-6 ? -min(rx, ry, rz) : (k * (k - 1)) / g;
  };
/** From one point to another, as thick at each as it says. */
export const cone = (a: V3, ra: number, b: V3, rb: number): Field => {
  const [ax, ay, az] = a;
  const [bx, by, bz] = [b[0] - ax, b[1] - ay, b[2] - az];
  const l = bx * bx + by * by + bz * bz || 1;
  return (x, y, z) => {
    const [px, py, pz] = [x - ax, y - ay, z - az];
    const t = max(0, min(1, (px * bx + py * by + pz * bz) / l));
    return (
      sqrt((px - bx * t) ** 2 + (py - by * t) ** 2 + (pz - bz * t) ** 2) - (ra + (rb - ra) * t)
    );
  };
};
/** Shapes that melt into each other within `k` metres. */
export const meet =
  (k: number, ...fields: readonly Field[]): Field =>
  (x, y, z) => {
    let d = fields[0]!(x, y, z);
    for (let i = 1; i < fields.length; i++) {
      const e = fields[i]!(x, y, z);
      const h = max(k - abs(d - e), 0) / k;
      d = min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
/** `f` without what is in `hole`, with an edge as round as `k`. */
export const without =
  (f: Field, hole: Field, k = 0.02): Field =>
  (x, y, z) => {
    const [a, b] = [f(x, y, z), -hole(x, y, z)];
    const h = max(k - abs(a - b), 0) / k;
    return max(a, b) + h * h * k * 0.25;
  };
/** The same on both sides of the body: `f` is made for x above 0. */
export const both =
  (f: Field): Field =>
  (x, y, z) =>
    f(abs(x), y, z);

export interface Clay {
  points: number[];
  normals: number[];
  index: number[];
}
/** Surface nets: a corner in every cell that the surface goes through, a face across every edge that it cuts. */
export function sculpt(f: Field, from: V3, to: V3, cell: number): Clay {
  const size = [0, 1, 2].map((k) => ceil((to[k]! - from[k]!) / cell) + 1);
  const [nx, ny, nz] = size as [number, number, number];
  const values = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number): number => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) values[at(i, j, k)] = f(from[0] + i * cell, from[1] + j * cell, from[2] + k * cell); // prettier-ignore
  const corner = new Int32Array(nx * ny * nz).fill(-1);
  const clay: Clay = { points: [], normals: [], index: [] };
  const e = cell * 0.4;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let [sx, sy, sz, n] = [0, 0, 0, 0];
        for (let axis = 0; axis < 3; axis++)
          for (let o = 0; o < 4; o++) {
            const [u, v] = [o & 1, o >> 1];
            const a = axis === 0 ? 0 : u;
            const b = axis === 0 ? u : axis === 1 ? 0 : v;
            const c = axis === 2 ? 0 : v;
            const [dx, dy, dz] = [Number(axis === 0), Number(axis === 1), Number(axis === 2)];
            const p = values[at(i + a, j + b, k + c)]!;
            const q = values[at(i + a + dx, j + b + dy, k + c + dz)]!;
            if (p < 0 === q < 0) continue;
            const t = p / (p - q);
            sx += a + dx * t;
            sy += b + dy * t;
            sz += c + dz * t;
            n++;
          }
        if (!n) continue;
        const [x, y, z] = [from[0] + (i + sx / n) * cell, from[1] + (j + sy / n) * cell, from[2] + (k + sz / n) * cell]; // prettier-ignore
        const gx = f(x + e, y, z) - f(x - e, y, z);
        const gy = f(x, y + e, z) - f(x, y - e, z);
        const gz = f(x, y, z + e) - f(x, y, z - e);
        const l = hypot(gx, gy, gz) || 1;
        corner[at(i, j, k)] = clay.points.length / 3;
        clay.points.push(x, y, z);
        clay.normals.push(gx / l, gy / l, gz / l);
      }
  const face = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (flip) clay.index.push(a, c, b, a, d, c);
    else clay.index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const inside = values[at(i, j, k)]! < 0;
        const here = corner[at(i, j, k)]!;
        if (inside !== values[at(i + 1, j, k)]! < 0) face(corner[at(i, j - 1, k - 1)]!, corner[at(i, j, k - 1)]!, here, corner[at(i, j - 1, k)]!, !inside); // prettier-ignore
        if (inside !== values[at(i, j + 1, k)]! < 0) face(corner[at(i - 1, j, k - 1)]!, corner[at(i - 1, j, k)]!, here, corner[at(i, j, k - 1)]!, !inside); // prettier-ignore
        if (inside !== values[at(i, j, k + 1)]! < 0) face(corner[at(i - 1, j - 1, k)]!, corner[at(i, j - 1, k)]!, here, corner[at(i - 1, j, k)]!, !inside); // prettier-ignore
      }
  return clay;
}
/** Which bones carry a point, and how much each: writes pairs into `out`, ended by -1. */
export type Carry = (x: number, y: number, z: number, out: number[]) => void;

/** Pieces of one material become one skin. `repeat`: metres of the picture on it. */
export function toSkin(
  pieces: readonly { clay: Clay; carry: Carry }[],
  bones: number,
  repeat: number,
): SkinDesc {
  const [v, order, joints, weights]: [number[], number[], number[], number[]] = [[], [], [], []];
  const list: number[] = [];
  for (const { clay, carry } of pieces) {
    const { points, normals, index } = clay;
    const known = new Map<number, number>();
    for (let t = 0; t < index.length; t += 3) {
      // Each triangle is papered from the side that it faces most.
      const n = [0, 0, 0];
      for (let c = 0; c < 3; c++)
        for (let k = 0; k < 3; k++) n[k]! += normals[index[t + c]! * 3 + k]!;
      const [ax, ay, az] = n.map(abs) as [number, number, number];
      const axis = ax > ay && ax > az ? 0 : ay > az ? 1 : 2;
      // At an edge as thin as a cell the clay's own direction can be the wrong one: such a face takes its own.
      const own = faceOf(points, index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3);
      let wrong = false;
      for (let c = 0; c < 3; c++) {
        const o = index[t + c]! * 3;
        wrong ||=
          own[0] * normals[o]! + own[1] * normals[o + 1]! + own[2] * normals[o + 2]! <= 1e-3;
      }
      if (own[0] === 0 && own[1] === 0 && own[2] === 0) continue;
      for (let c = 0; c < 3; c++) {
        const i = index[t + c]!;
        const key = i * 3 + axis;
        let id = wrong ? undefined : known.get(key);
        if (id === undefined) {
          id = v.length / 8;
          if (!wrong) known.set(key, id);
          const [x, y, z] = [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!];
          const [u, w] = axis === 0 ? [z, y] : axis === 1 ? [x, z] : [x, y];
          const of = wrong ? own : normals;
          const o = wrong ? 0 : i * 3;
          v.push(x, y, z, of[o]!, of[o + 1]!, of[o + 2]!, u / repeat, w / repeat);
          list.length = 0;
          carry(x, y, z, list);
          strongest(list, joints, weights);
        }
        order.push(id);
      }
    }
  }
  return { mesh: { vertices: new Float32Array(v), indices: new Uint32Array(order) }, joints: new Uint8Array(joints), weights: new Uint8Array(weights), bones }; // prettier-ignore
}
/** Square to a triangle, 1 long. */
function faceOf(p: readonly number[], a: number, b: number, c: number): V3 {
  const [ux, uy, uz] = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
  const [vx, vy, vz] = [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!];
  const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const l = hypot(x, y, z);
  // Too thin to have a direction.
  return l < 2e-7 ? [0, 0, 0] : [x / l, y / l, z / l];
}
/** The four that carry most, as whole numbers that add up to 255. */
function strongest(list: number[], joints: number[], weights: number[]): void {
  const pairs: [number, number][] = [];
  for (let i = 0; i + 1 < list.length; i += 2)
    if (list[i + 1]! > 0) pairs.push([list[i]!, list[i + 1]!]);
  pairs.sort((a, b) => b[1] - a[1]);
  const four = pairs.slice(0, 4);
  const sum = four.reduce((s, p) => s + p[1], 0) || 1;
  const whole = four.map((p) => Math.floor((p[1] / sum) * 255));
  whole[0] = (whole[0] ?? 0) + 255 - whole.reduce((s, w) => s + w, 0);
  for (let i = 0; i < 4; i++) {
    joints.push(four[i]?.[0] ?? 0);
    weights.push(whole[i] ?? 0);
  }
}
/** Carried by whichever of some bones is near: a bone is a line between two points. */
export function nearest(
  lines: readonly (readonly [bone: number, a: V3, b: V3])[],
  sharp = 4,
): Carry {
  return (x, y, z, out) => {
    for (const [bone, a, b] of lines) {
      const d = max(0.012, cone(a, 0, b, 0)(x, y, z));
      out.push(bone, d ** -sharp);
    }
  };
}
