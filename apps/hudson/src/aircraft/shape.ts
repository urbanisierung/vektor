/** Curved sheet metal: surfaces sampled into meshes and cut along smooth lines. Only while loading. */
import type { MeshData } from "@vektor/engine";
import { add, cross, dot, type Mesher, scale, sub, unit, type V3 } from "@vektor/shell";

/** A point for two parameters. */
export type Surface = (s: number, t: number) => V3;
/** Metres (or nearly) to a line on the surface: kept where it is positive. */
export type Cut = (p: V3) => number;

/** `count + 1` numbers from `a` to `b`. */
export const steps = (a: number, b: number, count: number): number[] =>
  Array.from({ length: count + 1 }, (_, i) => a + ((b - a) * i) / count);

/** Goes smoothly through `rows` of [at, ...values], which rise in `at`: monotone where they are, no overshoot. */
export function curve(rows: readonly (readonly number[])[]): (at: number) => number[] {
  const n = rows.length;
  const slope = (i: number, c: number): number => {
    if (i <= 0 || i >= n - 1) {
      const [a, b] = i <= 0 ? [rows[0]!, rows[1]!] : [rows[n - 2]!, rows[n - 1]!];
      return (b[c]! - a[c]!) / (b[0]! - a[0]!);
    }
    const [a, b, d] = [rows[i - 1]!, rows[i]!, rows[i + 1]!];
    const m = (b[c]! - a[c]!) / (b[0]! - a[0]!);
    const k = (d[c]! - b[c]!) / (d[0]! - b[0]!);
    return m * k <= 0 ? 0 : (2 * m * k) / (m + k);
  };
  return (at) => {
    let i = 0;
    while (i < n - 2 && at > rows[i + 1]![0]!) i++;
    const [a, b] = [rows[i]!, rows[i + 1]!];
    const w = b[0]! - a[0]!;
    const x = Math.min(1, Math.max(0, (at - a[0]!) / w));
    return a.slice(1).map((from, k) => {
      const c = k + 1;
      const h = x * x * (3 - 2 * x);
      const bump = x * (1 - x) * (1 - x) * w * slope(i, c) - x * x * (1 - x) * w * slope(i + 1, c);
      return from + (b[c]! - from) * h + bump;
    });
  };
}

/** To a polygon in a plane with corners rounded by `round`; negative inside. Either winding. */
export function polygon(
  points: readonly (readonly [number, number])[],
  round = 0,
): (x: number, y: number) => number {
  // Drawn in by `round` first, so that rounding ends at the lines given.
  const n = points.length;
  let area = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % n]!;
    area += p[0] * q[1] - q[0] * p[1];
  });
  const s = Math.sign(area);
  const inner = points.map((p, i): readonly [number, number] => {
    const a = points[(i + n - 1) % n]!;
    const b = points[(i + 1) % n]!;
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const na = [(-(p[1] - a[1]) / la) * s, ((p[0] - a[0]) / la) * s] as const;
    const nb = [(-(b[1] - p[1]) / lb) * s, ((b[0] - p[0]) / lb) * s] as const;
    const k = round / (1 + na[0] * nb[0] + na[1] * nb[1]);
    return [p[0] + (na[0] + nb[0]) * k, p[1] + (na[1] + nb[1]) * k];
  });
  return (x, y) => {
    let best = Infinity;
    let inside = false;
    for (let i = 0; i < n; i++) {
      const a = inner[i]!;
      const b = inner[(i + 1) % n]!;
      const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
      const [px, py] = [x - a[0], y - a[1]];
      const t = Math.min(1, Math.max(0, (px * ex + py * ey) / (ex * ex + ey * ey)));
      best = Math.min(best, Math.hypot(px - ex * t, py - ey * t));
      if (a[1] > y !== b[1] > y && x < (ex * (y - a[1])) / ey + a[0]) inside = !inside;
    }
    return (inside ? -best : best) - round;
  };
}

/** Inverts a cut: keeps what it took away. */
export const within =
  (cut: Cut): Cut =>
  (p) =>
    -cut(p);
/** Moves a cut's line outwards by `by` metres: `kept(beyond(window, 0.02))` leaves a rim free. */
export const beyond =
  (cut: Cut, by: number): Cut =>
  (p) =>
    cut(p) - by;

