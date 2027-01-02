/**
 * Collects triangles of one stuff. Axes of a model: x right, y up, z back, metres. All flat faces keep their edges; `grid`,
 * `lathe` and `pipe` are smooth. Texture coordinates follow the size of things: `repeat` metres to one picture.
 */
import type { MeshData } from "@vektor/engine";
import { add, cross, dot, Mesher, scale, sub, unit, type V3 } from "./mesh";
import earcut from "earcut";

export type { V3 } from "./mesh";
/** x and z on the ground, or two axes of a drawing. */
export type P2 = readonly [number, number];
export type Outline = readonly P2[];

export const area = (outline: Outline): number =>
  outline.reduce((sum, [x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length]!;
    return sum + (x * v - u * y) / 2;
  }, 0);
/** `n` corners around (x, z), the first at `turn` radians from +x towards +z. */
export const circle = (x: number, z: number, r: number, n: number, turn = 0): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = turn + (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });
/** Rectangle with its middle at (x, z), `w` along x and `d` along z. */
export const rect = (x: number, z: number, w: number, d: number): P2[] => [
  [x - w / 2, z - d / 2],
  [x + w / 2, z - d / 2],
  [x + w / 2, z + d / 2],
  [x - w / 2, z + d / 2],
];
/** Rectangle with its corners cut off or cut in by `c`. */
export const cut = (
  x: number,
  z: number,
  w: number,
  d: number,
  c: number,
  inward = false,
): P2[] => {
  const [a, b] = [w / 2, d / 2];
  const corner = (sx: number, sz: number): P2[] => {
    const p: P2[] = [
      [x + sx * a, z + sz * (b - c)],
      ...(inward ? [[x + sx * (a - c), z + sz * (b - c)] as P2] : []),
      [x + sx * (a - c), z + sz * b],
    ];
    return sx * sz > 0 ? p : p.toReversed();
  };
  return [...corner(1, 1), ...corner(-1, 1), ...corner(-1, -1), ...corner(1, -1)];
};

export interface Walls {
  /** Metres. */
  from: number;
  to: number;
  /** Outline at the top, as many corners. Default the same: upright walls. */
  into?: Outline;
  /** Close it above and below. Default true and false. */
  top?: boolean;
  bottom?: boolean;
  /** Metres from bay to bay and storey to storey, to which a wall with windows is fitted. Default: a front's `cells`. */
  bay?: number;
  storey?: number;
}

export class Shape {
  /** Eight numbers each: place, normal, uv. Open to what works on them afterwards, as `soften` in Hudson's chalk. */
  readonly vertices: number[] = [];
  private readonly indices: number[] = [];
  private flip = false;
  private readonly turn = { s: 0, c: 1, at: [0, 0, 0] as V3 };

  constructor(
    private readonly repeat: P2 = [4, 4],
    /** Windows across and up in one repeat; null: a wall without. */
    private readonly cells: P2 | null = null,
    /** Only for `line`. */
    private readonly thin = false,
  ) {}

  get triangles(): number {
    return this.indices.length / 3;
  }

  /** From now on points are measured from `at`, turned by `yaw` radians to the left, and mirrored in x if wanted. */
  place(at: V3 = [0, 0, 0], yaw = 0, mirror = false): this {
    Object.assign(this.turn, { s: Math.sin(yaw), c: Math.cos(yaw), at });
    this.flip = mirror;
    return this;
  }

  private vertex(p: V3, n: V3, u: number, v: number): number {
    const { s, c, at } = this.turn;
    const m = this.flip ? -1 : 1;
    const [x, nx] = [p[0] * m, n[0] * m];
    this.vertices.push(c * x + s * p[2] + at[0], p[1] + at[1], c * p[2] - s * x + at[2]);
    this.vertices.push(c * nx + s * n[2], n[1], c * n[2] - s * nx, u, v);
    return this.vertices.length / 8 - 1;
  }
  private tri(a: number, b: number, c: number): void {
    if (this.flip) this.indices.push(a, c, b);
    else this.indices.push(a, b, c);
  }

