import {
  type Batch,
  type Character,
  type EngineContext,
  type MaterialId,
  type MeshId,
  type SkinDesc,
  type SkinId,
  type Transforms,
} from "../api";
import { type Scene } from "./scene";

export function createSkin(_ctx: EngineContext, scene: Scene) {
  const skins: { mesh: MeshId; bones: number }[] = [];
  const all: {
    character: Character;
    transforms: Transforms;
    batch: Batch;
    root: Float32Array<ArrayBuffer>;
  }[] = [];
  return {
    addSkin({ mesh, joints, weights, bones }: SkinDesc): SkinId {
      const count = (mesh.vertices.length / 8) * 4;
      if (joints.length !== count || weights.length !== count)
        throw new RangeError("a skin needs four joints and weights per vertex");
      skins.push({ mesh: scene.addMesh(mesh), bones });
      return (skins.length - 1) as SkinId;
    },
    addCharacter(id: SkinId, material: MaterialId): Character {
      const skin = skins[id];
      if (!skin) throw new RangeError("unknown skin");
      const matrices = new Float32Array(skin.bones * 16);
      for (let i = 0; i < matrices.length; i += 16)
        matrices[i] = matrices[i + 5] = matrices[i + 10] = matrices[i + 15] = 1;
      const transforms = scene.createTransforms(1);
      const root = matrices.subarray(0, 16);
      // Twice, so that it does not count as part of the static scene.
      transforms.write(root);
      transforms.write(root);
      const batch = scene.addBatch({
        mesh: skin.mesh,
        material,
        transforms,
        instances: new Uint32Array([0]),
      });
      const character: Character = { visible: true, matrices };
      all.push({ character, transforms, batch, root });
      return character;
    },
    update(): void {
      for (const { character, transforms, batch, root } of all) {
        batch.visible = character.visible;
        transforms.write(root);
      }
    },
  };
}
