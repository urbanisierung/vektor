import { BEAM_FLOATS, type BatchDesc, type Engine, type MeshData } from "@vektor/engine";
import {
  LAYOUT,
  Match,
  Role,
  Rover,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  TERMINALS_AT,
  Turret,
  TURRETS_AT,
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
  const [x, y, z] = reach(meshes);
  expect(Math.max(x, z)).toBeLessThan(0.3);
  expect(y).toBeLessThan(0.12);
  budget(meshes, 12000);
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

test("a rover keeps to its size", () => {
  const { engine, sim, kit, meshes, written } = stub();
  const rovers = createRovers(kit, sim);
  const [x, y, z] = reach(meshes);
  expect(x).toBeLessThan(0.3);
  expect(y).toBeLessThan(0.45);
  expect(z).toBeLessThan(0.5);
  budget(meshes, 20000);
  sim.floats[ROVERS_AT + Rover.rot + 3] = 1;
  sim.floats[ROVERS_AT + Rover.operator] = 1;
  run(engine, sim, rovers, 0);
  run(engine, sim, rovers, 0.5);
  expect(written.every((m) => m.every(Number.isFinite))).toBe(true);
});

test("a shot shows its beam once, and not for the count found at the start", () => {
  const { engine, sim, kit, meshes, written } = stub();
  sim.floats.set([1, 5.7, 2], TURRETS_AT + Turret.pos);
  sim.floats[TURRETS_AT + Turret.shots] = 3;
  const turrets = createTurrets(kit, sim);
  budget(meshes, 8000);
  const thick = (time: number): number => {
    run(engine, sim, turrets, time);
    let n = 0;
    for (let i = 0; i < engine.beams.count; i++)
      if (engine.beams.data[i * BEAM_FLOATS + 3]! > 0.01) n++;
    return n;
  };
  expect(thick(0)).toBe(0);
  sim.floats[TURRETS_AT + Turret.shots] = 4;
  expect(thick(1)).toBe(1);
  expect(thick(1.05)).toBe(1);
  expect(thick(1.1)).toBe(0);
  expect(written.every((m) => m.every(Number.isFinite))).toBe(true);
});

test("a terminal stands below its screen and shows the digits of its percent", () => {
  const { engine, sim, kit, meshes, batches, written } = stub();
  sim.floats.set([0.001, 1.2, 0], TERMINALS_AT);
  const terminals = createTerminals(kit, sim);
  sim.words[Match.terminals] = 45;
  run(engine, sim, terminals, 0);
  expect(engine.lights.count).toBe(1);
  // Three state colours, then the digits 0 to 9.
  expect(batches.slice(3).map((b) => b.visible)).toEqual(
    Array.from({ length: 10 }, (_, d) => d === 4 || d === 5),
  );
  expect(written.every((m) => m.every(Number.isFinite))).toBe(true);
  kit.flush();
  budget(meshes, 5000);
});