  /** Flat convex polygon, counter-clockwise seen from the side it faces. `uvs` in repeats; by itself metres on the wall. */
  face(points: readonly V3[], uvs?: readonly P2[]): void {
    let n: V3 = [0, 0, 0];
    for (let i = 2; i < points.length; i++)
      n = add(n, cross(sub(points[i - 1]!, points[0]!), sub(points[i]!, points[0]!)));
    if (dot(n, n) < 1e-12) return;
    n = unit(n);
    const uv = uvs ?? points.map((p) => this.lay(p, n));
    const ids = points.map((p, i) => this.vertex(p, n, uv[i]![0], uv[i]![1]));
    for (let i = 2; i < ids.length; i++) this.tri(ids[0]!, ids[i - 1]!, ids[i]!);
  }
  /** The same, turned to face `out` whatever its order. */
  facing(points: readonly V3[], out: V3): void {
    const n = cross(sub(points[1]!, points[0]!), sub(points[2]!, points[0]!));
    this.face(dot(n, out) < 0 ? points.toReversed() : points);
  }
  private lay(p: V3, n: V3): P2 {
    if (this.thin) throw new Error("this stuff is only for `line`");
    const [w, h] = this.repeat;
    if (Math.abs(n[1]) > 0.7) return [p[0] / w, p[2] / h];
    const along = unit([n[2], 0, -n[0]]);
    return [dot(p, along) / w, -p[1] / h];
  }

  /** A flat polygon with holes at height `y`, facing up or down. */
  flat(outline: Outline, y: number, up = true, holes: readonly Outline[] = []): void {
    this.plane([outline, ...holes], [0, y, 0], [1, 0, 0], [0, 0, 1], up ? [0, 1, 0] : [0, -1, 0]);
  }
  private plane(rings: readonly Outline[], at: V3, u: V3, v: V3, n: V3): void {
    const points = rings.flat();
    const starts = rings.slice(0, -1).map((_, i) => rings.slice(0, i + 1).flat().length);
    const place = points.map(([a, b]) => add(at, add(scale(u, a), scale(v, b))));
    const ids = place.map((p) => this.vertex(p, n, ...this.lay(p, n)));
    const made = earcut(points.flat(), starts);
    const turned = dot(cross(u, v), n) > 0;
    for (let i = 0; i < made.length; i += 3) {
      const [a, b, c] = [made[i]!, made[i + 1]!, made[i + 2]!];
      const [p, q, r] = [points[a]!, points[b]!, points[c]!];
      const ccw = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0;
      if (ccw === turned) this.tri(ids[a]!, ids[b]!, ids[c]!);
      else this.tri(ids[a]!, ids[c]!, ids[b]!);
    }
  }

  /**
   * An outline seen from above pulled up from `from` to `to`; any order of corners. On stuffs with windows every wall gets a whole number of
   * bays and storeys.
   */
  walls(outline: Outline, w: Walls): this {
    const n = outline.length;
    const into = w.into ?? outline;
    const step = area(outline) > 0 ? 1 : n - 1; // clockwise seen from above, where z points down the page
    const storey = w.storey ?? (this.cells ? this.repeat[1] / this.cells[1] : 0);
    const bay = w.bay ?? (this.cells ? this.repeat[0] / this.cells[0] : 0);
    const high = this.cells
      ? Math.max(1, Math.round((w.to - w.from) / storey)) / this.cells[1]
      : (w.to - w.from) / this.repeat[1];
    let along = 0;
    for (let k = 0, i = 0; k < n; k++, i = (i + step) % n) {
      const j = (i + step) % n;
      const [a, b, c, d] = [outline[i]!, outline[j]!, into[j]!, into[i]!];
      const long = Math.max(
        Math.hypot(b[0] - a[0], b[1] - a[1]),
        Math.hypot(c[0] - d[0], c[1] - d[1]),
      );
      if (long < 1e-3) continue;
      const wide = this.cells
        ? Math.max(1, Math.round(long / bay)) / this.cells[0]
        : long / this.repeat[0];
      const [u, v] = this.cells ? [Math.round(along), 0] : [along, -w.from / this.repeat[1]];
      this.face(
        [
          [b[0], w.from, b[1]],
          [a[0], w.from, a[1]],
          [d[0], w.to, d[1]],
          [c[0], w.to, c[1]],
        ],
        [
          [u, v],
          [u + wide, v],
          [u + wide, v - high],
          [u, v - high],
        ],
      );
      along += wide + (this.cells ? 1 : 0);
    }
    if (w.top ?? true) this.flat(into, w.to);
    if (w.bottom) this.flat(outline, w.from, false);
    return this;
  }

