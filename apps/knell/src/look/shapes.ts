/** Shapes that the city and those who live in it are put together from. */
import type { Mesher, V3 } from "@vektor/shell";

export type P2 = readonly [number, number];
export const TAU = Math.PI * 2;

/** Half the height of a pointed arch at `t` across, -1 to 1: 0 at its feet, 1 at its top. */
export const pointed = (t: number): number => {
  const x = Math.min(1, Math.abs(t));
  // Two arcs of 1.25 times the width.
  const r = 1.25;
  return Math.sqrt(Math.max(0, r * r - (x + r - 1) ** 2)) / Math.sqrt(r * r - (r - 1) ** 2);
};

/** Profile of a bell, foot first, [height, radius], 1 high and about 1 wide at the lip. */
export const BELL: readonly P2[] = [
  [0, 0.44], [0, 0.5], [0.035, 0.505], [0.09, 0.475], [0.16, 0.425], [0.27, 0.37], [0.42, 0.325], [0.58, 0.295], [0.72, 0.275], [0.8, 0.255], [0.85, 0.22], [0.88, 0.15], [0.89, 0],
]; // prettier-ignore
/** The same inside. */
const HOLLOW: readonly P2[] = [
  [0.005, 0.44], [0.1, 0.4], [0.25, 0.33], [0.5, 0.27], [0.74, 0.24], [0.82, 0.12], [0.83, 0],
]; // prettier-ignore

/** Any of the lathed things, tipped: `turn` maps from its own space. */
export function lathe(
  m: Mesher,
  profile: readonly P2[],
  segments: number,
  put: (p: V3) => V3,
  size = 1,
  inside = false,
): void {
  const rows = profile.map(([y, r]) =>
    Array.from({ length: segments }, (_, k): V3 => {
      const a = (k / segments) * TAU * (inside ? -1 : 1);
      return put([Math.sin(a) * r * size, y * size, Math.cos(a) * r * size]);
    }),
  );
  m.grid(rows, true);
}
/** A bell with its mouth at `at`, `size` high; `tip` leans it towards +z, `yaw` turns that. */
export function bell(m: Mesher, at: V3, size: number, segments = 24, tip = 0, yaw = 0): void {
  const [s, c, sy, cy] = [Math.sin(tip), Math.cos(tip), Math.sin(yaw), Math.cos(yaw)];
  const put = ([x, y, z]: V3): V3 => {
    const [y1, z1] = [y * c - z * s, y * s + z * c];
    return [at[0] + x * cy + z1 * sy, at[1] + y1, at[2] + z1 * cy - x * sy];
  };
  lathe(m, BELL, segments, put, size);
  lathe(m, HOLLOW, segments, put, size, true);
  // The crown it hangs by, and rings around it.
  for (const a of [0, 1, 2]) {
    const t = (a / 3) * Math.PI;
    const [x, z] = [Math.sin(t) * 0.1, Math.cos(t) * 0.1];
    const path = [[-x, 0.86, -z], [-x, 0.97, -z], [0, 1.02, 0], [x, 0.97, z], [x, 0.86, z]] as const; // prettier-ignore
    m.pipe(
      path.map((p) => put([p[0] * size, p[1] * size, p[2] * size])),
      0.035 * size,
      6,
    );
  }
  for (const [y, r] of [[0.13, 0.452], [0.6, 0.297], [0.68, 0.286]] as const)
    lathe(m, [[y - 0.012, r - 0.01], [y - 0.008, r + 0.012], [y + 0.008, r + 0.012], [y + 0.012, r - 0.01]], segments, put, size); // prettier-ignore
}
/** A strip along a line in space seen from both sides: weed, cloth, chains of flags. */
export function ribbon(m: Mesher, path: readonly V3[], side: (i: number) => V3): void {
  const a = path.map((p, i): V3 => {
    const s = side(i);
    return [p[0] - s[0], p[1] - s[1], p[2] - s[2]];
  });
  const b = path.map((p, i): V3 => {
    const s = side(i);
    return [p[0] + s[0], p[1] + s[1], p[2] + s[2]];
  });
  m.grid([a, b]);
  m.grid([b, a]);
}
/** A rough stone. */
export function rubble(m: Mesher, at: V3, r: number, next: () => number): void {
  const n = 6;
  const rows: V3[][] = [];
  const shape = Array.from({ length: n * 3 }, () => 0.7 + next() * 0.5);
  for (let i = 0; i <= 4; i++) {
    const v = (i / 4) * Math.PI;
    rows.push(
      Array.from({ length: n }, (_, k): V3 => {
        const a = (k / n) * TAU;
        const q = i === 0 || i === 4 ? 0 : r * shape[(i - 1) * n + k]!;
        return [at[0] + Math.sin(a) * q * Math.sin(v), at[1] - Math.cos(v) * r * 0.6, at[2] + Math.cos(a) * q * Math.sin(v)]; // prettier-ignore
      }),
    );
  }
  m.grid(rows, true);
}
