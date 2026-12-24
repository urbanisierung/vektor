/** One mesh many times: beads and leaves on frames, tacks, spheres. */
import type { Batch, MaterialId, MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Kit } from "../look/kit";

/** Writes a matrix whose axes are `x`, `y`, `z` (scaled as wanted), at `at`. */
export function basis(x: V3, y: V3, z: V3, at: V3): number[] {
  return [...x, 0, ...y, 0, ...z, 0, ...at, 1];
}

export class Instances {
  private readonly lists = new Map<
    string,
    { material: MaterialId; room: number; data: number[] }
  >();
  constructor(
    readonly kit: Kit,
    readonly mesh: MeshData,
    readonly shadow = false,
  ) {}

  add(material: MaterialId, room: number, matrix: readonly number[]): void {
    const key = `${material}:${room}`;
    let list = this.lists.get(key);
    if (!list) this.lists.set(key, (list = { material, room, data: [] }));
    for (const v of matrix) list.data.push(v);
  }

  flush(): Batch[] {
    const { engine } = this.kit;
    if (this.lists.size === 0) return [];
    const mesh = engine.addMesh(this.mesh);
    return [...this.lists.values()].map(({ material, room, data }) => {
      const count = data.length / 16;
      const transforms = engine.createTransforms(count);
      transforms.write(new Float32Array(data));
      const batch = engine.addBatch({
        mesh,
        material,
        transforms,
        instances: Uint32Array.from({ length: count }, (_, i) => i),
        castsShadow: this.shadow,
        ...(room < 0 ? {} : { room }),
      });
      this.kit.mark(batch, room);
      return batch;
    });
  }
}
