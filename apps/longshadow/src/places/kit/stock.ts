import type { MeshData } from "@vektor/engine";
import { add, cross, dot, scale, sub, unit, type V3 } from "@vektor/shell";

export type Uv = readonly [number, number];

/**
 * Collects vertices for one material. Unlike `Mesher` it keeps the UVs that it is given, so that grain follows a
 * beam. All methods take local points: `stand` says where the piece stands. Faces are counter-clockwise seen
 * from outside.
 */
export class Stock {
  private readonly vertices: number[] = [];
  private readonly indices: number[] = [];
  private sin = 0;
  private cos = 1;
  private at: V3 = [0, 0, 0];
  /** World point that the mesh's origin will have. */
  constructor(private readonly origin: V3 = [0, 0, 0]) {}

  get triangles(): number {
    return this.indices.length / 3;
  }

  /** From now on points are local to a place in the world: y up, -z ahead, `yaw` to the left. */
  stand(at: V3, yaw: number): this {
    this.at = sub(at, this.origin);
    this.sin = Math.sin(yaw);
    this.cos = Math.cos(yaw);
    return this;
  }

  vertex(p: V3, n: V3, uv: Uv): number {
    const { sin: s, cos: c, at } = this;
    this.vertices.push(
      c * p[0] + s * p[2] + at[0],
      p[1] + at[1],
      c * p[2] - s * p[0] + at[2],
      c * n[0] + s * n[2],
      n[1],
      c * n[2] - s * n[0],
      uv[0],
      uv[1],
    );
    return this.vertices.length / 8 - 1;
  }

  /** Flat convex polygon with a UV per corner. It faces the side on which its corners go counter-clockwise. */
  face(points: readonly V3[], uvs: readonly Uv[]): void {
    let n: V3 = [0, 0, 0];
    for (let i = 2; i < points.length; i++)
      n = add(n, cross(sub(points[i - 1]!, points[0]!), sub(points[i]!, points[0]!)));
    n = unit(n);
    const first = points.map((p, i) => this.vertex(p, n, uvs[i]!))[0]!;
    for (let i = 2; i < points.length; i++) this.indices.push(first, first + i - 1, first + i);
  }

  /** Flat polygon whose texture lies on it in metres per repeat `size`: `u` and `v` are unit directions. */
  sheet(points: readonly V3[], u: V3, v: V3, size: number, shift: Uv = [0, 0]): void {
    this.face(
      points,
      points.map((p) => [dot(p, u) / size + shift[0], dot(p, v) / size + shift[1]] as const),
    );
  }

  /** Smooth surface through rows of equally many points. It faces cross(along the row, to the next row). */
  grid(rows: readonly (readonly V3[])[], uv: (row: number, i: number) => Uv): void {
    const wide = rows[0]!.length;
    const normals = rows.map((row) => row.map((): V3 => [0, 0, 0]));
    const p = (r: number, i: number): V3 => rows[r]![i]!;
    for (let r = 1; r < rows.length; r++)
      for (let i = 1; i < wide; i++) {
        const n = cross(sub(p(r - 1, i), p(r, i - 1)), sub(p(r, i), p(r - 1, i - 1)));
        for (const [a, b] of [
          [r, i],
          [r - 1, i],
          [r, i - 1],
          [r - 1, i - 1],
        ] as const)
          normals[a]![b] = add(normals[a]![b]!, n);
      }
    // A surface that closes on itself stays smooth there.
    for (const [r, row] of rows.entries()) {
      const gap = sub(row[0]!, row[wide - 1]!);
      if (dot(gap, gap) > 1e-10) continue;
      const n = add(normals[r]![0]!, normals[r]![wide - 1]!);
      normals[r]![0] = normals[r]![wide - 1] = n;
    }
    const first = this.vertices.length / 8;
    for (let r = 0; r < rows.length; r++)
      for (let i = 0; i < wide; i++) this.vertex(p(r, i), unit(normals[r]![i]!), uv(r, i));
    for (let r = 1; r < rows.length; r++)
      for (let i = 1; i < wide; i++) {
        const [a, b] = [first + (r - 1) * wide + i - 1, first + r * wide + i - 1];
        this.indices.push(a, a + 1, b + 1, a, b + 1, b);
      }
  }

