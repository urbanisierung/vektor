/** A Mesher that builds fast: flat faces are written straight away, only round things are welded. */
import type { MeshData } from "@vektor/engine";
import { Flat, Mesher, type V3 } from "@vektor/shell";

export class Quick extends Flat {
  private readonly round = new Mesher();

  override get triangles(): number {
    return super.triangles + this.round.triangles;
  }

  /** Pipes and lathes come through here. */
  override grid(rows: readonly (readonly V3[])[], closed = false): void {
    this.round.grid(rows, closed);
  }

  override build(crease = 40): MeshData {
    const flat = super.build();
    if (this.round.triangles === 0) return flat;
    const smooth = this.round.build(crease);
    const vertices = new Float32Array(flat.vertices.length + smooth.vertices.length);
    vertices.set(flat.vertices);
    vertices.set(smooth.vertices, flat.vertices.length);
    const indices = new Uint32Array(flat.indices.length + smooth.indices.length);
    indices.set(flat.indices);
    const first = flat.vertices.length / 8;
    for (let i = 0; i < smooth.indices.length; i++)
      indices[flat.indices.length + i] = smooth.indices[i]! + first;
    return { vertices, indices };
  }
}