  /** Box around `at`, full sizes. */
  box(at: V3, [w, h, d]: V3, bottom = true): this {
    return this.walls(rect(at[0], at[2], w, d), { from: at[1] - h / 2, to: at[1] + h / 2, bottom });
  }

  /** Straight bar from a to b: `wide` sideways, `high` upwards. Ends are left open unless `ends`. */
  bar(a: V3, b: V3, wide: number, high = wide, ends = false): this {
    const t = unit(sub(b, a));
    const side = unit(cross(Math.abs(t[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0], t));
    const top = cross(t, side);
    const put = (p: V3, x: number, y: number): V3 =>
      add(p, add(scale(side, (x * wide) / 2), scale(top, (y * high) / 2)));
    const ring = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ] as const;
    const long = Math.hypot(...sub(b, a)) / this.repeat[1];
    ring.forEach(([x, y], i) => {
      const [p, q] = ring[(i + 1) % 4]!;
      const across = (i % 2 ? high : wide) / this.repeat[0];
      this.face(
        [put(a, x, y), put(a, p, q), put(b, p, q), put(b, x, y)],
        [
          [0, 0],
          [across, 0],
          [across, -long],
          [0, -long],
        ],
      );
    });
    if (ends) {
      this.face(ring.map(([x, y]) => put(b, x, y)));
      this.face(ring.map(([x, y]) => put(a, x, y)).toReversed());
    }
    return this;
  }
  /** Bars from point to point. */
  bars(path: readonly V3[], wide: number, high = wide): this {
    for (let i = 1; i < path.length; i++) this.bar(path[i - 1]!, path[i]!, wide, high);
    return this;
  }

