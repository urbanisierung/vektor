import type { Engine } from "@vektor/engine";
import { Plane } from "@vektor/hudson-wasm";
import { Flat, type Sim } from "@vektor/shell";
import type { Part } from "../game";
import { turned } from "./camera";

/** Boxes in place of an aircraft, in the sizes that the sim flies. Plain, see docs/plan/hudson/aircraft.md. */
export function createAircraft(engine: Engine, sim: Sim): Part {
  const { floats } = sim;
  const matrix = new Float32Array(16);
  const transforms = engine.createTransforms(1);
  const part = (
    color: [number, number, number],
    boxes: readonly (readonly [number, number, number, number, number, number])[],
  ): void => {
    const mesh = new Flat();
    for (const [x, y, z, w, h, d] of boxes) mesh.box([x, y, z], [w / 2, h / 2, d / 2]);
    engine.addBatch({
      mesh: engine.addMesh(mesh.build()),
      material: engine.addMaterial({ baseColor: color, roughness: 0.35, clearcoat: 0.6 }),
      transforms,
      instances: new Uint32Array([0]),
    });
  };
  part(
    [0.75, 0.76, 0.78],
    [
      [0, 0, -0.4, 1.1, 1.3, 3.6],
      [0, 0.15, 3.2, 0.5, 0.6, 3.8],
      [0, 0.85, -0.2, 11, 0.16, 1.5],
      [0, 0.3, 4.7, 3.4, 0.08, 0.9],
    ],
  );
  part(
    [0.6, 0.06, 0.04],
    [
      [0, 1, 4.7, 0.1, 1.3, 1],
      [0, -0.05, -2.3, 0.9, 0.9, 0.3],
    ],
  );
  part(
    [0.02, 0.02, 0.02],
    [
      [0, -1.05, -1.6, 0.15, 0.5, 0.5],
      [-1.3, -1.05, 0.45, 0.15, 0.5, 0.5],
      [1.3, -1.05, 0.45, 0.15, 0.5, 0.5],
    ],
  );
  const axis = new Float32Array(3);
  return {
    update() {
      for (let a = 0; a < 3; a++) {
        turned(axis, floats, a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0);
        matrix.set(axis, a * 4);
        matrix[12 + a] = floats[Plane.pos + a]!;
      }
      matrix[15] = 1;
      transforms.write(matrix);
    },
  };
}
