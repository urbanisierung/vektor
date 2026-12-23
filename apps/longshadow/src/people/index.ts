import { addLight, type Engine, LightKind } from "@vektor/engine";
import { Hero, type Valley } from "@vektor/longshadow-wasm";
import type { Sim } from "@vektor/shell";
import type { Part } from "../game";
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
        LAMP.position[0] = tam.light[0]!;
        LAMP.position[1] = tam.light[1]!;
        LAMP.position[2] = tam.light[2]!;
        addLight(engine.lights, LAMP);
      }
    },
  };
}

const LAMP = {
  kind: LightKind.point,
  position: [0, 0, 0] as [number, number, number],
  direction: [0, -1, 0] as const,
  color: [9, 5.2, 2.2] as const,
  range: 14,
};
