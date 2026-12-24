import { isLean, type Engine, type ReflectionProbe } from "@vektor/engine";
import type { Sim } from "@vektor/sim-wasm";
import type { Part } from "../frame";
import { createCars } from "./cars";
import { buildGarage } from "./garage";
import { createGoals } from "./goals";
import { applyEnvironment, createLamps } from "./lamps";
import { createMaterials } from "./materials";
import { createSurfaceTextures } from "./textures";
import { buildStreet, streetParking } from "./street";

const STOREY = 3.4;

/**
 * Everything visible: garage, cars, materials, lights.
 * Owner: ws/content. Entry point and signature stay.
 */
export async function createContent(engine: Engine, sim: Sim): Promise<Part> {
  const materials = createMaterials(engine);
  const { device, quality } = engine.context;
  engine.setMaterialTextures(createSurfaceTextures(device, isLean(quality.tier) ? 512 : 1024));
  buildGarage(engine, sim, materials);
  buildStreet(engine, materials);
  applyEnvironment(engine.environment);
  engine.setReflectionProbes(probes());
  const lamps = createLamps(engine, materials);
  const cars = createCars(engine, materials, streetParking);
  const goals = createGoals(engine, sim, materials);
  return {
    update(frame) {
      lamps.update(frame);
      cars.update(frame);
      goals.update(frame);
    },
  };
}

/** One per deck half. The roof's boxes reach up and out to the surrounding facades. */
function probes(): ReflectionProbe[] {
  return [0, 1, 2, 3].flatMap((deck) =>
    [-1, 1].map((half): ReflectionProbe => {
      const y = deck * STOREY;
      const open = deck === 3;
      const reach = open ? 50 : 32;
      return {
        position: [half * 16, y + 1.5, 0],
        min: [half < 0 ? -reach : 0, y, open ? -40 : -22],
        max: [half < 0 ? 0 : reach, y + (open ? 40 : 3.1), open ? 40 : 22],
      };
    }),
  );
}
