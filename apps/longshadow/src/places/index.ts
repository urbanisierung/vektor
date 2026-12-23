import type { Engine } from "@vektor/engine";
import {
  HELD_STRIDE,
  MAX_HELD,
  SolidKind,
  Thing,
  THING_STRIDE,
  THINGS_AT,
  type Valley,
} from "@vektor/longshadow-wasm";
import { Mesher, type Sim, solidsMesh } from "@vektor/shell";
import type { Part } from "../game";

const COLORS: Readonly<Record<number, readonly [number, number, number]>> = {
  [SolidKind.stone]: [0.3, 0.28, 0.25],
  [SolidKind.wood]: [0.2, 0.14, 0.09],
  [SolidKind.plaster]: [0.55, 0.5, 0.42],
  [SolidKind.thatch]: [0.26, 0.2, 0.11],
  [SolidKind.bronze]: [0.16, 0.27, 0.22],
};
const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** Whether a place (`Solid.room`, the index in `Place`) still has the plain look. */
const plain = (_place: number): boolean => true;

/** Writes place and turn of a held thing as a matrix. */
export function thingMatrix(out: Float32Array, o: number, floats: Float32Array, at: number): void {
  const x = floats[at + Thing.turn]!;
  const y = floats[at + Thing.turn + 1]!;
  const z = floats[at + Thing.turn + 2]!;
  const w = floats[at + Thing.turn + 3]!;
  out[o] = 1 - 2 * (y * y + z * z);
  out[o + 1] = 2 * (x * y + z * w);
  out[o + 2] = 2 * (x * z - y * w);
  out[o + 4] = 2 * (x * y - z * w);
  out[o + 5] = 1 - 2 * (x * x + z * z);
  out[o + 6] = 2 * (y * z + x * w);
  out[o + 8] = 2 * (x * z + y * w);
  out[o + 9] = 2 * (y * z - x * w);
  out[o + 10] = 1 - 2 * (x * x + y * y);
  for (let c = 0; c < 3; c++) out[o + 12 + c] = floats[at + c]!;
  out[o + 15] = 1;
}

/** What is built, and the held things. */
export function createPlaces(engine: Engine, sim: Sim, valley: Valley): Part {
  const still = engine.createTransforms(1);
  still.write(IDENTITY);
  for (const kind of Object.values(SolidKind)) {
    const mesh = solidsMesh(sim.solids, (k, room) => k === kind && plain(room));
    if (!mesh) continue;
    const material = engine.addMaterial({ baseColor: COLORS[kind]!, roughness: 0.9 });
    const batch = { mesh: engine.addMesh(mesh), material, transforms: still };
    engine.addBatch({ ...batch, instances: new Uint32Array([0]) });
  }

  const count = Math.min(MAX_HELD, valley.held.length / HELD_STRIDE);
  if (count === 0) return { update() {} };
  const box = new Mesher();
  box.box([0, 0, 0], [0.5, 0.5, 0.5], 0.12);
  const moving = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  const material = engine.addMaterial({ baseColor: [0.36, 0.4, 0.45], roughness: 0.6 });
  const mesh = engine.addMesh(box.build(30));
  const instances = Uint32Array.from({ length: count }, (_, i) => i);
  engine.addBatch({ mesh, material, transforms: moving, instances });
  return {
    update() {
      for (let i = 0; i < count; i++) {
        thingMatrix(matrices, i * 16, sim.floats, THINGS_AT + i * THING_STRIDE);
        for (let c = 0; c < 12; c++)
          matrices[i * 16 + c]! *= valley.held[i * HELD_STRIDE + 5 + (c >> 2)]!;
      }
      moving.write(matrices);
    },
  };
}
