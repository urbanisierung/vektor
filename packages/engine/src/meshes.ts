/** Meshes made by code. */
import type { MeshData } from "./api";

export { meshProblem } from "./meshcheck";
export { clustered } from "./renderer/meshlets";

export type V3 = readonly [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V3): V3 => scale(a, 1 / (Math.hypot(...a) || 1));
export const mix = (a: V3, b: V3, t: number): V3 => add(a, scale(sub(b, a), t));

/** A rigid placement: yaw around +Y, then a move. */
export interface Place {
  at: V3;
  yaw?: number;
}

/** Numbers triples of integers in the order in which they come: 0, 1, 2, … */
class Keys {
  private readonly mask: number;
  /** Number + 1 per place, 0 for a free one. */
  private readonly slots: Uint32Array;
  private readonly keys: Int32Array;
  private count = 0;

  /** For at most three triples per triangle. */
  constructor(triangles: number) {
    const size = 1 << Math.ceil(Math.log2(triangles * 6 + 2));
    this.mask = size - 1;
    this.slots = new Uint32Array(size);
    this.keys = new Int32Array(triangles * 9);
  }

  of(a: number, b: number, c: number): number {
    const { keys, slots, mask } = this;
    let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
    h ^= h >>> 15;
    for (let i = h & mask; ; i = (i + 1) & mask) {
      const known = slots[i]! - 1;
      if (known < 0) {
        slots[i] = this.count + 1;
        keys[this.count * 3] = a;
        keys[this.count * 3 + 1] = b;
        keys[this.count * 3 + 2] = c;
        return this.count++;
      }
      const k = known * 3;
      if (keys[k] === a && keys[k + 1] === b && keys[k + 2] === c) return known;
    }
  }
}

let coarse = false;
/** Bevels under this many metres are not seen on a small screen, and cost three quarters of a box. */
const SEEN = 0.011;

/** For phones: from now on every Mesher here makes round things with fewer sides, and boxes without tiny bevels. */
export function coarsen(on: boolean): void {
  coarse = on;
}

const sides = (segments: number): number =>
  coarse && segments > 6 ? Math.max(6, Math.round(segments * 0.6)) : segments;

/**
 * Collects triangles in one space and builds one mesh. Every method keeps faces counter-clockwise
 * seen from outside. UVs are planar along the main axis of the normal, in metres.
 */
export class Mesher {
  /** Nine floats per triangle. */
  private readonly soup: number[] = [];

  get triangles(): number {
    return this.soup.length / 9;
  }

  tri(a: V3, b: V3, c: V3): void {
    const n = cross(sub(b, a), sub(c, a));
    if (dot(n, n) > 1e-16) this.soup.push(...a, ...b, ...c);
  }

  /** Flat convex polygon facing the half space of `out`, whatever the order of its points. */
  face(points: readonly V3[], out: V3): void {
    const [a, ...rest] = points;
    if (!a) return;
    let n: V3 = [0, 0, 0];
    for (let i = 1; i < rest.length; i++) {
      n = add(n, cross(sub(rest[i - 1] as V3, a), sub(rest[i] as V3, a)));
    }
    const flip = dot(n, out) < 0;
    for (let i = 1; i < rest.length; i++) {
      const [b, c] = [rest[i - 1] as V3, rest[i] as V3];
      if (flip) this.tri(a, c, b);
      else this.tri(a, b, c);
    }
  }

