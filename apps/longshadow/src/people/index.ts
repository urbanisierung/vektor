import type { Engine } from "@vektor/engine";
import { Hero, type Valley } from "@vektor/longshadow-wasm";
import type { Sim } from "@vektor/shell";
import type { Part } from "../game";
import { lightLamp } from "../skylamp";
import { createMaterials } from "./actor";
import { createTam } from "./tam";

/** Tam and everybody else. */
export function createPeople(engine: Engine, sim: Sim, valley: Valley): Part {
  const materials = createMaterials(engine);
  const ground = (x: number, y: number, z: number): number => {
    const far = valley.ray(x, y + 0.6, z, 0, -1, 0, 1.6);
    // Over an edge the foot stays level with the body.
    return far >= 1.6 ? y : y + 0.6 - far;
  };
  const tam = createTam(engine, materials, { ground, ray: valley.ray });
  return {
    update(dt, time) {
      tam.update(sim.floats, dt, time);
      engine.lights.count = 0;
      if (sim.floats[Hero.lamp]) {
        lightLamp(engine, tam.light[0]!, tam.light[1]!, tam.light[2]!, time);
      }
    },
  };
}
