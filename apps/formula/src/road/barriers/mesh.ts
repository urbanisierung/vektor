import type { MeshData } from "@vektor/engine";

export type Point = readonly [number, number, number];

/** Collects triangles. Faces are given counter-clockwise as seen from outside; their normal follows from that. */
export class Mesh {
  private readonly vertices: number[] = [];
  private readonly indices: number[] = [];

  get empty(): boolean {
    return this.indices.length === 0;
  }

  vertex(p: Point, n: Point, u = 0, v = 0): number {
    this.vertices.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v);
    return this.vertices.length / 8 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /** A flat polygon, convex. */
  face(...p: Point[]): void {
    const [a, b, c] = [p[0]!, p[1]!, p[2]!];
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const last = p[p.length - 1]!;
    const d = p.length > 3 ? last : c;
    const [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const size = Math.hypot(x, y, z);
    if (size < 1e-9) return;
    [x, y, z] = [x / size, y / size, z / size];
    const first = this.vertices.length / 8;
    for (const q of p) this.vertex(q, [x, y, z], q[0] + q[2], q[1]);
    for (let i = 2; i < p.length; i++) this.triangle(first, first + i - 1, first + i);
  }

  /** A box along the axes, without the sides named in `open` ("x-", "y-", ...). */
  box(min: Point, max: Point, open = ""): void {
    const [a, b, c] = min;
    const [x, y, z] = max;
    const side = (name: string, ...p: Point[]): void => {
      if (!open.includes(name)) this.face(...p);
    };
    side("x+", [x, b, z], [x, b, c], [x, y, c], [x, y, z]);
    side("x-", [a, b, c], [a, b, z], [a, y, z], [a, y, c]);
    side("y+", [a, y, z], [x, y, z], [x, y, c], [a, y, c]);
    side("y-", [a, b, c], [x, b, c], [x, b, z], [a, b, z]);
    side("z+", [a, b, z], [x, b, z], [x, y, z], [a, y, z]);
    side("z-", [x, b, c], [a, b, c], [a, y, c], [x, y, c]);
  }

  /** A straight tube of `sides` faces, smooth. For `Material.lines`: uv is the radius and the spacing. */
  tube(a: Point, b: Point, radius: number, sides: number, uv?: readonly [number, number]): void {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = Math.hypot(dx, dy, dz);
    if (long < 1e-6) return;
    const t = [dx / long, dy / long, dz / long] as const;
    const up = Math.abs(t[1]) < 0.9 ? ([0, 1, 0] as const) : ([1, 0, 0] as const);
    let p = [
      t[1] * up[2] - t[2] * up[1],
      t[2] * up[0] - t[0] * up[2],
      t[0] * up[1] - t[1] * up[0],
    ] as const;
    const size = Math.hypot(...p);
    p = [p[0] / size, p[1] / size, p[2] / size];
    const q = [
      t[1] * p[2] - t[2] * p[1],
      t[2] * p[0] - t[0] * p[2],
      t[0] * p[1] - t[1] * p[0],
    ] as const;
    const first = this.vertices.length / 8;
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const n: Point = [p[0] * c + q[0] * s, p[1] * c + q[1] * s, p[2] * c + q[2] * s];
      for (const end of [a, b])
        this.vertex(
          [end[0] + n[0] * radius, end[1] + n[1] * radius, end[2] + n[2] * radius],
          n,
          uv ? uv[0] : i / sides,
          uv ? uv[1] : end === a ? 0 : long,
        );
    }
    for (let i = 0; i < sides; i++) {
      const o = first + i * 2;
      const next = first + ((i + 1) % sides) * 2;
      this.triangle(o, next, next + 1);
      this.triangle(o, next + 1, o + 1);
    }
  }

  data(): MeshData {
    return { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) };
  }
}
