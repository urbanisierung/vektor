import { createLights, type Engine, LIGHT_FLOATS, type MeshData } from "@vektor/engine";
import {
  Match,
  MATCH_LEN,
  MAX_CARS,
  Mode,
  PARTS,
  Phase,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import type { GameFrame } from "../frame";
import { createGoals, FLASH_HZ, gatePlaces } from "./goals";
import { createMaterials } from "./materials";
import { meshProblem } from "./mesh.check";

const EXITS = new Float32Array([-29.5, 0, -12, 29.5, 0, 12, 0, 0, -19.5]);

function setup() {
  const meshes: MeshData[] = [];
  const batches: { visible: boolean; mesh: number; transforms: number }[] = [];
  const writes: Float32Array[] = [];
  const lights = createLights();
  let materials = 0;
  const engine = {
    lights,
    addMesh: (m: MeshData) => meshes.push(m) - 1,
    addMaterial: () => materials++,
    createTransforms: () => {
      const slot = writes.push(new Float32Array()) - 1;
      return { slot, write: (m: Float32Array) => (writes[slot] = m.slice()) };
    },
    addBatch: (d: { mesh: number; transforms: { slot: number } }) => {
      const batch = { visible: true, mesh: d.mesh, transforms: d.transforms.slot };
      batches.push(batch);
      return batch;
    },
  } as unknown as Engine;
  const match = new Uint32Array(MATCH_LEN);
  const transforms = new Float32Array(MAX_CARS * PARTS * 16);
  const telemetry = new Float32Array(MAX_CARS * TELEMETRY_STRIDE);
  for (let car = 0; car < 2; car++) {
    for (const i of [0, 5, 10, 15]) transforms[car * PARTS * 16 + i] = 1;
    transforms[car * PARTS * 16 + 12] = car * 6;
    telemetry[car * TELEMETRY_STRIDE + Tel.active] = 1;
  }
  const sim = { match, transforms, telemetry, exits: EXITS } as unknown as Sim;
  const part = createGoals(engine, sim, createMaterials(engine));
  let time = 0;
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.05) {
      time += 0.05;
      part.update({ sim, dt: 0.05, time } as GameFrame);
    }
  };
  /** Lights that can be seen: range and some colour. */
  const lit = (): Float32Array[] =>
    Array.from({ length: lights.count }, (_, i) =>
      lights.data.subarray(i * LIGHT_FLOATS, (i + 1) * LIGHT_FLOATS),
    ).filter((l) => l[3]! > 0.01 && l[4]! + l[5]! + l[6]! > 0);
  const shown = (): number => batches.filter((b) => b.visible).length;
  return { meshes, lights, match, run, lit, shown, writes };
}

test("gates stand on their walls and hardly stick out, meshes are sound and lights few", () => {
  expect(gatePlaces(EXITS).map((g) => [g.x, g.z, g.depth])).toEqual([
    [-32, -12, 2.5],
    [32, 12, 2.5],
    [0, -22, 2.5],
  ]);
  const { meshes, lights } = setup();
  for (const mesh of meshes) expect(meshProblem(mesh)).toBeNull();
  expect(meshes.reduce((n, m) => n + m.indices.length / 3, 0)).toBeLessThan(12_000);
  expect(lights.count).toBeLessThanOrEqual(16);
});

test("nothing solid of a gate is in the drivable area", () => {
  const { meshes } = setup();
  for (const { vertices } of meshes) {
    for (let i = 0; i < vertices.length; i += 8) {
      const [x = 0, y = 0, z = 0] = vertices.subarray(i, i + 3);
      const wall = Math.max(Math.abs(x) - 31.56, Math.abs(z) - 21.56);
      // Floor paint, and the pieces built around their own origin, are not the gates.
      if (y > 0.02 && Math.abs(x) + Math.abs(z) > 15) expect(wall).toBeGreaterThan(0);
    }
  }
});

test("shut in every mode; the open exit rolls up, turns green and shuts again", () => {
  const { match, run, lit, writes } = setup();
  const green = (): number => lit().filter((l) => l[5]! > l[4]! && l[5]! > l[6]!).length;
  const slats = (gate: number): number =>
    Array.from(
      { length: 22 },
      (_, i) => writes.find((w) => w.length === 66 * 16)![(gate * 22 + i) * 16 + 15],
    ).filter((w) => w === 1).length;
  run(0.1);
  expect([slats(0), slats(1), slats(2), green()]).toEqual([22, 22, 22, 0]);

  match[Match.mode] = Mode.escape;
  match[Match.exit] = 2;
  run(0.1);
  expect(green()).toBe(0);
  match[Match.phase] = Phase.playing;
  run(2);
  expect(slats(0)).toBe(22);
  expect(slats(1)).toBeLessThanOrEqual(2);
  expect(green()).toBe(2);
  expect(lit().some((l) => l[0]! > 25 && l[5]! > 1)).toBe(true);

  match[Match.exit] = 0;
  run(2);
  expect([slats(1), green()]).toEqual([22, 0]);
});

test("the king wears a crown and light only while playing", () => {
  const { match, run, lit, shown } = setup();
  run(0.1);
  const plain = shown();
  const lights = lit().length;
  match[Match.mode] = Mode.king;
  match[Match.marked] = 0b10;
  run(0.1);
  expect(shown()).toBe(plain);
  match[Match.phase] = Phase.playing;
  run(0.1);
  expect(shown()).toBe(plain + 3);
  expect(lit()).toHaveLength(lights + 1);
  expect(lit().some((l) => l[0] === 6 && l[4]! > l[6]!)).toBe(true);
  match[Match.phase] = Phase.results;
  run(0.1);
  expect([shown(), lit().length]).toEqual([plain, lights]);
});

test("cops flash red and blue, slower than three times a second", () => {
  const { match, run, lit, shown } = setup();
  run(0.1);
  const plain = shown();
  const lights = lit().length;
  match[Match.mode] = Mode.escape;
  match[Match.phase] = Phase.playing;
  match[Match.marked] = 0b01;
  let red: boolean | undefined;
  let changes = 0;
  for (let i = 0; i < 200; i++) {
    run(0.05);
    expect(shown()).toBe(plain + 3);
    const cop = lit().slice(lights);
    expect(cop).toHaveLength(1);
    const now = cop[0]![4]! > cop[0]![6]!;
    if (red !== undefined && red !== now) changes++;
    red = now;
  }
  expect(FLASH_HZ).toBeLessThan(3);
  expect(changes).toBeGreaterThan(20);
  expect(changes / 2 / 10).toBeLessThan(3);
  match[Match.marked] = 0;
  run(0.1);
  expect([shown(), lit().length]).toEqual([plain, lights]);
});
