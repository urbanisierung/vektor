import { createLights, type Engine, LIGHT_FLOATS, type MeshData } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import type { GameFrame } from "../frame";
import { applyEnvironment, createLamps, flickerLevel, hallFixtures, overHole } from "./lamps";
import { createMaterials } from "./materials";
import { meshProblem } from "./mesh.check";
import { STROKES } from "./signs";

function build() {
  const meshes: MeshData[] = [];
  const batches: { visible: boolean; emissive: number; mesh: number }[] = [];
  const emissive: number[] = [];
  const lights = createLights();
  const engine = {
    lights,
    addMesh: (m: MeshData) => meshes.push(m) - 1,
    addMaterial: (m: { emissive?: readonly number[] }) =>
      emissive.push(Math.max(...(m.emissive ?? [0]))) - 1,
    createTransforms: () => ({ write() {} }),
    addBatch: (d: { mesh: number; material: number }) => {
      const batch = { visible: true, mesh: d.mesh, emissive: emissive[d.material] ?? 0 };
      batches.push(batch);
      return batch;
    },
  } as unknown as Engine;
  const started = performance.now();
  const part = createLamps(engine, createMaterials(engine));
  const ms = performance.now() - started;
  return { part, lights, meshes, batches, ms };
}

const at = (time: number): GameFrame => ({ time }) as GameFrame;

test("lights are few, finite and shadow casters are rare", () => {
  const { lights, meshes, ms } = build();
  const triangles = meshes.reduce((n, m) => n + m.indices.length / 3, 0);
  console.log({ lights: lights.count, triangles, batches: meshes.length, ms: Math.round(ms) });
  expect(lights.count).toBeGreaterThan(80);
  expect(lights.count).toBeLessThanOrEqual(150);
  expect(triangles).toBeLessThanOrEqual(120_000);
  const data = lights.data.subarray(0, lights.count * LIGHT_FLOATS);
  expect(data.every(Number.isFinite)).toBe(true);
  let shadows = 0;
  for (let i = 0; i < lights.count; i++) shadows += data[i * LIGHT_FLOATS + 13] ?? 0;
  expect(shadows).toBeLessThanOrEqual(10);
});

test("meshes are sound", () => {
  for (const mesh of build().meshes) expect(meshProblem(mesh)).toBeNull();
});

test("no fixture over a ramp hole, a dead, flickering and half one per deck", () => {
  const fixtures = hallFixtures();
  expect(fixtures.filter((f) => overHole(f.deck, f.x, f.z))).toEqual([]);
  expect(fixtures.length / (105 - 9)).toBeGreaterThan(0.5);
  expect(fixtures.length / (105 - 9)).toBeLessThan(0.72);
  for (let deck = 0; deck < 3; deck++) {
    const moods = fixtures.filter((f) => f.deck === deck).map((f) => f.mood);
    for (const mood of ["dead", "flicker", "half"]) {
      expect(moods.filter((m) => m === mood)).toHaveLength(1);
    }
  }
});

test("nothing stands in a ramp's drive volume", () => {
  for (const { vertices } of build().meshes) {
    for (let i = 0; i < vertices.length; i += 8) {
      const [x = 0, y = 0, z = 0] = vertices.subarray(i, i + 3);
      for (let d = 0; d < 3; d++) {
        const s = d % 2 === 0 ? 1 : -1;
        if (Math.abs(x) >= 14 || Math.abs(z - s * 12) >= 3.87) continue;
        const surface = d * 3.4 + ((s * x + 14) / 28) * 3.4;
        expect(y > surface + 0.05 && y < surface + 1.6).toBe(false);
      }
    }
  }
});

test("flicker is deterministic and keeps light and glow together", () => {
  const { part, lights, batches } = build();
  const count = lights.count;
  // What is visible decides the lights, and the other way round.
  const byGlow = new Map<string, string>();
  const byLight = new Map<string, string>();
  for (let t = 0; t < 40; t += 0.05) {
    part.update(at(t));
    const glow = batches.map((b) => (b.visible ? 1 : 0)).join("");
    const light = lights.data.join();
    expect(byGlow.get(glow) ?? light).toBe(light);
    expect(byLight.get(light) ?? glow).toBe(glow);
    byGlow.set(glow, light);
    byLight.set(light, glow);
  }
  expect(byGlow.size).toBeGreaterThan(8);
  expect(lights.count).toBe(count);
  expect(flickerLevel(3.21, 4)).toBe(flickerLevel(3.21, 4));
});

test("environment and letters", () => {
  const env = { ambient: [1, 1, 1] } as Parameters<typeof applyEnvironment>[0];
  applyEnvironment(env);
  expect(Math.max(...env.ambient)).toBeLessThan(0.02);
  for (const c of "24HUPNOSLEDCK9> 13") expect(STROKES[c]).toBeDefined();
});
