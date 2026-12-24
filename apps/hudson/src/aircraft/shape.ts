/** Curved sheet metal: surfaces sampled into meshes and cut along smooth lines. Only while loading. */
import type { MeshData } from "@vektor/engine";
import { cross, dot, type Mesher, sub, unit, type V3 } from "@vektor/shell";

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
  const slopes = rows.map((row, i) => row.map((_, c) => (c ? slope(i, c) : 0)));
  return (at) => {
    let i = 0;
    while (i < n - 2 && at > rows[i + 1]![0]!) i++;
    const [a, b] = [rows[i]!, rows[i + 1]!];
    const [m, k] = [slopes[i]!, slopes[i + 1]!];
    const w = b[0]! - a[0]!;
    const x = Math.min(1, Math.max(0, (at - a[0]!) / w));
    const h = x * x * (3 - 2 * x);
    const out = Array.from<number>({ length: a.length - 1 });
    for (let c = 1; c < a.length; c++) {
      const bump = x * (1 - x) * (1 - x) * w * m[c]! - x * x * (1 - x) * w * k[c]!;
      out[c - 1] = a[c]! + (b[c]! - a[c]!) * h + bump;
    }
    return out;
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
  // Edges as numbers: from, along, one over the length squared.
  const edges = new Float64Array(n * 5);
  inner.forEach((a, i) => {
    const b = inner[(i + 1) % n]!;
    const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
    edges.set([a[0], a[1], ex, ey, 1 / (ex * ex + ey * ey)], i * 5);
  });
  return (x, y) => {
    let best = Infinity;
    let inside = false;
    for (let o = 0; o < n * 5; o += 5) {
      const ay = edges[o + 1]!;
      const ex = edges[o + 2]!;
      const ey = edges[o + 3]!;
      const px = x - edges[o]!;
      const py = y - ay;
      let t = (px * ex + py * ey) * edges[o + 4]!;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = px - ex * t;
      const dy = py - ey * t;
      const d = dx * dx + dy * dy;
      if (d < best) best = d;
      if (ay > y !== ay + ey > y && x < (ex * py) / ey + edges[o]!) inside = !inside;
    }
    const far = Math.sqrt(best);
    return (inside ? -far : far) - round;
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

/** A point of a patch. Its normal and UV are only worked out if a triangle uses it. */
interface Corner {
  p: V3;
  n: V3 | null;
  uv: readonly [number, number] | null;
  s: number;
  t: number;
  /** The cuts' values here, as far as they were asked. */
  d: number[];
  /** Its vertex, once it has one. */
  id: number;
}
type Finish = (c: Corner) => void;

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
    const facing = (s: number, t: number): V3 => {
      const n = normal(surface, s, t, ss, ts);
      return inward ? [-n[0], -n[1], -n[2]] : n;
    };
    const finish: Finish = (c) => {
      c.n ??= facing(c.s, c.t);
      c.uv ??= uv(c.s, c.t, surface(c.s, c.t));
    };
    const at = (s: number, t: number): Corner => {
      let p = surface(s, t);
      let n: V3 | null = null;
      if (offset) {
        n = facing(s, t);
        const by = inward ? -offset : offset;
        p = [p[0] + n[0] * by, p[1] + n[1] * by, p[2] + n[2] * by];
      }
      return { p, n, uv: null, s, t, d: [], id: -1 };
    };
    let before = ts.map((t) => at(ss[0]!, t));
    for (let i = 1; i < ss.length; i++) {
      const row = ts.map((t) => at(ss[i]!, t));
      for (let k = 1; k < ts.length; k++) {
        const [a, b, c, d] = [before[k - 1]!, row[k - 1]!, row[k]!, before[k]!];
        for (let half = 0; half < 2; half++) {
          const [u, v, w] = half ? [a, c, d] : [a, b, c];
          let poly: Corner[] = inward ? [w, v, u] : [u, v, w];
          for (let j = 0; j < keep.length && poly.length; j++)
            poly = clip(poly, keep[j]!, j, finish);
          for (let j = 2; j < poly.length; j++) this.put(poly[0]!, poly[j - 1]!, poly[j]!, finish);
        }
      }
      before = row;
    }
    return this;
  }

  /** Boxes, pipes and prisms. UVs are planar metres. `crease`: see Mesher.build. */
  add(mesher: Mesher, crease = 35): this {
    const { vertices, indices } = mesher.build(crease);
    const first = this.vertices.length / 8;
    const to = this.vertices;
    for (let i = 0; i < vertices.length; i++) to.push(vertices[i]!);
    for (let i = 0; i < indices.length; i++) this.indices.push(first + indices[i]!);
    return this;
  }

  /** Another skin moved by `move`; `turn` maps directions. Mirrored ones keep their fronts. */
  append(other: Skin, move: (p: V3) => V3, turn?: (n: V3) => V3): this {
    const to = this.vertices;
    const first = to.length / 8;
    const { vertices: from } = other;
    for (let o = 0; o < from.length; o += 8) {
      const p = move([from[o]!, from[o + 1]!, from[o + 2]!]);
      to.push(p[0], p[1], p[2]);
      if (turn) {
        const n = turn([from[o + 3]!, from[o + 4]!, from[o + 5]!]);
        to.push(n[0], n[1], n[2]);
      } else to.push(from[o + 3]!, from[o + 4]!, from[o + 5]!);
      to.push(from[o + 6]!, from[o + 7]!);
    }
    const flip = !!turn && dot(cross(turn([1, 0, 0]), turn([0, 1, 0])), turn([0, 0, 1])) < 0;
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

  private put(a: Corner, b: Corner, c: Corner, finish: Finish): void {
    const ux = b.p[0] - a.p[0];
    const uy = b.p[1] - a.p[1];
    const uz = b.p[2] - a.p[2];
    const vx = c.p[0] - a.p[0];
    const vy = c.p[1] - a.p[1];
    const vz = c.p[2] - a.p[2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-16) return;
    this.indices.push(this.vertex(a, finish), this.vertex(b, finish), this.vertex(c, finish));
  }

  private vertex(c: Corner, finish: Finish): number {
    if (c.id < 0) {
      finish(c);
      const { p, n, uv } = c;
      c.id = this.vertices.length / 8;
      this.vertices.push(p[0], p[1], p[2], n![0], n![1], n![2], uv![0], uv![1]);
    }
    return c.id;
  }
}

/** The part of a polygon where `cut`, the `k`th of them, is positive. */
function clip(poly: Corner[], cut: Cut, k: number, finish: Finish): Corner[] {
  let kept = 0;
  for (let i = 0; i < poly.length; i++) {
    const c = poly[i]!;
    if ((c.d[k] ??= cut(c.p)) >= 0) kept++;
  }
  if (kept === poly.length) return poly;
  if (kept === 0) return [];
  const out: Corner[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const inA = a.d[k]! >= 0;
    if (inA) out.push(a);
    if (inA === b.d[k]! >= 0) continue;
    // The line may bend between the two: halve, do not just divide.
    const [px, py, pz] = a.p;
    const ex = b.p[0] - px;
    const ey = b.p[1] - py;
    const ez = b.p[2] - pz;
    let [low, high] = [0, 1];
    for (let j = 0; j < 12; j++) {
      const m = (low + high) / 2;
      const at = cut([px + ex * m, py + ey * m, pz + ez * m]);
      if (at >= 0 === inA) low = m;
      else high = m;
    }
    const m = (low + high) / 2;
    const mix = (x: number, y: number): number => x + (y - x) * m;
    finish(a);
    finish(b);
    const [an, bn, au, bu] = [a.n!, b.n!, a.uv!, b.uv!];
    out.push({
      p: [mix(px, b.p[0]), mix(py, b.p[1]), mix(pz, b.p[2])],
      n: unit([mix(an[0], bn[0]), mix(an[1], bn[1]), mix(an[2], bn[2])]),
      uv: [mix(au[0], bu[0]), mix(au[1], bu[1])],
      s: 0,
      t: 0,
      d: [],
      id: -1,
    });
  }
  return out;
}

const kept = (v: number, values: readonly number[]): number => {
  const a = values[0]!;
  const b = values[values.length - 1]!;
  return a < b ? Math.min(b, Math.max(a, v)) : Math.min(a, Math.max(b, v));
};
const across = (values: readonly number[]): number =>
  Math.abs(values[values.length - 1]! - values[0]!) * 1e-4;

function normal(
  surface: Surface,
  s: number,
  t: number,
  ss: readonly number[],
  ts: readonly number[],
): V3 {
  const order = Math.sign((ss[ss.length - 1]! - ss[0]!) * (ts[ts.length - 1]! - ts[0]!));
  const ds = across(ss);
  const dt = across(ts);
  // At a pole one direction has no length: ask a little beside it. Never beyond the ends, where a section may fold back.
  for (let i = 0; i < 3; i++) {
    const aside = i === 0 ? 0 : i === 1 ? 20 : -20;
    const a = kept(s + aside * ds, ss);
    const b = kept(t + aside * dt, ts);
    const p = surface(kept(a + ds, ss), b);
    const q = surface(kept(a - ds, ss), b);
    const r = surface(a, kept(b + dt, ts));
    const w = surface(a, kept(b - dt, ts));
    const ux = p[0] - q[0];
    const uy = p[1] - q[1];
    const uz = p[2] - q[2];
    const vx = r[0] - w[0];
    const vy = r[1] - w[1];
    const vz = r[2] - w[2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    const long = x * x + y * y + z * z;
    if (long > 1e-22) {
      const by = order / Math.sqrt(long);
      return [x * by, y * by, z * by];
    }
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
