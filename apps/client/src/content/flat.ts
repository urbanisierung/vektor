/**
 * A Mesher for flat shaded geometry: it writes vertices straight away instead of welding them, which
 * is many times faster to build. `tri` and `face` behave like the base class, so boxes and prisms work.
 * Round things (pipes, lathes) want the welding base class.
 */
import type { MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "./mesh";

export class Flat extends Mesher {
  private readonly data: number[] = [];
  private readonly order: number[] = [];

  override get triangles(): number {
    return this.order.length / 3;
  }

  override tri(a: V3, b: V3, c: V3): void {
    this.fan([a, b, c], false);
  }

  override face(points: readonly V3[], out: V3): void {
    this.fan(points, true, out);
  }

  override build(): MeshData {
    return { vertices: new Float32Array(this.data), indices: new Uint32Array(this.order) };
  }

  /** Triangle fan with one normal, turned towards `out` when asked. */
  private fan(points: readonly V3[], orient: boolean, out: V3 = [0, 0, 0]): void {
    const a = points[0];
    if (!a) return;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let i = 2; i < points.length; i++) {
      const b = points[i - 1] as V3;
      const c = points[i] as V3;
      const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      nx += uy * vz - uz * vy;
      ny += uz * vx - ux * vz;
      nz += ux * vy - uy * vx;
    }
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-8) return;
    const flip = orient && nx * out[0] + ny * out[1] + nz * out[2] < 0;
    const scale = (flip ? -1 : 1) / length;
    [nx, ny, nz] = [nx * scale, ny * scale, nz * scale];
    const [ax, ay, az] = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
    const main = ay >= ax && ay >= az ? 1 : ax >= az ? 0 : 2;
    const ids: number[] = [];
    const put = (i: number): void => {
      let id = ids[i];
      if (id === undefined) {
        const [x, y, z] = points[i] as V3;
        id = this.data.length / 8;
        this.data.push(x, y, z, nx, ny, nz, main === 0 ? z : x, main === 1 ? z : y);
        ids[i] = id;
      }
      this.order.push(id);
    };
    for (let i = 2; i < points.length; i++) {
      const b = points[i - 1] as V3;
      const c = points[i] as V3;
      const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const area = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz;
      if (Math.abs(area) < 1e-8) continue;
      put(0);
      put(flip ? i : i - 1);
      put(flip ? i - 1 : i);
    }
  }
}
