/** Adds world-space meshes: one instance each, with the identity matrix. */
import type { Engine, MaterialId, MeshData } from "@vektor/engine";

export interface Static {
  material: MaterialId;
  data: MeshData;
  shadow?: boolean;
}

export function identityBatch(engine: Engine, meshes: readonly Static[]): void {
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const instances = new Uint32Array([0]);
  for (const { material, data, shadow } of meshes) {
    engine.addBatch({
      mesh: engine.addMesh(data),
      material,
      transforms,
      instances,
      castsShadow: shadow ?? true,
    });
  }
}
