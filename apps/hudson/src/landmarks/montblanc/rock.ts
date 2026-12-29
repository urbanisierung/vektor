/** Needles of granite: upright flakes and chimneys that end at different heights, with old snow where they do. */
import type { V3 } from "@vektor/shell";
import { noise } from "../dolomites/rock";
import type { Kit, Level } from "../kit/model";
import type { P2 } from "../kit/shape";

/** World metres. */
export interface Needle {
  x: number;
  z: number;
  top: number;
  /** Deep in the mountain, and about where it comes out of it. */
  foot: number;
  base: number;
  /** Half its width where it comes out. */
  r: number;
  seed: number;
  /** A ridge: compass direction as x, z, and how many times longer than thick. */
  along?: readonly [number, number, number];
  /** 1 is a cone, below it stays thick for longer. */
  taper?: number;
  /** Metres that the tip stands off the middle. */
  lean?: P2;
  red?: boolean;
  sides?: number;
  rings?: number;
  /** Metres above which snow stays; how much of it, -1..1. */
  snow?: number;
  white?: number;
}

/** One needle into the model at `at`. */
export function needle(kit: Kit, at: V3, n: Needle, level: Level): void {
  const far = level === "far";
  const sides = far ? 8 : (n.sides ?? 22);
  const rings = far ? 7 : (n.rings ?? 26);
  const { seed, top, base, foot, taper = 0.72, white = 0 } = n;
  const [ux, uz, long] = n.along ?? [1, 0, 1];
  const l = Math.hypot(ux, uz);
  const [cx, cz] = [ux / l, uz / l];
  const wall = n.red ? "alpGraniteRed" : "alpGranite";
  const below = 0.18;
  const columns = Array.from({ length: sides }, (_, k) => {
    const turn = (k / sides) * Math.PI * 2;
    const wide = 1 + 0.42 * noise((k / sides) * 7, 0.5, seed, 7) + (k % 2 ? 0.13 : -0.13);
    const ends = 0.3 + 0.65 * Math.abs(noise((k / sides) * 11, 3.5, seed + 3, 11) * 1.6);
    return { turn, wide, ends };
  });
  const row = (i: number): V3[] => {
    const f = i / rings;
    return columns.map(({ turn, wide, ends }, k): V3 => {
      const inside = f < below;
      const t = inside ? 0 : (f - below) / (1 - below);
      const shake = i > 0 && i < rings ? noise(k * 3.1, i * 1.7, seed + 5) : 0;
      const y = inside
        ? foot + (base - foot) * (f / below)
        : base + (top - base) * Math.min(1, t + (shake * 0.3) / (rings * (1 - below)));
      const flake = t > ends ? 0.64 : 1;
      const rough = 1 + 0.16 * noise(k * 2.3, i * 0.9, seed + 7);
      let r = n.r * (inside ? 1.25 - 0.25 * (f / below) : (1 - t) ** taper) * wide * flake * rough;
      r = i === rings ? 0.3 : r + 1.2;
      const [a, b] = [Math.cos(turn) * r, Math.sin(turn) * r];
      // Stretched along the ridge.
      const s = a * cx + b * cz;
      const [dx, dz] = [a + cx * s * (long - 1), b + cz * s * (long - 1)];
      const [lx, lz] = n.lean ?? [0, 0];
      return [n.x + dx + lx * t * t - at[0], y - at[1], n.z + dz + lz * t * t - at[2]];
    });
  };
  const rows = Array.from({ length: rings + 1 }, (_, i) => row(i));
  const snowline = n.snow ?? 3300;
  for (let i = 0; i < rings; i++)
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      const [a, b, c, d] = [rows[i]![k]!, rows[i]![j]!, rows[i + 1]![j]!, rows[i + 1]![k]!];
      const middle = columns[k]!.turn + Math.PI / sides;
      const out: V3 = [Math.cos(middle), 0.2, Math.sin(middle)];
      for (const tri of [
        [a, b, c],
        [a, c, d],
      ] as const) {
        const [p, q, r] = tri;
        const u: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const v: V3 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        const m: V3 = [
          u[1] * v[2] - u[2] * v[1],
          u[2] * v[0] - u[0] * v[2],
          u[0] * v[1] - u[1] * v[0],
        ];
        const up = Math.abs(m[1]) / (Math.hypot(...m) || 1);
        const high = p[1] + at[1] > snowline;
        const chance = noise(k * 1.9, i * 1.3, seed + 11) + white;
        // On ledges, and down the deepest chimneys.
        const chimney = columns[k]!.wide + columns[j]!.wide < 1.62 && chance > -0.1;
        const snowy = high && ((up > 0.42 && chance > -0.35) || chimney || chance > 0.75);
        kit[level](snowy ? "alpSnow" : wall).facing(tri, out);
      }
    }
}

/** A group of needles, near and far, that nothing flies through. */
export function needles(
  kit: Kit,
  at: V3,
  all: readonly Needle[],
  fewer: readonly Needle[] = all,
): void {
  for (const n of all) {
    needle(kit, at, n, "near");
    const slices = [0, 0.3, 0.55, 0.75, 0.9];
    slices.slice(1).forEach((to, i) => {
      const from = slices[i]!;
      const wide = Math.max(4, 1.5 * n.r * (1 - (from + to) / 2) ** (n.taper ?? 0.72));
      const [ux, uz, long] = n.along ?? [1, 0, 1];
      const east = Math.abs(ux) > Math.abs(uz);
      const y = (t: number): number => n.base + (n.top - n.base) * t - at[1];
      kit.solid(
        [n.x - at[0], y(from), n.z - at[2]],
        [n.x - at[0], y(to), n.z - at[2]],
        wide * (east ? long : 1),
        wide * (east ? 1 : long),
      );
    });
  }
  for (const n of fewer) needle(kit, at, n, "far");
}