export interface PatchOptions {
  /** Default: metres along both parameters, measured on the surface's first row and column. */
  uv?: (s: number, t: number, p: V3) => readonly [number, number];
  /** Every one must be positive. */
  keep?: readonly Cut[];
  /** Metres along the normal. */
  offset?: number;
  /** Faces the other way: linings, the inner side of glass. */
  inward?: boolean;
}

interface Corner {
  p: V3;
  n: V3;
  uv: readonly [number, number];
}

/** Collects smooth patches, with normals from the surface itself, and hard-edged things from a Mesher. */
export class Skin {
  private readonly vertices: number[] = [];
  private readonly indices: number[] = [];

  get triangles(): number {
    return this.indices.length / 3;
  }

  /** `surface` over a net of parameters. Its front is where cross(d/ds, d/dt) points. */
  patch(
    surface: Surface,
    ss: readonly number[],
    ts: readonly number[],
    options: PatchOptions = {},
  ): this {
    const { keep = [], offset = 0, inward = false } = options;
    const uv = options.uv ?? measured(surface, ss, ts);
    const at = (s: number, t: number): Corner => {
      const n = normal(surface, s, t, ss, ts);
      const p = surface(s, t);
      return {
        p: offset ? add(p, scale(n, offset)) : p,
        n: inward ? scale(n, -1) : n,
        uv: uv(s, t, p),
      };
    };
    const net = ss.map((s) => ts.map((t) => at(s, t)));
    const ids = new Map<Corner, number>();
    for (let i = 1; i < ss.length; i++)
      for (let k = 1; k < ts.length; k++) {
        const [a, b, c, d] = [net[i - 1]![k - 1]!, net[i]![k - 1]!, net[i]![k]!, net[i - 1]![k]!];
        for (const three of [
          [a, b, c],
          [a, c, d],
        ]) {
          let poly: Corner[] = inward ? three.toReversed() : three;
          for (const cut of keep) poly = clip(poly, cut);
          for (let j = 2; j < poly.length; j++) this.put([poly[0]!, poly[j - 1]!, poly[j]!], ids);
        }
      }
    return this;
  }

  /** Boxes, pipes and prisms. UVs are planar metres. `crease`: see Mesher.build. */
  add(mesher: Mesher, crease = 35): this {
    const { vertices, indices } = mesher.build(crease);
    const first = this.vertices.length / 8;
    for (const v of vertices) this.vertices.push(v);
    for (const i of indices) this.indices.push(first + i);
    return this;
  }

  /** Another skin moved by `move`; `turn` maps directions. Mirrored ones keep their fronts. */
  append(other: Skin, move: (p: V3) => V3, turn: (n: V3) => V3 = (n) => n): this {
    const first = this.vertices.length / 8;
    const { vertices: from } = other;
    for (let o = 0; o < from.length; o += 8) {
      const p = move([from[o]!, from[o + 1]!, from[o + 2]!]);
      const n = turn([from[o + 3]!, from[o + 4]!, from[o + 5]!]);
      this.vertices.push(...p, ...n, from[o + 6]!, from[o + 7]!);
    }
    const flip = dot(cross(turn([1, 0, 0]), turn([0, 1, 0])), turn([0, 0, 1])) < 0;
    for (let i = 0; i < other.indices.length; i += 3) {
      const [a, b, c] = [other.indices[i]!, other.indices[i + 1]!, other.indices[i + 2]!];
      this.indices.push(first + a, first + (flip ? c : b), first + (flip ? b : c));
    }
    return this;
  }

  /** Adds this skin's image in the plane x = 0. */
  mirrored(): this {
    const copy = new Skin().append(this, (p) => p);
    return this.append(
      copy,
      ([x, y, z]) => [-x, y, z],
      ([x, y, z]) => [-x, y, z],
    );
  }

  build(): MeshData {
    return { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) };
  }

  private put(three: readonly Corner[], ids: Map<Corner, number>): void {
    const [a, b, c] = three as [Corner, Corner, Corner];
    const n = cross(sub(b.p, a.p), sub(c.p, a.p));
    if (dot(n, n) < 1e-16) return;
    for (const corner of three) {
      let id = ids.get(corner);
      if (id === undefined) {
        id = this.vertices.length / 8;
        ids.set(corner, id);
        this.vertices.push(...corner.p, ...corner.n, ...corner.uv);
      }
      this.indices.push(id);
    }
  }
}

