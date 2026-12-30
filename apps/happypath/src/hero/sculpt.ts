/** Bodies modelled like clay: soft shapes that run into each other, turned into a mesh when the game starts. */
import type { MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";

/** Metres to the surface, negative inside. */
export type Field = (x: number, y: number, z: number) => number;

/** A ball with a radius of its own for each direction. */
export const blob =
  ([cx, cy, cz]: V3, [rx, ry, rz]: V3): Field =>
  (x, y, z) => {
    const [dx, dy, dz] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
    const k = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const g = Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2);
    return g < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / g;
  };

/** From one point to another, as thick at each as it says. */
export const cone = (a: V3, ra: number, b: V3, rb: number): Field => {
  const [ax, ay, az] = a;
  const [bx, by, bz] = [b[0] - ax, b[1] - ay, b[2] - az];
  const l = bx * bx + by * by + bz * bz || 1;
  return (x, y, z) => {
    const [px, py, pz] = [x - ax, y - ay, z - az];
    const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l));
    return (
      Math.sqrt((px - bx * t) ** 2 + (py - by * t) ** 2 + (pz - bz * t) ** 2) - (ra + (rb - ra) * t)
    );
  };
};

/** Shapes that melt into each other within `k` metres. */
export const meet = (k: number, ...fields: readonly Field[]): Field => {
  return (x, y, z) => {
    let d = fields[0]!(x, y, z);
    for (let i = 1; i < fields.length; i++) {
      const e = fields[i]!(x, y, z);
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
};
/** The same on both sides of the body: `f` is made for x above 0. */
export const both =
  (f: Field): Field =>
  (x, y, z) =>
    f(Math.abs(x), y, z);
export const within =
  (f: Field, limit: Field): Field =>
  (x, y, z) =>
    Math.max(f(x, y, z), limit(x, y, z));

export interface Clay {
  points: number[];
  normals: number[];
  index: number[];
}

/** Surface nets: a corner in every cell that the surface goes through, a face across every edge that it cuts. */
export function sculpt(f: Field, min: V3, max: V3, cell: number): Clay {
  const [nx, ny, nz] = [0, 1, 2].map((k) => Math.ceil((max[k]! - min[k]!) / cell) + 1) as [
    number,
    number,
    number,
  ];
  const values = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number): number => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        values[at(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  const corner = new Int32Array(nx * ny * nz).fill(-1);
  const clay: Clay = { points: [], normals: [], index: [] };
  const e = cell * 0.3;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let [sx, sy, sz, n] = [0, 0, 0, 0];
        for (let axis = 0; axis < 3; axis++)
          for (let o = 0; o < 4; o++) {
            const [u, v] = [o & 1, o >> 1];
            const [a, b, c] = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0];
            const p = values[at(i + a, j + b, k + c)]!;
            const q =
              values[
                at(
                  i + a + (axis === 0 ? 1 : 0),
                  j + b + (axis === 1 ? 1 : 0),
                  k + c + (axis === 2 ? 1 : 0),
                )
              ]!;
            if (p < 0 === q < 0) continue;
            const t = p / (p - q);
            sx += a + (axis === 0 ? t : 0);
            sy += b + (axis === 1 ? t : 0);
            sz += c + (axis === 2 ? t : 0);
            n++;
          }
        if (!n) continue;
        let [x, y, z] = [
          min[0] + (i + sx / n) * cell,
          min[1] + (j + sy / n) * cell,
          min[2] + (k + sz / n) * cell,
        ];
        let [gx, gy, gz] = [0, 0, 0];
        for (let round = 0; round < 2; round++) {
          gx = f(x + e, y, z) - f(x - e, y, z);
          gy = f(x, y + e, z) - f(x, y - e, z);
          gz = f(x, y, z + e) - f(x, y, z - e);
          const l = Math.hypot(gx, gy, gz) || 1;
          [gx, gy, gz] = [gx / l, gy / l, gz / l];
          // Once onto the surface itself.
          if (round) break;
          const d = Math.max(-cell * 0.5, Math.min(cell * 0.5, f(x, y, z)));
          [x, y, z] = [x - gx * d, y - gy * d, z - gz * d];
        }
        corner[at(i, j, k)] = clay.points.length / 3;
        clay.points.push(x, y, z);
        clay.normals.push(gx, gy, gz);
      }
  const face = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (flip) clay.index.push(a, c, b, a, d, c);
    else clay.index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const inside = values[at(i, j, k)]! < 0;
        if (inside !== values[at(i + 1, j, k)]! < 0)
          face(
            corner[at(i, j - 1, k - 1)]!,
            corner[at(i, j, k - 1)]!,
            corner[at(i, j, k)]!,
            corner[at(i, j - 1, k)]!,
            !inside,
          );
        if (inside !== values[at(i, j + 1, k)]! < 0)
          face(
            corner[at(i - 1, j, k - 1)]!,
            corner[at(i - 1, j, k)]!,
            corner[at(i, j, k)]!,
            corner[at(i, j, k - 1)]!,
            !inside,
          );
        if (inside !== values[at(i, j, k + 1)]! < 0)
          face(
            corner[at(i - 1, j - 1, k)]!,
            corner[at(i, j - 1, k)]!,
            corner[at(i, j, k)]!,
            corner[at(i - 1, j, k)]!,
            !inside,
          );
      }
  return clay;
}

