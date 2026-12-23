import { readFile } from "node:fs/promises";
import { LAYOUT, openValley } from "@vektor/longshadow-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test, vi } from "vite-plus/test";
import { createHaverley } from ".";

vi.setConfig({ testTimeout: 30_000 });
const file = new URL("../../../../../packages/longshadow-wasm/dist/sim.wasm", import.meta.url);

test("Haverley stays within its budget", async () => {
  const sim = await loadSim(await readFile(file), LAYOUT);
  const meshes: { triangles: number; bad: number }[] = [];
  const near: number[] = [];
  const engine = {
    addMesh: ({ vertices, indices }: { vertices: Float32Array; indices: Uint32Array }) =>
      meshes.push({
        triangles: indices.length / 3,
        bad: vertices.findIndex((v) => !Number.isFinite(v)),
      }) - 1,
    addMaterial: () => 0,
    createTransforms: () => ({ write() {} }),
    addBatch: ({ mesh, near: from }: { mesh: number; near?: number }) => {
      if (!from) near.push(mesh);
      return { visible: true };
    },
  };
  createHaverley(engine as never, sim, openValley(sim));
  expect(meshes.every(({ bad }) => bad === -1)).toBe(true);
  const triangles = near.reduce((sum, i) => sum + meshes[i]!.triangles, 0);
  console.log(near.length, triangles, near.map((i) => meshes[i]!.triangles).join());
  expect(triangles).toBeGreaterThan(50_000);
  expect(triangles).toBeLessThan(300_000);
});
