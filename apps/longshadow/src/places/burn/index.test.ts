// @ts-expect-error: the page has no types of Node.
import { readFile } from "node:fs/promises";
import type { Batch, BatchDesc, Engine, MeshData } from "@vektor/engine";
import { LAYOUT, openValley } from "@vektor/longshadow-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { createBurn } from "./index";

test("the Burn draws itself within its budget", async () => {
  const bytes = await readFile(
    new URL("../../../../../packages/longshadow-wasm/dist/sim.wasm", import.meta.url),
  );
  const response = new Response(bytes, { headers: { "content-type": "application/wasm" } });
  const sim = await loadSim(Promise.resolve(response), LAYOUT);
  const valley = openValley(sim);
  const meshes: MeshData[] = [];
  const batches: BatchDesc[] = [];
  const engine = {
    createTransforms: () => ({ write: () => {} }),
    addMesh: (mesh: MeshData) => meshes.push(mesh) - 1,
    addMaterial: () => 0,
    addBatch: (batch: BatchDesc): Batch => (batches.push(batch), { visible: true }),
  } as unknown as Engine;

  createBurn(engine, sim, valley);

  let near = 0;
  for (const batch of batches) {
    const mesh = meshes[batch.mesh]!;
    expect(mesh.vertices.every(Number.isFinite)).toBe(true);
    if (batch.near === undefined) near += mesh.indices.length / 3;
  }
  console.log(
    "NEAR",
    near,
    "BATCHES",
    batches.length,
    batches.map(
      (b) =>
        `${meshes[b.mesh]!.indices.length / 3}:${b.material}:${b.near ? "far" : b.far ? "near" : "both"}`,
    ),
  );
  expect(batches.length).toBeGreaterThan(0);
  expect(batches.length).toBeLessThanOrEqual(10);
  expect(near).toBeGreaterThan(50_000);
  expect(near).toBeLessThanOrEqual(300_000);
});
