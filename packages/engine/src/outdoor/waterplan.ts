/** Where water lies on the ground. Pure, so that it can be tested. */
import { type MeshData, type Terrain, VERTEX_FLOATS } from "../api";

type Grid = Pick<Terrain, "side" | "spacing" | "min" | "heights">;
/** Ground higher than this above the water is dry. */
const SHORE = 1.5;

/** Per sample: metres of water over the ground, negative just above the shore, `dry` elsewhere. */
export function flood(
  { side, spacing, min, heights }: Grid,
  meshes: readonly MeshData[],
  dry: number,
): Float32Array<ArrayBuffer> {
  const levels = new Float32Array(side * side).fill(-Infinity);
  for (const { vertices: v, indices } of meshes) {
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => indices[t + k]! * VERTEX_FLOATS) as [
        number,
        number,
        number,
      ];
      const [ax, ay, az] = [v[a]!, v[a + 1]!, v[a + 2]!];
      const [bx, by, bz] = [v[b]! - ax, v[b + 1]! - ay, v[b + 2]! - az];
      const [cx, cy, cz] = [v[c]! - ax, v[c + 1]! - ay, v[c + 2]! - az];
      const area = bx * cz - bz * cx;
      if (Math.abs(area) < 1e-6) continue;
      const cell = (value: number, axis: 0 | 1, round: (x: number) => number): number =>
        Math.min(Math.max(round((value - min[axis]) / spacing), 0), side - 1);
      const [x0, x1] = [Math.min(0, bx, cx) + ax, Math.max(0, bx, cx) + ax];
      const [z0, z1] = [Math.min(0, bz, cz) + az, Math.max(0, bz, cz) + az];
      for (let j = cell(z0, 1, Math.ceil); j <= cell(z1, 1, Math.floor); j++) {
        const pz = min[1] + j * spacing - az;
        for (let i = cell(x0, 0, Math.ceil); i <= cell(x1, 0, Math.floor); i++) {
          const px = min[0] + i * spacing - ax;
          const u = (px * cz - pz * cx) / area;
          const w = (bx * pz - bz * px) / area;
          if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
          const at = j * side + i;
          levels[at] = Math.max(levels[at]!, ay + by * u + cy * w);
        }
      }
    }
  }
  const depth = new Float32Array(side * side).fill(dry);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const at = j * side + i;
      let level = levels[at]!;
      if (level === -Infinity) {
        if (i > 0) level = Math.max(level, levels[at - 1]!);
        if (i < side - 1) level = Math.max(level, levels[at + 1]!);
        if (j > 0) level = Math.max(level, levels[at - side]!);
        if (j < side - 1) level = Math.max(level, levels[at + side]!);
        if (level === -Infinity) continue;
      }
      const over = level - heights[at]!;
      if (over > -SHORE) depth[at] = over;
    }
  }
  return depth;
}

/** Height of the water's surface over a place under water, null where there is none. */
export function surfaceAt(
  { side, spacing, min, heights }: Grid,
  depth: Float32Array,
  x: number,
  z: number,
): number | null {
  const i = Math.round((x - min[0]) / spacing);
  const j = Math.round((z - min[1]) / spacing);
  if (i < 0 || j < 0 || i >= side || j >= side) return null;
  const at = j * side + i;
  return depth[at]! > 0 ? heights[at]! + depth[at]! : null;
}

/** Per mesh and vertex the index of another mesh with a vertex at the same place, or its own index. */
export function neighbours(meshes: readonly MeshData[]): Float32Array[] {
  const places = new Map<string, number>();
  const all = meshes.map(({ vertices }, i) =>
    new Float32Array(vertices.length / VERTEX_FLOATS).fill(i),
  );
  meshes.forEach(({ vertices: v }, i) => {
    for (let o = 0, n = 0; o < v.length; o += VERTEX_FLOATS, n++) {
      const key = `${v[o]},${v[o + 1]},${v[o + 2]}`;
      const met = places.get(key);
      if (met === undefined) {
        places.set(key, i * 2 ** 24 + n);
        continue;
      }
      const other = Math.floor(met / 2 ** 24);
      if (other === i) continue;
      all[i]![n] = other;
      all[other]![met % 2 ** 24] = i;
    }
  });
  return all;
}

/** Per vertex of a fall: 0 on its sides, 1 elsewhere. */
export function rims({ vertices: v, indices }: MeshData): Float32Array {
  const edges = new Map<number, [number, number, number]>();
  const count = v.length / VERTEX_FLOATS;
  for (let t = 0; t < indices.length; t++) {
    const a = indices[t]!;
    const b = indices[t - (t % 3) + ((t + 1) % 3)]!;
    const key = Math.min(a, b) * count + Math.max(a, b);
    const edge = edges.get(key);
    if (edge) edge[2]++;
    else edges.set(key, [a, b, 1]);
  }
  const out = new Float32Array(count).fill(1);
  for (const [a, b, uses] of edges.values()) {
    if (uses !== 1) continue;
    const [o, p] = [a * VERTEX_FLOATS, b * VERTEX_FLOATS];
    const e = [0, 1, 2].map((c) => v[p + c]! - v[o + c]!) as [number, number, number];
    const flow = [v[o + 6]!, v[o + 7]!] as const;
    // The lip and the foot run across the flow.
    const across = Math.abs(e[2] * flow[0] - e[0] * flow[1]) / (Math.hypot(...flow) || 1);
    if (across < 0.7 * Math.hypot(...e)) out[a] = out[b] = 0;
  }
  return out;
}

export interface FallFoot {
  at: [number, number, number];
  half: number;
  drop: number;
  /** Unit, x and z: where it is thrown to. */
  out: [number, number];
}
/** The middle of a fall's lowest row. */
export function footOf({ vertices: v }: MeshData): FallFoot {
  let low = Infinity;
  let high = -Infinity;
  for (let o = 0; o < v.length; o += VERTEX_FLOATS) {
    low = Math.min(low, v[o + 1]!);
    high = Math.max(high, v[o + 1]!);
  }
  const at: [number, number, number] = [0, low, 0];
  const row: number[] = [];
  for (let o = 0; o < v.length; o += VERTEX_FLOATS) if (v[o + 1]! < low + 0.01) row.push(o);
  for (const o of row) {
    at[0] += v[o]! / row.length;
    at[2] += v[o + 2]! / row.length;
  }
  const half = Math.max(...row.map((o) => Math.hypot(v[o]! - at[0], v[o + 2]! - at[2])));
  const [x, z] = [v[row[0]! + 6]!, v[row[0]! + 7]!];
  const length = Math.hypot(x, z) || 1;
  return { at, half, drop: high - low, out: [x / length, z / length] };
}