/** Two pieces, where `mask` is above 0 and where it is below: triangles on the line are cut along it. */
export function cut(clay: Clay, mask: Field): [Clay, Clay] {
  const halves: [Clay, Clay] = [
    { points: [], normals: [], index: [] },
    { points: [], normals: [], index: [] },
  ];
  const { points, normals, index } = clay;
  const n = points.length / 3;
  const value = Array.from({ length: n }, (_, i) =>
    mask(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!),
  );
  const known = [new Map<number | string, number>(), new Map<number | string, number>()];
  const old = (side: number, i: number): number => {
    let id = known[side]!.get(i);
    if (id === undefined) {
      const h = halves[side]!;
      known[side]!.set(i, (id = h.points.length / 3));
      for (let k = 0; k < 3; k++) {
        h.points.push(points[i * 3 + k]!);
        h.normals.push(normals[i * 3 + k]!);
      }
    }
    return id;
  };
  const between = (side: number, a: number, b: number): number => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    let id = known[side]!.get(key);
    if (id === undefined) {
      const h = halves[side]!;
      known[side]!.set(key, (id = h.points.length / 3));
      const t = value[a]! / (value[a]! - value[b]!);
      const m = [0, 1, 2].map(
        (k) => normals[a * 3 + k]! + (normals[b * 3 + k]! - normals[a * 3 + k]!) * t,
      );
      const l = Math.hypot(...m) || 1;
      for (let k = 0; k < 3; k++) {
        h.points.push(points[a * 3 + k]! + (points[b * 3 + k]! - points[a * 3 + k]!) * t);
        h.normals.push(m[k]! / l);
      }
    }
    return id;
  };
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t]!, index[t + 1]!, index[t + 2]!];
    for (const side of [0, 1]) {
      const has = (i: number): boolean => (side === 0 ? value[i]! > 0 : value[i]! <= 0);
      const poly: number[] = [];
      for (let k = 0; k < 3; k++) {
        const [a, b] = [tri[k]!, tri[(k + 1) % 3]!];
        if (has(a)) poly.push(old(side, a));
        if (has(a) !== has(b)) poly.push(between(side, a, b));
      }
      for (let k = 2; k < poly.length; k++)
        halves[side]!.index.push(poly[0]!, poly[k - 1]!, poly[k]!);
    }
  }
  return halves;
}

/** Cutting leaves splinters that may lie the wrong way round: nobody misses them. */
function sliver({ points, normals, index }: Clay, t: number): boolean {
  const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
  const [ux, uy, uz] = [
    points[b]! - points[a]!,
    points[b + 1]! - points[a + 1]!,
    points[b + 2]! - points[a + 2]!,
  ];
  const [vx, vy, vz] = [
    points[c]! - points[a]!,
    points[c + 1]! - points[a + 1]!,
    points[c + 2]! - points[a + 2]!,
  ];
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  return [a, b, c].some(
    (i) => nx * normals[i]! + ny * normals[i + 1]! + nz * normals[i + 2]! <= 1e-9,
  );
}

/**
 * The mesh, `lift` metres out of the surface, with a texture of `repeat` metres laid on from the side that a face looks to.
 * `from`: which point of the clay each vertex is.
 */
export function toMesh(clay: Clay, lift = 0, repeat = 0.5): { mesh: MeshData; from: Uint32Array } {
  const { points, normals, index } = clay;
  const known = new Map<number, number>();
  const vertices: number[] = [];
  const from: number[] = [];
  const indices: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    if (sliver(clay, t)) continue;
    let [nx, ny, nz] = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      nx += normals[index[t + k]! * 3]!;
      ny += normals[index[t + k]! * 3 + 1]!;
      nz += normals[index[t + k]! * 3 + 2]!;
    }
    const [ax, ay, az] = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
    const axis = ax > ay && ax > az ? 0 : ay > az ? 1 : 2;
    for (let k = 0; k < 3; k++) {
      const i = index[t + k]!;
      const key = i * 3 + axis;
      let id = known.get(key);
      if (id === undefined) {
        known.set(key, (id = from.length));
        from.push(i);
        const [x, y, z] = [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!];
        const [a, b, c] = [normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!];
        const [u, v] = axis === 0 ? [z, y] : axis === 1 ? [x, z] : [x, y];
        vertices.push(x + a * lift, y + b * lift, z + c * lift, a, b, c, u / repeat, v / repeat);
      }
      indices.push(id);
    }
  }
  return {
    mesh: { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) },
    from: Uint32Array.from(from),
  };
}