  /**
   * A squared timber from a to b with its edges taken off. `u` runs along the grain; every timber gets its own piece of
   * the texture. `size`: metres per repeat.
   */
  beam(a: V3, b: V3, wide: number, high: number, size: number, bevel = 0.012, up: V3 = [0, 1, 0]) {
    const along = sub(b, a);
    const long = Math.hypot(...along);
    const t = scale(along, 1 / long);
    const side = unit(cross(Math.abs(dot(t, up)) > 0.99 ? [1, 0, 0] : up, t));
    const top = cross(t, side);
    const [w, h] = [wide / 2, high / 2];
    const e = Math.min(bevel, w * 0.45, h * 0.45);
    // Round the section, counter-clockwise seen from b.
    const ring: readonly Uv[] =
      e > 0
        ? [
            [w, h - e],
            [w - e, h],
            [e - w, h],
            [-w, h - e],
            [-w, e - h],
            [e - w, -h],
            [w - e, -h],
            [w, e - h],
          ]
        : [
            [w, h],
            [-w, h],
            [-w, -h],
            [w, -h],
          ];
    const put = (from: V3, [x, y]: Uv): V3 => add(from, add(scale(side, x), scale(top, y)));
    // Differs from beam to beam, but not from load to load.
    const luck = Math.abs(Math.sin(a[0] * 12.9 + a[1] * 78.2 + b[2] * 37.7 + b[0] * 4.1)) * 43.7;
    const u = [luck * 3.1, luck * 3.1 + long / size] as const;
    // The corners take the normals of the sides next to them: rounder, and no vertices of their own.
    const shared = ring.length === 8;
    let v = luck;
    let before = -1;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]!;
      const next = v + Math.hypot(q[0] - p[0], q[1] - p[1]) / size;
      if (!shared || i % 2) {
        const n = unit(cross(sub(put(a, q), put(a, p)), t));
        const first = this.vertex(put(a, p), n, [u[0], v]);
        this.vertex(put(a, q), n, [u[0], next]);
        this.vertex(put(b, q), n, [u[1], next]);
        this.vertex(put(b, p), n, [u[1], v]);
        this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
        if (before >= 0 && shared)
          this.indices.push(before + 1, first, first + 3, before + 1, first + 3, before + 2);
        before = first;
      }
      v = next;
    });
    if (shared) {
      // From the last side to the first, where the texture starts again.
      const [p, q] = [ring[0]!, ring[1]!];
      const [from, to] = [unit(side), unit(top)];
      const near = Math.hypot(q[0] - p[0], q[1] - p[1]) / size;
      const first = this.vertex(put(a, p), from, [u[0], luck]);
      this.vertex(put(a, q), to, [u[0], luck + near]);
      this.vertex(put(b, q), to, [u[1], luck + near]);
      this.vertex(put(b, p), from, [u[1], luck]);
      this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    const end = (p: Uv): Uv => [luck + (p[0] / size) * 0.3, luck + p[1] / size];
    this.face(
      ring.map((p) => put(b, p)),
      ring.map(end),
    );
    const back = ring.toReversed();
    this.face(
      back.map((p) => put(a, p)),
      back.map(end),
    );
  }

  /** Box with its middle at `at`, along the local axes, grain along its longest side. */
  box(at: V3, size: V3, repeat: number, bevel = 0.01): void {
    const [w, h, d] = [size[0] / 2, size[1] / 2, size[2] / 2];
    if (w >= h && w >= d)
      this.beam(add(at, [-w, 0, 0]), add(at, [w, 0, 0]), 2 * d, 2 * h, repeat, bevel);
    else if (h >= d)
      this.beam(add(at, [0, -h, 0]), add(at, [0, h, 0]), 2 * d, 2 * w, repeat, bevel, [1, 0, 0]);
    else this.beam(add(at, [0, 0, -d]), add(at, [0, 0, d]), 2 * w, 2 * h, repeat, bevel);
  }

  /** Turned around the vertical through `at`: rows of height and radius, from the bottom up. */
  lathe(at: V3, profile: readonly Uv[], sides: number, size: number): void {
    let along = 0;
    const lengths = profile.map(([y, r], i) => {
      const [py, pr] = profile[i - 1] ?? [y, r];
      return (along += Math.hypot(y - py, r - pr));
    });
    const most = Math.max(...profile.map((p) => p[1]));
    const round = Math.max(1, Math.round((most * Math.PI * 2) / size));
    this.grid(
      profile.map(([y, r]) =>
        Array.from({ length: sides + 1 }, (_, i): V3 => {
          const a = ((i % sides) / sides) * Math.PI * 2;
          return add(at, [Math.sin(a) * r, y, Math.cos(a) * r]);
        }),
      ),
      (r, i) => [(i / sides) * round, lengths[r]! / size],
    );
  }

  /** Any mesh, for example of `Mesher`, with its own UVs. */
  mesh({ vertices: v, indices }: MeshData): void {
    const first = this.vertices.length / 8;
    for (let i = 0; i < v.length; i += 8)
      this.vertex(
        [v[i]!, v[i + 1]!, v[i + 2]!],
        [v[i + 3]!, v[i + 4]!, v[i + 5]!],
        [v[i + 6]!, v[i + 7]!],
      );
    for (const i of indices) this.indices.push(first + i);
  }

  build(): MeshData {
    return { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) };
  }
}