  /**
   * Thin round line from point to point, only for the stuffs called `line...`: never thinner than a pixel. In a row of lines `apart` says how
   * many metres lie between those as important as this one (see `rank`): far away only the important ones are left.
   */
  line(path: readonly V3[], radius: number, apart = 0, sides = 3): this {
    if (!this.thin) throw new Error("`line` needs a stuff called line...");
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1]!, path[i]!];
      const t = unit(sub(b, a));
      const side = unit(cross(Math.abs(t[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0], t));
      const top = cross(t, side);
      const ids = Array.from({ length: sides }, (_, k) => {
        const turn = ((k + 0.5) / sides) * Math.PI * 2;
        const n = add(scale(side, Math.cos(turn)), scale(top, Math.sin(turn)));
        return [a, b].map((p) => this.vertex(add(p, scale(n, radius)), n, radius, apart));
      });
      ids.forEach(([p, q], k) => {
        const [r, s] = ids[(k + 1) % sides]!;
        this.tri(p!, r!, s!);
        this.tri(p!, s!, q!);
      });
    }
    return this;
  }

  /** Small lamp, for the stuffs called `lineLamp...`. In a row `apart` as for `line`. */
  lamp(at: V3, radius = 0.15, apart = 0): this {
    if (!this.thin) throw new Error("`lamp` needs a stuff called lineLamp...");
    const ids = [
      [1, 0, 0],
      [0, 0, -1],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      [0, -1, 0],
    ].map((n) =>
      this.vertex(add(at, scale(n as unknown as V3, radius)), n as unknown as V3, radius, apart),
    );
    for (let i = 0; i < 4; i++) {
      const [a, b] = [ids[i]!, ids[(i + 1) % 4]!];
      this.tri(a, b, ids[4]!);
      this.tri(b, a, ids[5]!);
    }
    return this;
  }

  /** Round tube along a path. */
  pipe(path: readonly V3[], radius: number, sides = 6): this {
    const m = new Mesher();
    m.pipe(path, radius, sides);
    return this.mesh(m, 50);
  }

  /** Turned around the vertical through `at`: heights and radii from the bottom up. `arc`: from and to, radians from +x towards +z. */
  lathe(at: V3, profile: readonly P2[], sides: number, arc: P2 = [0, Math.PI * 2]): this {
    const lengths: number[] = [];
    profile.forEach(([y, r], i) => {
      const [py, pr] = profile[i - 1] ?? [y, r];
      lengths.push((lengths[i - 1] ?? 0) + Math.hypot(y - py, r - pr));
    });
    const most = Math.max(...profile.map((p) => p[1]));
    const round = (most * (arc[1] - arc[0])) / this.repeat[0];
    return this.grid(
      profile.map(([y, r]) =>
        Array.from({ length: sides + 1 }, (_, i): V3 => {
          const a = arc[0] + ((arc[1] - arc[0]) * i) / sides;
          return [at[0] + Math.cos(a) * r, at[1] + y, at[2] + Math.sin(a) * r];
        }).toReversed(),
      ),
      (r, i) => [(i / sides) * round, -lengths[r]! / this.repeat[1]],
    );
  }

  /** Smooth surface through rows of equally many points. It faces cross(along the row, to the next row). uv in repeats. */
  grid(rows: readonly (readonly V3[])[], uv?: (row: number, i: number) => P2): this {
    const wide = rows[0]!.length;
    const normals = rows.map((row) => row.map((): V3 => [0, 0, 0]));
    for (let r = 1; r < rows.length; r++)
      for (let i = 1; i < wide; i++) {
        const [a, b, c, d] = [
          rows[r - 1]![i - 1]!,
          rows[r - 1]![i]!,
          rows[r]![i]!,
          rows[r]![i - 1]!,
        ];
        const n = cross(sub(b, d), sub(c, a));
        for (const [k, l] of [
          [r, i],
          [r - 1, i],
          [r, i - 1],
          [r - 1, i - 1],
        ] as const)
          normals[k]![l] = add(normals[k]![l]!, n);
      }
    // What closes on itself stays smooth there.
    rows.forEach((row, r) => {
      const gap = sub(row[0]!, row[wide - 1]!);
      if (dot(gap, gap) > 1e-6) return;
      const n = add(normals[r]![0]!, normals[r]![wide - 1]!);
      normals[r]![0] = normals[r]![wide - 1] = n;
    });
    const first = this.vertices.length / 8;
    rows.forEach((row, r) =>
      row.forEach((p, i) => {
        const n = unit(normals[r]![i]!);
        this.vertex(p, n, ...(uv ? uv(r, i) : this.lay(p, n)));
      }),
    );
    for (let r = 1; r < rows.length; r++)
      for (let i = 1; i < wide; i++) {
        const [a, b] = [first + (r - 1) * wide + i - 1, first + r * wide + i - 1];
        this.tri(a, a + 1, b + 1);
        this.tri(a, b + 1, b);
      }
    return this;
  }

  /**
   * A plate cut out of a drawing, with holes: walls with arches, portals, tracery. The drawing lies in the plane of the unit vectors
   * `u` and `v` through `at`, the plate reaches `thick` / 2 to both sides. Straight parts are flat, so give round ones enough corners.
   */
  plate(outline: Outline, holes: readonly Outline[], at: V3, u: V3, v: V3, thick: number): this {
    const n = cross(u, v);
    const half = scale(n, thick / 2);
    this.plane([outline, ...holes], add(at, half), u, v, n);
    this.plane([outline, ...holes], sub(at, half), u, v, scale(n, -1));
    const put = ([a, b]: P2): V3 => add(at, add(scale(u, a), scale(v, b)));
    [outline, ...holes].forEach((ring, k) => {
      const turned = area(ring) > 0 === (k === 0);
      const r = turned ? ring : ring.toReversed();
      r.forEach((p, i) => {
        const [a, b] = [put(p), put(r[(i + 1) % r.length]!)];
        this.face([sub(a, half), sub(b, half), add(b, half), add(a, half)]);
      });
    });
    return this;
  }

  /** A strip of road along points of its middle, facing up; u across. `lanes` of the picture's four. */
  road(path: readonly V3[], wide: number, lanes = 4): this {
    let along = 0;
    let before: V3[] | undefined;
    path.forEach((p, i) => {
      const t = unit(sub(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!));
      const side = unit(cross(t, [0, 1, 0]));
      const now = [add(p, scale(side, -wide / 2)), add(p, scale(side, wide / 2))];
      if (before) {
        const long = Math.hypot(...sub(p, path[i - 1]!)) / this.repeat[1];
        this.face(
          [before[0]!, before[1]!, now[1]!, now[0]!],
          [
            [0, along],
            [lanes / 4, along],
            [lanes / 4, along + long],
            [0, along + long],
          ],
        );
        along += long;
      }
      before = now;
    });
    return this;
  }

  /** Whatever else `Mesher` of the shell can do; edges sharper than `crease` degrees stay hard. */
  mesh(m: Mesher, crease = 0): this {
    const { vertices: v, indices } = m.build(crease);
    const first = this.vertices.length / 8;
    for (let i = 0; i < v.length; i += 8) {
      const n: V3 = [v[i + 3]!, v[i + 4]!, v[i + 5]!];
      const p: V3 = [v[i]!, v[i + 1]!, v[i + 2]!];
      this.vertex(p, n, ...this.lay(p, n));
    }
    for (let i = 0; i < indices.length; i += 3)
      this.tri(first + indices[i]!, first + indices[i + 1]!, first + indices[i + 2]!);
    return this;
  }

  /** Those triangles of another shape whose middle normal `keep` wants. */
  part({ vertices, indices }: MeshData, keep: (normal: V3) => boolean): this {
    const ids = new Map<number, number>();
    const put = (i: number): number => {
      let id = ids.get(i);
      if (id === undefined) {
        ids.set(i, (id = this.vertices.length / 8));
        this.vertices.push(...vertices.subarray(i * 8, i * 8 + 8));
      }
      return id;
    };
    for (let i = 0; i < indices.length; i += 3) {
      const three = [...indices.subarray(i, i + 3)];
      const of = (k: number): number => three.reduce((sum, v) => sum + vertices[v * 8 + k]! / 3, 0);
      if (keep([of(3), of(4), of(5)])) this.indices.push(...three.map(put));
    }
    return this;
  }

  build(): MeshData {
    return { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) };
  }
}