  /** Surface through rows of equally many points. Faces cross(along the row, to the next row). */
  grid(rows: readonly (readonly V3[])[], closed = false): void {
    for (let r = 1; r < rows.length; r++) {
      const [p, q] = [rows[r - 1] as readonly V3[], rows[r] as readonly V3[]];
      const n = closed ? p.length : p.length - 1;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % p.length;
        const [a, b, c, d] = [p[i], p[j], q[j], q[i]] as [V3, V3, V3, V3];
        this.tri(a, b, c);
        this.tri(a, c, d);
      }
    }
  }

  /** Box around `at` with half extents, chamfered by `wanted`. */
  box(at: V3, half: V3, wanted = 0, yaw = 0): void {
    const bevel = coarse && wanted < SEEN ? 0 : wanted;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const turn = (p: V3): V3 => [c * p[0] + s * p[2], p[1], c * p[2] - s * p[0]];
    const put = (p: V3): V3 => add(at, turn(p));
    const corner = (sx: number, sy: number, sz: number, axis: number): V3 => {
      const inset = (i: number): number => (i === axis ? 0 : bevel);
      return put([sx * (half[0] - inset(0)), sy * (half[1] - inset(1)), sz * (half[2] - inset(2))]);
    };
    const signs = [-1, 1] as const;
    for (const a of signs) {
      for (const [b, e] of [[-1, 1]] as const) {
        this.face(
          [corner(a, b, b, 0), corner(a, e, b, 0), corner(a, e, e, 0), corner(a, b, e, 0)],
          turn([a, 0, 0]),
        );
        this.face(
          [corner(b, a, b, 1), corner(e, a, b, 1), corner(e, a, e, 1), corner(b, a, e, 1)],
          turn([0, a, 0]),
        );
        this.face(
          [corner(b, b, a, 2), corner(e, b, a, 2), corner(e, e, a, 2), corner(b, e, a, 2)],
          turn([0, 0, a]),
        );
      }
      if (bevel === 0) continue;
      for (const b of signs) {
        this.face(
          [corner(a, b, -1, 0), corner(a, b, 1, 0), corner(a, b, 1, 1), corner(a, b, -1, 1)],
          turn([a, b, 0]),
        );
        this.face(
          [corner(a, -1, b, 0), corner(a, 1, b, 0), corner(a, 1, b, 2), corner(a, -1, b, 2)],
          turn([a, 0, b]),
        );
        this.face(
          [corner(-1, a, b, 1), corner(1, a, b, 1), corner(1, a, b, 2), corner(-1, a, b, 2)],
          turn([0, a, b]),
        );
        for (const d of signs) {
          this.face([corner(a, b, d, 0), corner(a, b, d, 1), corner(a, b, d, 2)], turn([a, b, d]));
        }
      }
    }
  }

  /** Round tube along a path, mitred at bends, with capped ends. */
  pipe(path: readonly V3[], radius: number, segments = 10): void {
    const rows: V3[][] = [];
    const n = sides(segments);
    let side: V3 | undefined;
    const last = path.length - 1;
    for (let i = 0; i <= last; i++) {
      const p = path[i] as V3;
      const before = unit(sub(p, (path[i - 1] ?? p) as V3));
      const after = unit(sub((path[i + 1] ?? p) as V3, p));
      const t = unit(add(before, after));
      const seed: V3 = side ?? (Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
      side = unit(sub(seed, scale(t, dot(seed, t))));
      const up = cross(t, side);
      const inner = i === 0 || i === last ? 1 : Math.max(0.4, dot(before, t));
      const bend = i === 0 || i === last ? t : sub(after, before);
      const axis = unit(sub(bend, scale(t, dot(bend, t))));
      const s = side;
      rows.push(
        Array.from({ length: n }, (_, k) => {
          const a = (k / n) * Math.PI * 2;
          let d = add(scale(s, Math.cos(a) * radius), scale(up, Math.sin(a) * radius));
          d = add(d, scale(axis, dot(d, axis) * (1 / inner - 1)));
          return add(p, d);
        }),
      );
    }
    this.grid(rows, true);
    const first = rows[0] as V3[];
    const end = rows[last] as V3[];
    this.face(first, sub(path[0] as V3, path[1] as V3));
    this.face(end, sub(path[last] as V3, path[last - 1] as V3));
  }

  /** Turns `profile` (axial position, radius) around an axis. Outside is left of its direction. */
  lathe(
    profile: readonly (readonly [number, number])[],
    segments: number,
    at: V3,
    axis: "x" | "y",
  ): void {
    const n = sides(segments);
    const rows = profile.map(([along, r]) =>
      Array.from({ length: n }, (_, k): V3 => {
        const a = (k / n) * Math.PI * 2;
        const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
        return add(at, axis === "x" ? [along, c, s] : [s, along, c]);
      }),
    );
    this.grid(rows, true);
  }

  /** Prism: `outline` in the plane spanned by unit `u` and `v`, pushed along both sides of `at`. */
  prism(outline: readonly (readonly [number, number])[], at: V3, u: V3, v: V3, half: number): void {
    const n = cross(u, v);
    const put = (p: readonly [number, number], d: number): V3 =>
      add(at, add(add(scale(u, p[0]), scale(v, p[1])), scale(n, d)));
    const front = outline.map((p) => put(p, half));
    const back = outline.map((p) => put(p, -half));
    this.face(front, n);
    this.face(back, scale(n, -1));
    let area = 0;
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length] as readonly [number, number];
      area += p[0] * q[1] - q[0] * p[1];
    });
    outline.forEach((p, i) => {
      const j = (i + 1) % outline.length;
      const q = outline[j] as readonly [number, number];
      const s = Math.sign(area);
      const out = add(scale(u, (q[1] - p[1]) * s), scale(v, (p[0] - q[0]) * s));
      this.face([front[i] as V3, front[j] as V3, back[j] as V3, back[i] as V3], out);
    });
  }

  /** Copies another mesher in, optionally mirrored in X (before the placement). */
  append(other: Mesher, place?: Place, mirror = false): void {
    const c = Math.cos(place?.yaw ?? 0);
    const s = Math.sin(place?.yaw ?? 0);
    const at = place?.at ?? [0, 0, 0];
    const src = other.soup;
    const n = src.length;
    const order = mirror ? [0, 6, 3] : [0, 3, 6];
    for (let t = 0; t < n; t += 9) {
      for (const o of order) {
        const x = (src[t + o] ?? 0) * (mirror ? -1 : 1);
        const z = src[t + o + 2] ?? 0;
        this.soup.push(c * x + s * z + at[0], (src[t + o + 1] ?? 0) + at[1], c * z - s * x + at[2]);
      }
    }
  }

  /** All corners as they were added, nine floats per triangle. */
  get corners(): readonly number[] {
    return this.soup;
  }

  /** Welds equal vertices. Edges sharper than `crease` degrees stay hard; 0 is flat shading. */
  build(crease = 0): MeshData {
    const { soup } = this;
    const count = this.triangles;
    const normals = new Float32Array(count * 3);
    const areas = new Float32Array(count * 3);
    const ids = new Uint32Array(count * 3);
    const seen = new Keys(count);
    const around: number[][] = [];
    for (let t = 0; t < count; t++) {
      const o = t * 9;
      const p = (i: number): V3 => [
        soup[o + i * 3] ?? 0,
        soup[o + i * 3 + 1] ?? 0,
        soup[o + i * 3 + 2] ?? 0,
      ];
      const a = p(0);
      const n = cross(sub(p(1), a), sub(p(2), a));
      areas.set(n, t * 3);
      normals.set(unit(n), t * 3);
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = p(i);
        const id = seen.of(Math.round(x * 2e4), Math.round(y * 2e4), Math.round(z * 2e4));
        if (id === around.length) around.push([]);
        ids[t * 3 + i] = id;
        around[id]?.push(t);
      }
    }
    const limit = Math.cos((Math.max(crease, 0.5) * Math.PI) / 180);
    const vertices: number[] = [];
    const indices = new Uint32Array(count * 3);
    const made = new Keys(count);
    for (let t = 0; t < count; t++) {
      const [fx, fy, fz] = [normals[t * 3] ?? 0, normals[t * 3 + 1] ?? 0, normals[t * 3 + 2] ?? 0];
      const [ax, ay, az] = [Math.abs(fx), Math.abs(fy), Math.abs(fz)];
      const main = ay >= ax && ay >= az ? 1 : ax >= az ? 0 : 2;
      for (let i = 0; i < 3; i++) {
        const id = ids[t * 3 + i] ?? 0;
        let sum: V3 = [0, 0, 0];
        for (const q of around[id] ?? []) {
          const facing =
            fx * (normals[q * 3] ?? 0) +
            fy * (normals[q * 3 + 1] ?? 0) +
            fz * (normals[q * 3 + 2] ?? 0);
          if (facing < limit) continue;
          sum = add(sum, [areas[q * 3] ?? 0, areas[q * 3 + 1] ?? 0, areas[q * 3 + 2] ?? 0]);
        }
        const n = unit(sum);
        const v = made.of(
          id * 3 + main,
          Math.round(n[0] * 500) * 1024 + Math.round(n[1] * 500),
          Math.round(n[2] * 500),
        );
        if (v === vertices.length / 8) {
          const o = t * 9 + i * 3;
          const [x, y, z] = [soup[o] ?? 0, soup[o + 1] ?? 0, soup[o + 2] ?? 0];
          vertices.push(x, y, z, ...n, main === 0 ? z : x, main === 1 ? z : y);
        }
        indices[t * 3 + i] = v;
      }
    }
    return { vertices: new Float32Array(vertices), indices };
  }
}

