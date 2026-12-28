import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vite-plus/test";
import table from "../../../../../packages/cities/places/karlsruhe.json";
import { Kit } from "../kit/model";
import { solidsOf } from "../kit/solids";
import { SIGHTS } from "./list";
import { MODELS } from "./models";
import { inset } from "./parts";

describe.each(MODELS.map((m) => [m.id, m] as const))("%s", (_, model) => {
  const kit = new Kit();
  model.build(kit);

  it("is one of the sights and keeps the budget", () => {
    expect(SIGHTS.some((s) => s.id === model.id)).toBe(true);
    const [near, far] = [kit.triangles("near"), kit.triangles("far")];
    expect(near).toBeLessThan(60_000);
    expect(far).toBeLessThan(5_000);
    expect(far).toBeGreaterThan(0);
  });
  it("has sound meshes", () => {
    for (const { stuff, vertices } of kit.pieces()) {
      expect(vertices.every(Number.isFinite), stuff).toBe(true);
      for (let i = 0; i < vertices.length; i += 8) {
        const long = Math.hypot(vertices[i + 3]!, vertices[i + 4]!, vertices[i + 5]!);
        if (Math.abs(long - 1) > 0.01) throw new Error(`${stuff}: normal of ${long}`);
      }
    }
  });
});
it("draws every building that the map leaves out", () => {
  const drawn = MODELS.flatMap((m) => m.marks ?? []).toSorted((a, b) => a - b);
  expect(drawn).toEqual(table.landmarks.map((l) => l.id).toSorted((a, b) => a - b));
});
it("landmarks.bin is of today: node src/landmarks/solids.mjs", () => {
  const file = new URL(
    "../../../../../packages/cities/data/karlsruhe/landmarks.bin",
    import.meta.url,
  );
  expect(Buffer.compare(gunzipSync(readFileSync(file)), solidsOf(MODELS))).toBe(0);
});
/** Whether two outlines are the same. */
const near = (a: readonly (readonly number[])[], b: readonly (readonly number[])[]) =>
  a.forEach((p, i) => p.forEach((v, k) => expect(v).toBeCloseTo(b[i]![k]!, 6)));

it("moves an outline inwards, whichever way round it is", () => {
  const square = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ] as const;
  const small = [
    [2, 2],
    [8, 2],
    [8, 8],
    [2, 8],
  ];
  near(inset(square, 2), small);
  near(inset(square.toReversed(), 2), small.toReversed());
});
