/** Everything alive and everything that shines: trees, lamps, signs, birds, boats, animals, smoke. */
import type { Town } from "../city/town";
import type { Setup } from "../game";
import type { Sky } from "../view/sky";
import { createLamps } from "./lamps";
import type { Living } from "./part";
import { createSigns } from "./signs";
import { createTrees } from "./trees";
import { createWild } from "./wild";

export function createLife(setup: Setup, sky: Sky, town: Town): Required<Living> {
  const parts = [
    createTrees(setup, sky, town.places),
    createLamps(setup, sky),
    createSigns(setup, sky),
    createWild(setup, sky),
  ];
  return {
    update(dt, time) {
      for (let i = 0; i < parts.length; i++) parts[i]!.update(dt, time);
    },
    async settle() {
      for (const part of parts) await part.settle?.();
    },
  };
}
