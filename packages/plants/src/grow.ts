/** What every plant is grown with: chance, paths, and bark tubes within a triangle budget. */
import type { MeshData } from "@vektor/engine";
import { add, cross, dot, scale, sub, type V3 } from "@vektor/shell";

export const UP: V3 = [0, 1, 0];
export const TAU = Math.PI * 2;
/** Turns successive limbs so that none grows over the one before. */
export const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export type Rng = (from?: number, to?: number) => number;

/** Seeded, so that every machine grows the same wood. */
export function rng(seed: number): Rng {
  let a = Math.imul(seed + 0x9e3779b9, 0x85ebca6b) >>> 0;
  return (from = 0, to = 1) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (to - from);
  };
}

/** As in the shell, without spreading the vector: plants call it some hundred thousand times. */
export const unit = (a: V3): V3 => {
  const k = 1 / (Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1);
  return [a[0] * k, a[1] * k, a[2] * k];
};

export const length = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const round = (a: number): V3 => [Math.cos(a), 0, Math.sin(a)];
export const jitter = (r: Rng, s: number): V3 => [r(-s, s), r(-s, s), r(-s, s)];

/** Sum of the given vectors, each times its weight. */
export function blend(...parts: readonly (readonly [V3, number])[]): V3 {
  let [x, y, z] = [0, 0, 0];
  // Plain numbers: every vertex of every card comes through here.
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] as readonly [V3, number];
    x += part[0][0] * part[1];
    y += part[0][1] * part[1];
    z += part[0][2] * part[1];
  }
  return [x, y, z];
}

/** Quadratic curve from a to c bent towards b, with `wobble` metres of crookedness between the ends. */
export function curve(a: V3, b: V3, c: V3, steps: number, r: Rng, wobble = 0): V3[] {
  const path: V3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [u, v, w] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
    const shake = i === 0 || i === steps ? 0 : 1;
    path.push([
      a[0] * u + b[0] * v + c[0] * w + (shake && r(-wobble, wobble)),
      a[1] * u + b[1] * v + c[1] * w + (shake && r(-wobble, wobble)),
      a[2] * u + b[2] * v + c[2] * w + (shake && r(-wobble, wobble)),
    ]);
  }
  return path;
}

/** Point and direction at share `t` of a path. */
export function along(path: readonly V3[], t: number): { at: V3; way: V3 } {
  const x = Math.min(Math.max(t, 0), 0.9999) * (path.length - 1);
  const i = Math.floor(x);
  const [a, b] = [path[i] as V3, path[i + 1] as V3];
  return { at: blend([a, 1 - (x - i)], [b, x - i]), way: unit(sub(b, a)) };
}

export const taper = (path: readonly V3[], from: number, to: number, power = 1): number[] =>
  path.map((_, i) => from + (to - from) * (i / (path.length - 1)) ** power);

export interface Branch {
  path: V3[];
  radii: number[];
  /** 0 the trunk. Lower orders are meshed first, so that a small budget keeps the thick wood. */
  order: number;
  /** Radius the bark repeats are counted from. Default the first. */
  girth?: number;
  /** Ends in splinters instead of a tip. */
  broken?: boolean;
  /** Scales the radius at a height and an angle around: roots, flare, missing bark. */
  swell?: (y: number, angle: number) => number;
}

/** Triangles as they are made, in arrays that double. */
export class Soup {
  private vertices = new Float32Array(8 * 4096);
  private indices = new Uint32Array(3 * 4096);
  private count = 0;
  private corners = 0;

  get triangles(): number {
    return this.corners / 3;
  }

  vertex(p: V3, n: V3, u: number, v: number): number {
    const at = this.count * 8;
    if (at === this.vertices.length) {
      const more = new Float32Array(at * 2);
      more.set(this.vertices);
      this.vertices = more;
    }
    const to = this.vertices;
    to[at] = p[0];
    to[at + 1] = p[1];
    to[at + 2] = p[2];
    to[at + 3] = n[0];
    to[at + 4] = n[1];
    to[at + 5] = n[2];
    to[at + 6] = u;
    to[at + 7] = v;
    return this.count++;
  }

  tri(a: number, b: number, c: number): void {
    if (this.corners === this.indices.length) {
      const more = new Uint32Array(this.corners * 2);
      more.set(this.indices);
      this.indices = more;
    }
    this.indices[this.corners++] = a;
    this.indices[this.corners++] = b;
    this.indices[this.corners++] = c;
  }

  build(): MeshData | null {
    if (this.corners === 0) return null;
    return {
      vertices: this.vertices.slice(0, this.count * 8),
      indices: this.indices.slice(0, this.corners),
    };
  }
}

export interface Detail {
  /** Keeps every step-th point of a path. */
  step: number;
  sides: (radius: number) => number;
}

const fullSides = (r: number): number =>
  r > 0.27 ? 10 : r > 0.17 ? 8 : r > 0.1 ? 6 : r > 0.05 ? 5 : r > 0.026 ? 4 : 3;

