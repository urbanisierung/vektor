import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { MODELLED } from "@vektor/newyork";
import { describe, expect, it } from "vite-plus/test";
import table from "../../../../packages/newyork/landmarks.json";
import { Kit } from "./kit/model";
import { solidsOf } from "./kit/solids";
import { MODELS } from "./models";

describe.each(MODELS.map((m) => [m.id, m] as const))("%s", (_, model) => {
  const kit = new Kit();
  model.build(kit);
  const pieces = kit.pieces();

  it("keeps the budget", () => {
    const [near, far] = [kit.triangles("near"), kit.triangles("far")];
    console.log(`${model.id}: ${near} near, ${far} far, ${pieces.length} batches`);
    expect(near).toBeLessThan(60_000);
    expect(far).toBeLessThan(2_000);
    expect(far).toBeGreaterThan(0);
  });
  it("has sound meshes", () => {
    for (const { stuff, vertices, indices } of pieces) {
      expect(vertices.every(Number.isFinite), stuff).toBe(true);
      const count = vertices.length / 8;
      expect(
        indices.every((i) => i < count),
        stuff,
      ).toBe(true);
      for (let i = 0; i < vertices.length; i += 8) {
        const long = Math.hypot(vertices[i + 3]!, vertices[i + 4]!, vertices[i + 5]!);
        if (Math.abs(long - 1) > 0.01) throw new Error(`${stuff}: normal of ${long}`);
      }
    }
  });
  it("replaces what the map leaves out", () => {
    for (const mark of model.marks ?? []) {
      expect(table.some((l) => l.id === mark)).toBe(true);
      expect(MODELLED.has(mark), `add ${mark} to MODELLED`).toBe(true);
    }
  });
});
it("models everything that the map leaves out", () => {
  const drawn = new Set(MODELS.flatMap((m) => m.marks ?? []));
  for (const mark of MODELLED) expect(drawn.has(mark), `${mark}`).toBe(true);
});
it("landmarks.bin is of today: node src/landmarks/solids.mjs", () => {
  const file = new URL("../../../../packages/newyork/data/landmarks.bin", import.meta.url);
  expect(Buffer.compare(gunzipSync(readFileSync(file)), solidsOf(MODELS))).toBe(0);
});
