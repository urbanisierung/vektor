import { type EngineContext, type Transforms, type Water, type WaterDesc } from "../api";
import { IDENTITY, type Scene } from "./scene";

export function createWater(_ctx: EngineContext, scene: Scene) {
  let place: Transforms | undefined;
  const all: { water: Water; batch: { visible: boolean } }[] = [];
  return {
    add({ mesh, clarity = [0.35, 0.55, 0.6] }: WaterDesc): Water {
      if (!place) {
        place = scene.createTransforms(1);
        place.write(IDENTITY);
      }
      const material = scene.addMaterial({ baseColor: clarity, roughness: 0.05, opacity: 0.6 });
      const batch = scene.addBatch({
        mesh: scene.addMesh(mesh),
        material,
        transforms: place,
        instances: new Uint32Array([0]),
        castsShadow: false,
      });
      const water: Water = { visible: true, held: 0 };
      all.push({ water, batch });
      return water;
    },
    update(): void {
      for (const { water, batch } of all) batch.visible = water.visible;
    },
  };
}