export const DETAIL: readonly Detail[] = [
  { step: 1, sides: fullSides },
  { step: 2, sides: (r) => Math.max(3, Math.round(fullSides(r) * 0.6)) },
  { step: 5, sides: (r) => (r > 0.18 ? 5 : 3) },
];

const kept = (n: number, step: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i < n - 1; i += step) out.push(i);
  out.push(n - 1);
  return out;
};

/** A tube with smooth normals. u counts whole bark repeats around, v metres along. */
function tube(out: Soup, b: Branch, picks: readonly number[], sides: number): void {
  const repeats = Math.max(1, Math.round(TAU * (b.girth ?? (b.radii[0] as number))));
  const last = picks.length - 1;
  const rows: V3[][] = [];
  const lengths: number[] = [];
  let side: V3 = [1, 0, 0];
  let way: V3 = UP;
  let run = 0;
  for (let i = 0; i <= last; i++) {
    const n = picks[i] as number;
    const p = b.path[n] as V3;
    const before = b.path[picks[i - 1] ?? n] as V3;
    way = unit(sub(b.path[picks[i + 1] ?? n] as V3, before));
    run += length(sub(p, before));
    lengths.push(run);
    if (Math.abs(dot(side, way)) > 0.95) side = [0, 0, 1];
    side = unit(sub(side, scale(way, dot(side, way))));
    const other = cross(way, side);
    const radius = b.radii[n] as number;
    const row: V3[] = [];
    for (let k = 0; k < sides; k++) {
      const c = Math.cos((k / sides) * TAU);
      const q = Math.sin((k / sides) * TAU);
      const x = side[0] * c + other[0] * q;
      const y = side[1] * c + other[1] * q;
      const z = side[2] * c + other[2] * q;
      const wide = b.swell ? radius * b.swell(p[1], Math.atan2(z, x)) : radius;
      row.push([p[0] + x * wide, p[1] + y * wide, p[2] + z * wide]);
    }
    rows.push(row);
  }
  const normal = (i: number, k: number): V3 => {
    const row = rows[i] as V3[];
    const around = sub(row[(k + 1) % sides] as V3, row[(k + sides - 1) % sides] as V3);
    const long = sub(
      (rows[Math.min(i + 1, last)] as V3[])[k] as V3,
      (rows[Math.max(i - 1, 0)] as V3[])[k] as V3,
    );
    return unit(cross(around, long));
  };
  const ids = rows.map((row, i) =>
    Array.from({ length: sides + 1 }, (_, k) =>
      out.vertex(
        row[k % sides] as V3,
        normal(i, k % sides),
        (k / sides) * repeats,
        lengths[i] as number,
      ),
    ),
  );
  for (let i = 1; i <= last; i++) {
    const [p, q] = [ids[i - 1] as number[], ids[i] as number[]];
    for (let k = 0; k < sides; k++) {
      out.tri(p[k] as number, p[k + 1] as number, q[k + 1] as number);
      out.tri(p[k] as number, q[k + 1] as number, q[k] as number);
    }
  }
  // The end: a point, or a ragged rim around a hollow.
  const end = b.path[picks[last] as number] as V3;
  const radius = b.radii[picks[last] as number] as number;
  const top = lengths[last] as number;
  const rim = rows[last] as V3[];
  const chance = rng(Math.round((end[0] + end[1] * 7 + end[2] * 13) * 1000));
  const jag = b.broken ? rim.map((p) => add(p, scale(way, chance(0, 3.5) * radius))) : rim;
  const tip = add(end, scale(way, b.broken ? -0.4 * radius : 1.5 * radius));
  for (let k = 0; k < sides; k++) {
    const u = (k / sides) * repeats;
    const next = ((k + 1) / sides) * repeats;
    if (b.broken) {
      const [a, c] = [jag[k] as V3, jag[(k + 1) % sides] as V3];
      const n = unit(cross(sub(c, a), sub(tip, a)));
      out.tri(out.vertex(a, n, u, top), out.vertex(c, n, next, top), out.vertex(tip, n, u, top));
    } else {
      const row = ids[last] as number[];
      out.tri(row[k] as number, row[k + 1] as number, out.vertex(tip, way, u, top + radius));
    }
  }
}

/** Meshes the branches that fit into `budget` triangles, trunk first, then by thickness. */
export function wood(branches: readonly Branch[], budget: number, detail: Detail): Soup {
  const out = new Soup();
  const sorted = branches.toSorted(
    (a, b) => a.order - b.order || (b.radii[0] as number) - (a.radii[0] as number),
  );
  // Once a branch is left out, nothing finer is put in: it might have grown from that one.
  let finest = Infinity;
  for (const b of sorted) {
    if (b.order > finest) break;
    const picks = kept(b.path.length, detail.step);
    const sides = detail.sides(b.radii[0] as number);
    if (out.triangles + sides * (2 * picks.length - 1) <= budget) tube(out, b, picks, sides);
    else finest = b.order;
  }
  return out;
}