/** The part of a polygon where `cut` is positive. */
function clip(poly: readonly Corner[], cut: Cut): Corner[] {
  const d = poly.map(({ p }) => cut(p));
  if (d.every((v) => v >= 0)) return [...poly];
  const out: Corner[] = [];
  poly.forEach((a, i) => {
    const j = (i + 1) % poly.length;
    const b = poly[j]!;
    const [da, db] = [d[i]!, d[j]!];
    if (da >= 0) out.push(a);
    if (da >= 0 === db >= 0) return;
    // The line may bend between the two: halve, do not just divide.
    let [low, high] = [0, 1];
    for (let k = 0; k < 12; k++) {
      const m = (low + high) / 2;
      const at = cut(add(a.p, scale(sub(b.p, a.p), m)));
      if (at >= 0 === da >= 0) low = m;
      else high = m;
    }
    const m = (low + high) / 2;
    const mix = (x: number, y: number): number => x + (y - x) * m;
    out.push({
      p: [mix(a.p[0], b.p[0]), mix(a.p[1], b.p[1]), mix(a.p[2], b.p[2])],
      n: unit([mix(a.n[0], b.n[0]), mix(a.n[1], b.n[1]), mix(a.n[2], b.n[2])]),
      uv: [mix(a.uv[0], b.uv[0]), mix(a.uv[1], b.uv[1])],
    });
  });
  return out;
}

const across = (values: readonly number[]): number =>
  Math.abs(values[values.length - 1]! - values[0]!) * 1e-4;

function normal(
  surface: Surface,
  s: number,
  t: number,
  ss: readonly number[],
  ts: readonly number[],
): V3 {
  const order = Math.sign((ss.at(-1)! - ss[0]!) * (ts.at(-1)! - ts[0]!));
  const kept = (v: number, values: readonly number[]): number => {
    const [a, b] = [values[0]!, values.at(-1)!];
    return Math.min(Math.max(a, b), Math.max(Math.min(a, b), v));
  };
  // At a pole one direction has no length: ask a little beside it. Never beyond the ends, where a section may fold back.
  for (const aside of [0, 20, -20]) {
    const [ds, dt] = [across(ss), across(ts)];
    const [a, b] = [kept(s + aside * ds, ss), kept(t + aside * dt, ts)];
    const es = sub(surface(kept(a + ds, ss), b), surface(kept(a - ds, ss), b));
    const et = sub(surface(a, kept(b + dt, ts)), surface(a, kept(b - dt, ts)));
    const n = cross(es, et);
    if (dot(n, n) > 1e-22) return unit(scale(n, order));
  }
  return [0, 1, 0];
}

const run = (values: readonly number[], point: (v: number) => V3): Map<number, number> => {
  const out = new Map<number, number>();
  let sum = 0;
  values.forEach((v, i) => {
    if (i > 0) sum += Math.hypot(...sub(point(v), point(values[i - 1]!)));
    out.set(v, sum);
  });
  return out;
};

/** Metres along the net's middle row and column. */
function measured(surface: Surface, ss: readonly number[], ts: readonly number[]) {
  const u = run(ss, (s) => surface(s, ts[ts.length >> 1]!));
  const v = run(ts, (t) => surface(ss[ss.length >> 1]!, t));
  return (s: number, t: number): readonly [number, number] => [u.get(s)!, v.get(t)!];
}

/**
 * Outline of a wing's section, chord 1, nose at 0: from the trailing edge over the top to the nose and back below.
 * `t` 0..1, nose at 0.5. A NACA four-digit section of this thickness and camber (at 40 %).
 */
export function airfoil(t: number, thickness: number, camber: number): readonly [number, number] {
  const a = Math.abs(1 - 2 * t);
  const x = (1 - Math.cos(a * Math.PI)) / 2;
  const half =
    5 *
    thickness *
    (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const p = 0.4;
  const line =
    x < p
      ? (camber / p ** 2) * (2 * p * x - x * x)
      : (camber / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x);
  return [x, line + (t < 0.5 ? half : -half)];
}
