import { LAYOUT, openValley, Place } from "@vektor/longshadow-wasm";
import wasm from "@vektor/longshadow-wasm/sim.wasm?url&inline";
import { loadSim } from "@vektor/shell";
import { expect, test, vi } from "vite-plus/test";
import { FINISHED } from ".";

vi.setConfig({ testTimeout: 30_000 });

test.each(Object.entries(Place).filter(([, place]) => place in FINISHED))(
  "%s stays within its budget",
  async (_, place) => {
    const sim = await loadSim(fetch(wasm), LAYOUT);
    const meshes: { triangles: number; bad: number }[] = [];
    const near: number[] = [];
    const engine = {
      lights: [],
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
    FINISHED[place]!(engine as never, sim, openValley(sim));
    expect(meshes.every(({ bad }) => bad === -1)).toBe(true);
    const triangles = near.reduce((sum, i) => sum + meshes[i]!.triangles, 0);
    console.log(near.length, triangles, near.map((i) => meshes[i]!.triangles).join());
    expect(triangles).toBeGreaterThan(20_000);
    expect(triangles).toBeLessThan(300_000);
  },
);