/** Box with its middle at the origin. Sizes in metres; `bevel` rounds the edges off, which catches the light. */
export function box(width: number, height: number, depth: number, bevel = 0): MeshData {
  const m = new Mesher();
  m.box([0, 0, 0], [width / 2, height / 2, depth / 2], bevel);
  return m.build();
}

/** Smooth sphere around the origin. */
export function sphere(radius: number, segments = 32): MeshData {
  const rings = Math.max(2, segments >> 1);
  const m = new Mesher();
  const profile = Array.from({ length: rings + 1 }, (_, i): [number, number] => {
    const a = (i / rings) * Math.PI;
    return [-Math.cos(a) * radius, i === 0 || i === rings ? 0 : Math.sin(a) * radius];
  });
  m.lathe(profile, segments, [0, 0, 0], "y");
  return m.build(60);
}

/** Upright cylinder with its middle at the origin, closed above and below. */
export function cylinder(radius: number, height: number, segments = 32): MeshData {
  const m = new Mesher();
  const h = height / 2;
  m.lathe(
    [
      [-h, 0],
      [-h, radius],
      [h, radius],
      [h, 0],
    ],
    segments,
    [0, 0, 0],
    "y",
  );
  return m.build(60);
}

/** Level rectangle around the origin that faces up. */
export function plane(width: number, depth: number): MeshData {
  const [x, z] = [width / 2, depth / 2];
  const m = new Mesher();
  m.face(
    [
      [-x, 0, -z],
      [-x, 0, z],
      [x, 0, z],
      [x, 0, -z],
    ],
    [0, 1, 0],
  );
  return m.build();
}
