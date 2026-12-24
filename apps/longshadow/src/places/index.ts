import type { Engine } from "@vektor/engine";
import {
  HELD_STRIDE,
  MAX_HELD,
  Place,
  SolidKind,
  THING_STRIDE,
  THINGS_AT,
  type Valley,
} from "@vektor/longshadow-wasm";
import { Mesher, type Sim, solidsMesh } from "@vektor/shell";
import type { Part } from "../game";
import { runNow, type Steps } from "../steps";
import { buildBurn, createBurn } from "./burn";
import { createGlasswater } from "./glasswater";
import { buildCorrie, createCorrie } from "./corrie";
import { createHaverley } from "./haverley";
import { createHeliographs, HILLTOPS } from "./heliographs";
import { chooseLevels } from "./kit";
import { createMinutes } from "./kit/minutes";
import { createHeld } from "./kit/east";
import { thingMatrix } from "./matrix";
import { buildNeedle, createNeedle } from "./needle";
import { createSallow } from "./sallow";
import { createStair } from "./stair";
import { createSaltreach } from "./saltreach";

const COLORS: Readonly<Record<number, readonly [number, number, number]>> = {
  [SolidKind.stone]: [0.3, 0.28, 0.25],
  [SolidKind.wood]: [0.2, 0.14, 0.09],
  [SolidKind.plaster]: [0.55, 0.5, 0.42],
  [SolidKind.thatch]: [0.26, 0.2, 0.11],
  [SolidKind.bronze]: [0.16, 0.27, 0.22],
};
const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/**
 * Places that draw themselves, by their index in `Place`. Each gets what the simulation built, and may leave out what it
 * draws only in `update`. The others are shown as plain boxes.
 */
export const FINISHED: Readonly<
  Record<number, (engine: Engine, sim: Sim, valley: Valley) => Part>
> = {
  [Place.haverley]: createHaverley,
  [Place.glasswater]: createGlasswater,
  [Place.needle]: createNeedle,
  [Place.burn]: createBurn,
  [Place.stair]: createStair,
  [Place.sallow]: createSallow,
  [Place.corrieWood]: createCorrie,
  [Place.saltreach]: createSaltreach,
};

/** Those that take long build in steps. */
const STEPPED: Readonly<Record<number, (...of: [Engine, Sim, Valley]) => Steps<Part>>> = {
  [Place.needle]: buildNeedle,
  [Place.burn]: buildBurn,
  [Place.corrieWood]: buildCorrie,
};

const plain = (place: number): boolean => place !== HILLTOPS && !(place in FINISHED);

/** What is built, and the held things. */
export const createPlaces = (engine: Engine, sim: Sim, valley: Valley): Part =>
  runNow(buildPlaces(engine, sim, valley));

/** `createPlaces`, one place after the other; `progress` hears the share that is done. */
export function* buildPlaces(
  engine: Engine,
  sim: Sim,
  valley: Valley,
  progress?: (share: number) => void,
): Steps<Part> {
  const finished = Object.entries(FINISHED);
  const parts: Part[] = [];
  for (const [place, create] of finished) {
    const stepped = STEPPED[Number(place)];
    parts.push(stepped ? yield* stepped(engine, sim, valley) : create(engine, sim, valley));
    progress?.(parts.length / finished.length);
    yield;
  }
  parts.push(createMinutes(engine, sim, valley));
  parts.push(createHeliographs(engine, sim, valley));
  parts.push(createHeld(engine, sim, valley));
  const still = engine.createTransforms(1);
  still.write(IDENTITY);
  for (const kind of Object.values(SolidKind)) {
    const mesh = solidsMesh(sim.solids, (k, room) => (k & 7) === kind && plain(room));
    if (!mesh) continue;
    const material = engine.addMaterial({ baseColor: COLORS[kind]!, roughness: 0.9 });
    const batch = { mesh: engine.addMesh(mesh), material, transforms: still };
    engine.addBatch({ ...batch, instances: new Uint32Array([0]) });
  }

  const count = Math.min(MAX_HELD, valley.held.length / HELD_STRIDE);

  const box = new Mesher();
  box.box([0, 0, 0], [0.5, 0.5, 0.5], 0.12);
  const moving = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  const material = engine.addMaterial({ baseColor: [0.36, 0.4, 0.45], roughness: 0.6 });
  const mesh = engine.addMesh(box.build(30));
  const instances = Uint32Array.from({ length: count }, (_, i) => i);
  engine.addBatch({ mesh, material, transforms: moving, instances });
  return {
    update(dt, time) {
      chooseLevels(engine);
      for (const part of parts) part.update(dt, time);
      for (let i = 0; i < count; i++) {
        // Those with a look of their own are drawn by their place; all zeros draw nothing.
        if (valley.held[i * HELD_STRIDE + 8]! !== 0) continue;
        thingMatrix(matrices, i * 16, sim.floats, THINGS_AT + i * THING_STRIDE);
        for (let c = 0; c < 12; c++)
          matrices[i * 16 + c]! *= valley.held[i * HELD_STRIDE + 5 + (c >> 2)]!;
      }
      moving.write(matrices);
    },
  };
}
