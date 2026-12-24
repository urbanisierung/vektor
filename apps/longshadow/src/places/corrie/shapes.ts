/** Round things of the wood: trunks, boughs, discs and leaves, all into one `Stock` at a time. */
import { add, cross, dot, scale, sub, unit, type V3 } from "@vektor/shell";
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

/** Smooth waves over bearing (degrees, whole turns) and height, about -1..1: the edge of moss, of bleached bark. */
export function noise(az: number, y: number): number {
  const a = (az * Math.PI) / 180;
  return (
    0.45 * Math.sin(3 * a + 1.3 * y + 2 * Math.sin(0.7 * y + 5 * a)) +
    0.35 * Math.sin(11 * a - 2.3 * y + 1.5 * Math.sin(1.9 * y + 7 * a)) +
    0.2 * Math.sin(29 * a + 6.1 * y + Math.sin(4.3 * y - 17 * a))
  );
}

/** `from` to `to` in `parts` steps. */
export const steps = (from: number, to: number, parts: number): number[] =>
  Array.from({ length: parts + 1 }, (_, i) => from + ((to - from) * i) / parts);

type Uv = readonly [number, number];
interface Corner {
  u: number;
  v: number;
  keep: number;
}

/**
 * A surface `at(u, v)` over a grid, facing cross(dp/dv, dp/du); a list that runs backwards turns it round. Only where `keep` is above 0 is there anything:
 * the edge runs smoothly through the cells, so that moss and bark meet in ragged lines and not in squares.
 */
export function patch(
  stock: Stock,
  at: (u: number, v: number) => V3,
  us: readonly number[],
  vs: readonly number[],
  uv: (u: number, v: number) => Uv,
  keep: (u: number, v: number) => number = () => 1,
): void {
  const vertices: number[] = [];
  const indices: number[] = [];
  const facing = Math.sign((us.at(-1)! - us[0]!) * (vs.at(-1)! - vs[0]!));
  const put = ({ u, v }: Corner): void => {
    const e = 0.05;
    const up = sub(at(u, v + e), at(u, v - e));
    const n = scale(unit(cross(up, sub(at(u + e, v), at(u - e, v)))), facing);
    indices.push(vertices.length / 8);
    vertices.push(...at(u, v), ...n, ...uv(u, v));
  };
  const corner = (u: number, v: number): Corner => ({ u, v, keep: keep(u, v) });
  for (let j = 1; j < vs.length; j++)
    for (let i = 1; i < us.length; i++) {
      const a = corner(us[i - 1]!, vs[j - 1]!);
      const b = corner(us[i]!, vs[j - 1]!);
      const c = corner(us[i]!, vs[j]!);
      const d = corner(us[i - 1]!, vs[j]!);
      for (const triangle of [
        [a, b, c],
        [a, c, d],
      ]) {
        const inside: Corner[] = [];
        for (const [k, p] of triangle.entries()) {
          const q = triangle[(k + 1) % 3]!;
          if (p.keep > 0) inside.push(p);
          if (p.keep > 0 !== q.keep > 0) {
            const t = p.keep / (p.keep - q.keep);
            inside.push({ u: p.u + (q.u - p.u) * t, v: p.v + (q.v - p.v) * t, keep: 0 });
          }
        }
        for (let k = 2; k < inside.length; k++) {
          put(inside[0]!);
          put(inside[k]!);
          put(inside[k - 1]!);
        }
      }
    }
  stock.mesh({ vertices: new Float32Array(vertices), indices: new Uint32Array(indices) });
}

/** One triangle that is lit as if it looked along `n`, seen from the side that `seen` points to. */
export function flake(stock: Stock, a: V3, b: V3, c: V3, n: V3, seen: V3): void {
  const turned = dot(cross(sub(b, a), sub(c, a)), seen) < 0;
  stock.mesh({
    vertices: new Float32Array([...a, ...n, 0, 0, ...b, ...n, 1, 0, ...c, ...n, 0.5, 1]),
    indices: new Uint32Array(turned ? [0, 2, 1] : [0, 1, 2]),
  });
}

/** How far a spray hangs. */
const DROOP = 0.45;

export interface Spray {
  /** Where its twig ends, and the way it grows out. */
  at: V3;
  out: V3;
  radius: number;
  leaves: number;
  /** Middle of the crown: the light on a leaf comes from away from it. */
  heart: V3;
  /** A spray above the watcher shows its leaves downwards; one that is looked at from above, either way. */
  high: boolean;
}

/**
 * A flat layer of beech: a twig with side twigs, and leaves of a hand's length along them, each one a triangle.
 * Between them is sky.
 */
export function spray(
  twig: Stock,
  leaf: Stock,
  { at, out, radius, leaves, heart, high }: Spray,
  luck: Luck,
): void {
  const ahead = unit([out[0], 0, out[2]]);
  const side: V3 = [-ahead[2], 0, ahead[0]];
  const spine = (a: number): V3 => [
    at[0] + ahead[0] * a * radius,
    at[1] - DROOP * radius * Math.max(0, a) ** 2 * 0.6,
    at[2] + ahead[2] * a * radius,
  ];
  tube(twig, [spine(-1.1), spine(0), spine(0.8)], (t) => 0.06 - 0.05 * t, 3);
  // Side twigs; the leaves sit along them, so that the spray has a ragged, fingered edge.
  const forks = steps(-0.7, 0.75, 6).map((a, i): [V3, V3] => {
    const reach = radius * (0.95 - 0.55 * Math.abs(a)) * (0.7 + 0.5 * luck());
    const turn = (i % 2 === 0 ? 1 : -1) * reach;
    const from = spine(a);
    const to: V3 = add(spine(a + 0.35), [side[0] * turn, (luck() - 0.6) * 0.5, side[2] * turn]);
    return [from, to];
  });
  const away = unit(sub(at, heart));
  for (let i = 0; i < leaves; i++) {
    const [from, to] = forks[i % forks.length]!;
    const t = Math.sqrt(luck());
    const p: V3 = [
      from[0] + (to[0] - from[0]) * t + (luck() - 0.5) * 0.42,
      from[1] + (to[1] - from[1]) * t + (luck() - 0.5) * 0.24,
      from[2] + (to[2] - from[2]) * t + (luck() - 0.5) * 0.42,
    ];
    // Tilted every way, so that the spray does not vanish when it is seen edge on.
    const tilt = unit([
      (luck() - 0.5) * 1.6 + away[0] * 0.5,
      -1,
      (luck() - 0.5) * 1.6 + away[2] * 0.5,
    ]);
    const b = luck() * TAU;
    const size = 0.8 + 0.4 * luck();
    const flat = unit(cross(tilt, [Math.cos(b), 0, Math.sin(b)]));
    const long = scale(flat, 0.15 * size);
    const wide = scale(unit(cross(tilt, flat)), 0.12 * size);
    const n = unit([
      away[0] + (luck() - 0.5) * 0.7,
      away[1] + 0.8 + (luck() - 0.5) * 0.7,
      away[2] + (luck() - 0.5) * 0.7,
    ]);
    const seen: V3 = high || luck() < 0.5 ? tilt : scale(tilt, -1);
    flake(leaf, sub(p, add(long, wide)), add(p, sub(wide, long)), add(p, long), n, seen);
  }
}