/** `apart` of the i-th line in a row with `gap` metres between them: every second is twice as important, every fourth four times. */
export const rank = (i: number, gap: number): number =>
  i === 0 ? 0 : gap * Math.min(64, (i & -i) * 2);

/** Drawing of a pointed or round arch's opening: `w` wide, upright to `spring`, its top at `top`. */
export function arch(
  x: number,
  foot: number,
  w: number,
  spring: number,
  top: number,
  steps = 8,
): P2[] {
  const h = w / 2;
  const rise = top - spring;
  const out: P2[] = [
    [x + h, foot],
    [x + h, spring],
  ];
  if (rise <= h * 1.01) {
    for (let i = 1; i < steps * 2; i++) {
      const a = (i / (steps * 2)) * Math.PI;
      out.push([x + Math.cos(a) * h, spring + Math.sin(a) * rise]);
    }
  } else {
    // Two arcs whose middles lie on the line of the springing.
    const r = (rise * rise + h * h) / (2 * h);
    const end = Math.asin(rise / r);
    const right = Array.from({ length: steps }, (_, i): P2 => {
      const a = ((i + 1) / steps) * end;
      return [h - r + Math.cos(a) * r, spring + Math.sin(a) * r];
    });
    for (const [dx, y] of right) out.push([x + dx, y]);
    for (const [dx, y] of right.slice(0, -1).toReversed()) out.push([x - dx, y]);
  }
  out.push([x - h, spring], [x - h, foot]);
  return out;
}
