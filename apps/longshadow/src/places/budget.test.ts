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
    const meshes: { triangles: number; bytes: number; corners: number; bad: number }[] = [];
    const near: number[] = [];
    const engine = {
      lights: [],
      addMesh: ({ vertices, indices }: { vertices: Float32Array; indices: Uint32Array }) =>
        meshes.push({
          triangles: indices.length / 3,
          bytes: vertices.byteLength + indices.byteLength,
          corners: vertices.length / 8,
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
    console.log(
      `BUDGET ${place} draws ${near.length} near ${triangles} all ${meshes.reduce((n, m) => n + m.triangles, 0)} corners ${meshes.reduce((n, m) => n + m.corners, 0)} MB ${(meshes.reduce((n, m) => n + m.bytes, 0) / 1e6).toFixed(1)}`,
    );
    expect(triangles).toBeGreaterThan(20_000);
    expect(triangles).toBeLessThan(300_000);
  },
);
