/** The ghost of a drive: a car of light without shadow, that nobody touches. */
import { carBody } from "@vektor/client/car-body";
import { compose } from "@vektor/engine";
import { Own, Word } from "@vektor/greenwave-wasm";
import type { Part, Stage } from "../part";
import { along } from "../street/along";
import { type Ghost, ghostAt } from "./ghost";

export interface Phantom extends Part {
  ghost: Ghost | null;
}

/** Of the body's origin over the road. */
const HIGH = 0.68;
const ONE = [1, 1, 1] as const;

export function createPhantom({ engine, course, sim }: Stage): Phantom {
  const road = along(course);
  const transforms = engine.createTransforms(1);
  const matrix = new Float32Array(16);
  const body = carBody();
  const light = engine.addMaterial({
    baseColor: [0.02, 0.1, 0.09],
    emissive: [0.05, 0.75, 0.6],
    roughness: 0.3,
    opacity: 0.35,
  });
  const batches = [body.paint, body.trim].map((mesh) =>
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(34)),
      material: light,
      transforms,
      instances: Uint32Array.of(0),
      castsShadow: false,
    }),
  );
  const [at, q, pos] = [new Float64Array(3), new Float64Array(4), new Float64Array(3)];
  const spots = new Float32Array(6);
  const part: Phantom = {
    ghost: null,
    update() {
      const time = sim.floats[Own.time]!;
      const on = !!part.ghost && sim.words[Word.race]! > 0 && ghostAt(part.ghost, time, at);
      for (const batch of batches) batch.visible = on;
      if (!on) return;
      spots.set([at[0]!, at[1]!, at[0]! - 1.4, at[1]!, at[0]! + 1.4, at[1]!]);
      const p = road.at(spots);
      const [dx, dy, dz] = [p[16]! - p[8]!, p[17]! - p[9]!, p[18]! - p[10]!];
      // -z of the model goes ahead.
      const yaw = Math.atan2(-dx, -dz) + at[2]!;
      const pitch = Math.atan2(dy, Math.hypot(dx, dz));
      const [sy, cy, sx, cx] = [
        Math.sin(yaw / 2),
        Math.cos(yaw / 2),
        Math.sin(pitch / 2),
        Math.cos(pitch / 2),
      ];
      q[0] = cy * sx;
      q[1] = sy * cx;
      q[2] = -sy * sx;
      q[3] = cy * cx;
      pos[0] = p[0]!;
      pos[1] = p[1]! + HIGH;
      pos[2] = p[2]!;
      compose(matrix, 0, pos, q, ONE);
      transforms.write(matrix);
    },
  };
  return part;
}
