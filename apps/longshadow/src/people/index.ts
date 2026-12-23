import { addLight, type Engine, LightKind } from "@vektor/engine";
import { Hero, HeroBit } from "@vektor/longshadow-wasm";
import { Mesher, type Sim } from "@vektor/shell";
import type { Part } from "../game";

/** Tam and everybody else. A figure without limbs until the `people` session. */
export function createPeople(engine: Engine, sim: Sim): Part {
  const coat = new Mesher();
  const up = (profile: [number, number][]) => coat.lathe(profile, 14, [0, 0, 0], "y");
  up([
    [0, 0.05],
    [0.02, 0.28],
    [0.9, 0.2],
    [1.35, 0.22],
    [1.48, 0.07],
  ]);
  up([
    [1.44, 0.06],
    [1.5, 0.11],
    [1.62, 0.11],
    [1.66, 0.3],
    [1.68, 0.3],
    [1.72, 0.12],
    [1.8, 0.02],
  ]);
  const transforms = engine.createTransforms(1);
  engine.addBatch({
    mesh: engine.addMesh(coat.build(35)),
    material: engine.addMaterial({ baseColor: [0.34, 0.2, 0.1], roughness: 0.85 }),
    transforms,
    instances: new Uint32Array([0]),
  });
  const m = new Float32Array(16);
  m[5] = m[15] = 1;
  return {
    update() {
      const { floats } = sim;
      const yaw = floats[Hero.yaw]!;
      m[0] = m[10] = Math.cos(yaw);
      m[8] = Math.sin(yaw);
      m[2] = -m[8];
      for (let c = 0; c < 3; c++) m[12 + c] = floats[Hero.pos + c]!;
      transforms.write(m);
      engine.lights.count = 0;
      if (floats[Hero.lamp]) {
        // On her belt, or where she set it down.
        const set = (floats[Hero.bits]! & HeroBit.lampSet) !== 0;
        const at = set ? Hero.lampPos : Hero.pos;
        LAMP.position[0] = floats[at]!;
        LAMP.position[1] = floats[at + 1]! + (set ? 0.25 : 1);
        LAMP.position[2] = floats[at + 2]!;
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
