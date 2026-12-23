// @ts-expect-error: the page has no types of Node.
import { readFile } from "node:fs/promises";
import type { Batch, BatchDesc, Engine, MeshData } from "@vektor/engine";
import { LAYOUT, openValley } from "@vektor/longshadow-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { Stock } from "../kit/stock";
import { createStair } from "./index";
import { crown } from "./walls";

test("a broken crown is uneven and stays on its wall", () => {
  const stock = new Stock();
  crown(stock, [0, 4, 0], [12, 4, 0], 0.6, 1.1, 7);
  const { vertices } = stock.build();
  const tops = Array.from({ length: 12 }, () => 4);
  for (let i = 0; i < vertices.length; i += 8) {
    const [x, y, z] = [vertices[i]!, vertices[i + 1]!, vertices[i + 2]!];
    expect(Math.abs(z)).toBeLessThanOrEqual(0.4);
    expect(y).toBeLessThanOrEqual(5.25);
    const at = Math.min(11, Math.max(0, Math.floor(x)));
    tops[at] = Math.max(tops[at]!, y);
  }
  expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(0.4);
});

test("the Stair draws itself where it stands, in few batches", async () => {
  const bytes = await readFile(
    new URL("../../../../../packages/longshadow-wasm/dist/sim.wasm", import.meta.url),
  );
  const response = new Response(bytes, { headers: { "content-type": "application/wasm" } });
  const sim = await loadSim(Promise.resolve(response), LAYOUT);
  const meshes: MeshData[] = [];
  const batches: BatchDesc[] = [];
  const engine = {
    createTransforms: () => ({ write: () => {} }),
    addMesh: (mesh: MeshData) => meshes.push(mesh) - 1,
    addMaterial: () => 0,
    addBatch: (batch: BatchDesc): Batch => (batches.push(batch), { visible: true }),
  } as unknown as Engine;

  createStair(engine, sim, openValley(sim));

  let [near, far, highest] = [0, 0, -Infinity];
  for (const batch of batches) {
    const { vertices, indices } = meshes[batch.mesh]!;
    expect(vertices.every(Number.isFinite)).toBe(true);
    if (batch.near === undefined) near += indices.length / 3;
    if (batch.far === undefined) far += indices.length / 3;
    for (let i = 1; i < vertices.length; i += 8) highest = Math.max(highest, vertices[i]!);
  }
  console.log(batches.length, near, far);
  // The origin is 8 m above the court, and a cairn stands high on the slope; nothing belongs in the sky.
  expect(highest).toBeLessThan(60);
  expect(batches.length).toBeLessThanOrEqual(8);
  expect(near).toBeGreaterThan(50_000);
  expect(near).toBeLessThanOrEqual(300_000);
});
