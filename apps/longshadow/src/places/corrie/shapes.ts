/** Round things of the wood: trunks, boughs, discs and leaves, all into one `Stock` at a time. */
import { add, cross, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Luck } from "../kit/props-wood";
import type { Stock } from "../kit/stock";

export const TAU = Math.PI * 2;

/** Compass degrees: 0 north (-z), 90 east. */
export function compass(az: number, out: number, y = 0): V3 {
  const a = (az * Math.PI) / 180;
  return [Math.sin(a) * out, y, -Math.cos(a) * out];
}

/** Height and radius. An outer face from the top down, an inner one from the bottom up. */
export type Profile = readonly (readonly [y: number, r: number])[];

/**
 * A profile turned round the vertical through the origin, between two compass bearings. `bumps`: how much the radius
 * wavers, so that nothing looks turned on a lathe.
 */
export function revolve(
  stock: Stock,
  profile: Profile,
  from: number,
  to: number,
  bumps = 0.035,
  metres = 2,
): void {
  const parts = Math.max(1, Math.ceil((to - from) / 9));
  const rows = profile.map(([y, r]) =>
    Array.from({ length: parts + 1 }, (_, i): V3 => {
      const az = from + ((to - from) * i) / parts;
      const a = (az * Math.PI) / 180;
      const wave = 1.02 + bumps * (Math.sin(5 * a + y * 0.7) + 0.6 * Math.sin(11 * a - y * 1.3));
      return compass(az, r * wave, y);
    }),
  );
  const round = (profile[0]![1] * (to - from) * Math.PI) / 180 / metres;
  stock.grid(rows, (row, i) => [(i / parts) * round, profile[row]![0] / metres]);
}

/** A round limb along a path, closed at both ends. `flat` squashes it from above. */
export function tube(
  stock: Stock,
  path: readonly V3[],
  radius: (t: number) => number,
  sides = 8,
  flat = 1,
): void {
  const along = sub(path.at(-1)!, path[0]!);
  const ref: V3 = Math.abs(unit(along)[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const rows = path.map((p, n): V3[] => {
    const t = unit(sub(path[Math.min(n + 1, path.length - 1)]!, path[Math.max(n - 1, 0)]!));
    const u = unit(cross(ref, t));
    const v = cross(t, u);
    const r = radius(n / (path.length - 1));
    return Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = ((i % sides) / sides) * TAU;
      const out = add(scale(u, Math.cos(a) * r), scale(v, Math.sin(a) * r));
      return add(p, [out[0], out[1] * flat, out[2]]);
    });
  });
  const long = Math.hypot(...along);
  stock.grid(rows, (row, i) => [(i / sides) * 2, ((row / path.length) * long) / 1.5]);
  for (const [row, turn] of [
    [rows[0]!, true],
    [rows.at(-1)!, false],
  ] as const) {
    const ring = row.slice(0, sides);
    const points = turn ? ring.toReversed() : ring;
    stock.face(
      points,
      points.map((p) => [p[0] + p[1], p[2] + p[1]] as const),
    );
  }
}

/** Points from a to b that sag or wander. */
export function bend(a: V3, b: V3, parts: number, sag: number, luck: Luck, wander = 0): V3[] {
  return Array.from({ length: parts + 1 }, (_, i): V3 => {
    const t = i / parts;
    const w = i > 0 && i < parts ? wander : 0;
    return [
      a[0] + (b[0] - a[0]) * t + (luck() - 0.5) * w,
      a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) + (luck() - 0.5) * w,
      a[2] + (b[2] - a[2]) * t + (luck() - 0.5) * w,
    ];
  });
}

/** A flat diamond that is seen from both sides. */
export function card(stock: Stock, at: V3, long: V3, wide: V3): void {
  const points = [sub(at, long), add(at, wide), add(at, long), sub(at, wide)];
  const uvs = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;
  stock.face(points, uvs);
  stock.face(points.toReversed(), uvs);
}

/** A lumpy ball. */
export function blob(stock: Stock, at: V3, r: V3, luck: Luck, around = 9, up = 6): void {
  const lumps = Array.from({ length: (up + 1) * around }, () => 0.78 + 0.44 * luck());
  const rows = Array.from({ length: up + 1 }, (_row, j) => {
    const b = Math.PI / 2 - (j / up) * Math.PI;
    return Array.from({ length: around + 1 }, (_, i): V3 => {
      const a = ((i % around) / around) * TAU;
      const k = j === 0 || j === up ? 1 : lumps[j * around + (i % around)]!;
      return [
        at[0] + Math.sin(a) * Math.cos(b) * r[0] * k,
        at[1] + Math.sin(b) * r[1] * k,
        at[2] - Math.cos(a) * Math.cos(b) * r[2] * k,
      ];
    });
  });
  stock.grid(rows, (j, i) => [i / around, j / up]);
}

/** A head of foliage: a dark heart and leaves standing out of it. */
export function foliage(
  heart: Stock,
  leaves: Stock,
  at: V3,
  r: number,
  many: number,
  luck: Luck,
  core = 0.68,
  blade = 1,
): void {
  blob(heart, at, [r * core, r * core * 0.68, r * core], luck, 8, 5);
  for (let i = 0; i < many; i++) {
    const a = luck() * TAU;
    const y = luck() * 2 - 1;
    const flat = Math.sqrt(1 - y * y);
    const out: V3 = [Math.sin(a) * flat, y * 0.7, Math.cos(a) * flat];
    const p = add(at, scale(out, r * (0.7 + 0.35 * luck())));
    const b = luck() * TAU;
    const long = scale([Math.cos(b), (luck() - 0.5) * 0.8, Math.sin(b)], 0.55 * blade);
    card(leaves, p, long, scale(unit(cross(long, [out[0], 1.4, out[2]])), 0.3 * blade));
  }
}
