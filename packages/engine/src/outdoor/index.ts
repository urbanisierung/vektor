/** Ground, grass, water and characters of open worlds. See README.md. */
import { type EngineContext, type Feature, type Stats, type Terrain } from "../api";
import { createBeyond } from "./beyond";
import { createGrass } from "./grass";
import { type Scene } from "./scene";
import { createSkin } from "./skin";
import { createTerrain } from "./terrain";
import { createWater } from "./water";

export function createOutdoor(ctx: EngineContext, scene: Scene, stats: Stats) {
  const terrain = createTerrain(ctx, scene, stats);
  const beyond = createBeyond(ctx, scene, stats, () => terrain.ground);
  const grass = createGrass(ctx, scene);
  const water = createWater(ctx, scene);
  const skin = createSkin(ctx, scene);
  const feature: Feature = {
    name: "outdoor",
    destroy: skin.destroy,
    passes: {
      simulate(frame) {
        water.update();
        skin.update(frame);
      },
    },
    destroy() {
      beyond.destroy();
      terrain.destroy();
    },
  };
  return {
    feature,
    setTerrain(desc: Terrain | null): void {
      terrain.set(desc);
      beyond.set(desc);
    },
    setGrass: grass.set,
    addWater: water.add,
    addSkin: skin.addSkin,
    addCharacter: skin.addCharacter,
  };
}
