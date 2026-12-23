/** Ground, grass, water and characters of open worlds. See README.md. */
import { type EngineContext, type Feature, type Stats } from "../api";
import { createGrass } from "./grass";
import { type Scene } from "./scene";
import { createSkin } from "./skin";
import { createTerrain } from "./terrain";
import { createWater } from "./water";

export function createOutdoor(ctx: EngineContext, scene: Scene, stats: Stats) {
  const terrain = createTerrain(ctx, scene, stats);
  const grass = createGrass(ctx, scene);
  const water = createWater(ctx, scene);
  const skin = createSkin(ctx, scene);
  const feature: Feature = {
    name: "outdoor",
    passes: {
      simulate(frame) {
        water.update();
        skin.update(frame);
      },
    },
    destroy() {
      skin.destroy();
      terrain.destroy();
    },
  };
  return {
    feature,
    /** Null without a terrain. */
    get ground() {
      return terrain.ground;
    },
    setTerrain: terrain.set,
    setGrass: grass.set,
    addWater: water.add,
    addSkin: skin.addSkin,
    addCharacter: skin.addCharacter,
  };
}
