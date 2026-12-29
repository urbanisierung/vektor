/** Bare rock by the sea: faceted walls that come up from below the water to a top of any height. */
import type { V3 } from "@vektor/shell";
import { noise } from "../dolomites/rock";
import type { Kit, Level } from "../kit/model";
import { area, type P2, type Shape } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";

export interface Crag {
  /** Seen from above, any way round. */
  outline: readonly P2[];
  /** Metres: deep below ground or water. */
  foot: number;
  /** Height of the rim of the top. */
  top: number | ((x: number, z: number) => number);
  /** Height in the middle. Default: the mean of the rim. */
  peak?: number;
  stuff: StuffName;
  /** What grows on top. */
  cap?: StuffName;
  seed: number;
  columns?: number;
  beds?: number;
  /** Metres that the wall goes in and out. */
  rough?: number;
  /** 0..1: how much narrower the rock is at the top than at the foot. */
  lean?: number;
  /** No box to fly into. */
  loose?: boolean;
}

/** `n` points the same way apart along the outline, seen from above clockwise on the map. */
function ring(outline: readonly P2[], n: number): P2[] {
  const o = area(outline) > 0 ? outline : outline.toReversed();
  const long = o.map((a, i) => {
    const b = o[(i + 1) % o.length]!;
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  });
  const all = long.reduce((sum, l) => sum + l, 0);
  return Array.from({ length: n }, (_, k): P2 => {
    let left = (k / n) * all;
    let i = 0;
    while (left > long[i]! && i < o.length - 1) left -= long[i++]!;
    const [a, b] = [o[i]!, o[(i + 1) % o.length]!];
    const t = left / (long[i] || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

export function crag(kit: Kit, c: Crag): void {
  const { columns = 32, beds = 4 } = c;
  draw(kit, c, "near", columns, beds);
  draw(kit, c, "far", Math.max(7, Math.round(columns / 5)), 1);
  if (c.loose) return;
  const xs = c.outline.map((p) => p[0]);
  const zs = c.outline.map((p) => p[1]);
  const [w, d] = [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)];
  const x = (Math.max(...xs) + Math.min(...xs)) / 2;
  const z = (Math.max(...zs) + Math.min(...zs)) / 2;
  const high = typeof c.top === "number" ? c.top : c.top(x, z);
  kit.solid([x, c.foot, z], [x, high, z], w * 0.6, d * 0.6);
}

function draw(kit: Kit, c: Crag, level: Level, n: number, beds: number): void {
  const { foot, seed, rough = 3, lean = 0.2 } = c;
  const points = ring(c.outline, n);
  const cx = points.reduce((s, p) => s + p[0], 0) / n;
  const cz = points.reduce((s, p) => s + p[1], 0) / n;
  const topAt = typeof c.top === "number" ? () => c.top as number : c.top;
  const rows = Array.from({ length: beds + 1 }, (_, k) => {
    const f = k / beds;
    return points.map(([x, z], i): V3 => {
      const [dx, dz] = [x - cx, z - cz];
      const r = Math.hypot(dx, dz) || 1;
      const jolt =
        rough *
        (noise((i * 14) / n, k * 1.7, seed, 14) + 0.6 * noise((i * 31) / n, k, seed + 1, 31));
      const s = Math.max(0.15, 1 - lean * f ** 1.6 + (level === "near" ? jolt / r : 0));
      const top =
        topAt(x, z) + (level === "near" ? rough * noise((i * 9) / n, 0.5, seed + 2, 9) : 0);
      const lift = k > 0 && k < beds ? (0.3 * noise((i * 11) / n, k, seed + 3, 11)) / beds : 0;
      return [cx + dx * s, foot + (top - foot) * Math.min(1, f + lift), cz + dz * s];
    });
  });
  const shape = kit[level](c.stuff);
  for (let k = 0; k < beds; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [a, b, d, e] = [rows[k]![i]!, rows[k]![j]!, rows[k + 1]![j]!, rows[k + 1]![i]!];
      const out: V3 = [(a[0] + b[0]) / 2 - cx, 0.1, (a[2] + b[2]) / 2 - cz];
      tri(shape, a, b, d, out);
      tri(shape, a, d, e, out);
    }
  const rim = rows[beds]!;
  const peak: V3 = [cx, c.peak ?? rim.reduce((s, p) => s + p[1], 0) / n, cz];
  const lid = kit[level](c.cap ?? c.stuff);
  for (let i = 0; i < n; i++) tri(lid, rim[i]!, rim[(i + 1) % n]!, peak, [0, 1, 0]);
}

const tri = (s: Shape, a: V3, b: V3, c: V3, out: V3): void => s.facing([a, b, c], out);
