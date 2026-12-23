import { BEAM_FLOATS, type BatchDesc, type Engine, type MeshData } from "@vektor/engine";
import {
  LAYOUT,
  Match,
  TERMINALS,
  Role,
  Rover,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  TURRETS,
} from "@vektor/heist-wasm";
import type { GameFrame, Sim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { createDrones } from "./drones";
import { Kit, type Part } from "./kit";
import { createRovers } from "./rovers";
import { createTerminals } from "./terminals";
import { createTurrets } from "./turrets";

function stub() {
  const meshes: MeshData[] = [];
  const batches: (BatchDesc & { visible: boolean })[] = [];
  const written: Float32Array[] = [];
  const engine = {
    lights: { data: new Float32Array(256 * 16), count: 0 },
    beams: { data: new Float32Array(128 * BEAM_FLOATS), count: 0 },
    effects: { emit: () => {}, skid: () => {} },
    addMaterial: () => 0,
    addMesh: (data: MeshData) => meshes.push(data) - 1,
    createTransforms: () => ({ write: (m: Float32Array) => written.push(m) }),
    addBatch: (desc: BatchDesc) => {
      const batch = { ...desc, visible: true };
      batches.push(batch);
      return batch;
    },
  } as unknown as Engine;
  const sim = {
    floats: new Float32Array(LAYOUT.floats),
    words: new Uint32Array(LAYOUT.words),
    view: () => {},
  } as unknown as Sim;
  return { engine, sim, kit: new Kit(engine), meshes, batches, written };
}

function run(engine: Engine, sim: Sim, part: Part, time: number): void {
  engine.lights.count = 0;
  engine.beams.count = 0;
  part.update({ engine, sim, dt: 1 / 60, time, cues: 0 } as GameFrame);
}

/** Largest distance from the origin per axis. */
function reach(meshes: readonly MeshData[]): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  for (const { vertices } of meshes)
    for (let i = 0; i < vertices.length; i += 8)
      for (let a = 0; a < 3; a++) out[a] = Math.max(out[a]!, Math.abs(vertices[i + a]!));
  return out;
}

function budget(meshes: readonly MeshData[], most: number): void {
  for (const m of meshes) {
    expect(m.indices.length / 3).toBeLessThanOrEqual(most);
    expect(m.vertices.every(Number.isFinite)).toBe(true);
  }
}

function place(floats: Float32Array, seat: number): number {
  const at = seat * SEAT_STRIDE;
  floats[at + Seat.role] = Role.drone;
  floats[at + Seat.alive] = 1;
  floats[at + Seat.health] = 1;
  floats[at + Seat.rot + 3] = 1;
  return at;
}

test("a drone fits its sphere and every matrix stays finite, alive or wrecked", () => {
  const { engine, sim, kit, meshes, written } = stub();
  const drones = createDrones(kit, sim);
  // Without the unit disc of the rotors, which sit around their hubs.
  const [x, y, z] = reach(meshes);
  expect(Math.max(x, z)).toBeLessThan(0.3);
  expect(y).toBeLessThan(0.12);
  // What one drone draws at most: the last mesh is the cloaked outline, drawn instead of the rest.
  const rotors = meshes.slice(9, 12);
  const triangles = [...meshes.slice(0, -1), ...rotors, ...rotors, ...rotors].reduce(
    (sum, m) => sum + m.indices.length / 3,
    0,
  );
  expect(triangles).toBeLessThanOrEqual(14_000);
  budget(meshes, 12_000);
  const at = place(sim.floats, 0);
  run(engine, sim, drones, 0);
  sim.floats[at + Seat.alive] = 0;
  run(engine, sim, drones, 1);
  expect(written.every((m) => m.every(Number.isFinite))).toBe(true);
});

