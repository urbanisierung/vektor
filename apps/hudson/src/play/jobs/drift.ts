/** What a search looks for: a string of orange floats on the water. */
import type { Engine } from "@vektor/engine";
import { sphere } from "@vektor/engine/meshes";
import type { Part } from "../../game";
import type { Stop } from "./job";

const COUNT = 16;
/** Metres between two of them. */
const APART = 5;

/** `stop`: the one that is looked for, or null. */
export function createDrift(engine: Engine, stop: () => Stop | null): Part {
  const transforms = engine.createTransforms(COUNT);
  engine.addBatch({
    mesh: engine.addMesh(sphere(1.3, 12)),
    material: engine.addMaterial({
      baseColor: [0.9, 0.22, 0.02],
      emissive: [0.5, 0.1, 0.005],
      roughness: 0.45,
    }),
    transforms,
    instances: new Uint32Array(Array.from({ length: COUNT }, (_, i) => i)),
    castsShadow: false,
  });
  const matrices = new Float32Array(COUNT * 16);
  let shown = false;
  return {
    update(_, time): void {
      const at = stop();
      if (!at) {
        if (shown) transforms.write(matrices.fill(0));
        shown = false;
        return;
      }
      shown = true;
      for (let i = 0; i < COUNT; i++) {
        const o = i * 16;
        const along = (i - COUNT / 2) * APART;
        matrices[o] = matrices[o + 5] = matrices[o + 10] = matrices[o + 15] = 1;
        // It hangs in a slow curve and rides on the swell.
        matrices[o + 12] = at.x + along;
        matrices[o + 13] = at.y + 0.35 + 0.25 * Math.sin(time * 1.3 + i * 0.8);
        matrices[o + 14] = at.z + 16 * Math.sin(i * 0.33 + time * 0.03);
      }
      transforms.write(matrices);
    },
  };
}