test("a cloaked drone gives no light; a hidden one keeps only its headlight", () => {
  const { engine, sim, kit } = stub();
  const drones = createDrones(kit, sim);
  const at = place(sim.floats, 2);
  run(engine, sim, drones, 0);
  expect(engine.lights.count).toBe(2);
  drones.hidden.seat = 2;
  run(engine, sim, drones, 0.1);
  expect(engine.lights.count).toBe(1);
  sim.floats[at + Seat.cloaked] = 1;
  run(engine, sim, drones, 0.2);
  expect(engine.lights.count).toBe(0);
});

test("a rover's wheels stand on the floor", () => {
  const { engine, sim, kit, meshes, written } = stub();
  const rovers = createRovers(kit, sim);
  budget(meshes, 8000);
  sim.floats[ROVERS_AT + Rover.rot + 3] = 1;
  sim.floats[ROVERS_AT + Rover.pos + 1] = 0.34;
  sim.floats.set([0.25, 0.25, 0.25, 0.25], ROVERS_AT + Rover.wheels);
  run(engine, sim, rovers, 0);
  run(engine, sim, rovers, 0.5);
  // The second transforms are the wheels': the axle is one radius above the floor.
  const wheels = written[written.length - 4]!;
  for (let i = 0; i < 4; i++) expect(wheels[i * 16 + 13]).toBeCloseTo(0.09, 3);
  expect(engine.lights.count).toBe(1);
  expect(written.every((m) => m.every(Number.isFinite))).toBe(true);
});

/** Beams thicker than `from` metres this frame. */
function beams(engine: Engine, from: number): number {
  let n = 0;
  for (let i = 0; i < engine.beams.count; i++)
    if (engine.beams.data[i * BEAM_FLOATS + 3]! > from) n++;
  return n;
}

test("a shot shows its beam once, and not for the count found at the start", () => {
  const { engine, sim, kit, meshes, written } = stub();
  sim.floats.set([1, 5.7, 2], GUNS_AT + Gun.pos);
  sim.floats[GUNS_AT + Gun.shots] = 3;
  const turrets = createTurrets(kit, sim);
  budget(meshes, 8000);
  const thick = (time: number): number => {
    run(engine, sim, turrets, time);
    return beams(engine, 0.01);
  };
  expect(thick(0)).toBe(0);
  sim.floats[GUNS_AT + Gun.shots] = 4;
  expect(thick(1)).toBe(1);
  expect(thick(1.05)).toBe(1);
  expect(thick(1.1)).toBe(0);
  expect(written.every((m) => m.every(Number.isFinite))).toBe(true);
});

test("an operated rover's head has a sight with a dot", () => {
  const { engine, sim, kit } = stub();
  const turrets = createTurrets(kit, sim);
  const at = GUNS_AT + TURRETS * GUN_STRIDE;
  sim.floats.set([1, 0.68, 2], at + Gun.pos);
  run(engine, sim, turrets, 0);
  expect(engine.beams.count).toBe(1);
  sim.floats[at + Gun.operator] = 1;
  run(engine, sim, turrets, 0.1);
  expect(engine.beams.count).toBe(2);
  expect(beams(engine, 0.008)).toBe(1);
});

test("a terminal fills its block down to the floor and shows its percent in segments", () => {
  const { engine, sim, kit, meshes, written } = stub();
  const terminal = createTerminals(kit, sim);
  sim.words[Match.terminals] = 45;
  run(engine, sim, terminal, 0);
  expect(engine.lights.count).toBe(TERMINALS);
  const shown = written[0]!.filter((v, i) => i % 16 === 15 && v === 1).length;
  // Per screen 12 bars, 18 dashes and the segments; "45" has a gauge and 9, "0" has 6.
  expect(shown).toBe(2 * (12 + 18 + 1 + 9) + 2 + 4 * (2 * (12 + 18 + 6) + 2));
  expect(written.every((m) => m.every(Number.isFinite))).toBe(true);
  kit.flush();
  budget(meshes, 30_000);
  let low = Infinity;
  for (const { vertices } of meshes.slice(1))
    for (let i = 1; i < vertices.length; i += 8) low = Math.min(low, vertices[i]!);
  // The lowest floor terminals stand on is the ground.
  expect(low).toBeCloseTo(0, 2);
});
