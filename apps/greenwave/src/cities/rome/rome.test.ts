import { readFileSync } from "node:fs";
import { Kit, placer } from "@vektor/hudson/landmarks/model";
import { describe, expect, it } from "vite-plus/test";
import places from "../../../../../packages/cities/places/rome.json";
import file from "../../../data/rome.json";
import { readCourse } from "../../course/course";
import { MODELS } from "./models";
import pines from "./pines.json";
import planes from "./planes.json";
import { SIGNALS } from "./street";

const { points } = readCourse(file);

describe.each(MODELS.map((m) => [m.id, m] as const))("%s", (_, model) => {
  const kit = new Kit();
  model.build(kit);
  const pieces = kit.pieces();

  it("keeps the budget and has sound meshes", () => {
    const [near, far] = [kit.triangles("near"), kit.triangles("far")];
    console.log(`${model.id}: ${near} near, ${far} far, ${pieces.length} batches`);
    expect(near).toBeLessThan(60_000);
    expect(far).toBeLessThan(6_000);
    expect(far).toBeGreaterThan(0);
    for (const { stuff, vertices } of pieces)
      expect(vertices.every(Number.isFinite), stuff).toBe(true);
  });
  it("leaves the course free: the physics does not know it", () => {
    const at = placer(model);
    const way = points.filter((p) => Math.hypot(p.x - model.at[0], p.z - model.at[2]) < 260);
    const hits = new Map<string, number>();
    for (const { stuff, vertices, indices } of pieces)
      for (let i = 0; i < indices.length; i += 3) {
        const c = [0, 1, 2].map((k) => {
          const v = indices[i + k]! * 8;
          return at([vertices[v]!, vertices[v + 1]!, vertices[v + 2]!]);
        });
        // Only the points of the way that its box can reach: all of them took half a minute in CI.
        const [low, high] = [0, 1, 2]
          .map((k) => c.map((v) => v[k]!))
          .reduce<[number[], number[]]>(
            ([l, h], along) => [
              [...l, Math.min(...along)],
              [...h, Math.max(...along)],
            ],
            [[], []],
          );
        const close = way.filter(
          (p) =>
            high[1]! > p.y + 0.12 &&
            low[1]! < p.y + 4.5 &&
            p.x + p.half > low[0]! &&
            p.x - p.half < high[0]! &&
            p.z + p.half > low[2]! &&
            p.z - p.half < high[2]!,
        );
        if (close.length === 0) continue;
        // Corners and points between them: great triangles are long.
        for (let a = 0; a <= 8; a++)
          for (let b = 0; a + b <= 8; b++) {
            const [x, y, z] = [0, 1, 2].map(
              (k) => (c[0]![k]! * a + c[1]![k]! * b + c[2]![k]! * (8 - a - b)) / 8,
            ) as [number, number, number];
            for (const p of close)
              if (y > p.y + 0.12 && y < p.y + 4.5 && Math.hypot(p.x - x, p.z - z) < p.half) {
                const key = `${stuff} at ${points.indexOf(p) * 4 - 0} m`;
                hits.set(key, Math.max(hits.get(key) ?? 0, y - p.y));
              }
          }
      }
    expect([...hits].slice(0, 12)).toEqual([]);
  });
});
it("has a model for every mark", () => {
  const drawn = MODELS.flatMap((m) => m.marks ?? []);
  expect(drawn.toSorted((a, b) => a - b)).toEqual(places.landmarks.map((l) => l.id));
});
it("writes fronts for the kinds that the houses are given", () => {
  const wgsl = readFileSync(new URL("fronts.wgsl", import.meta.url), "utf8");
  for (const name of ["own_grid", "own_pane", "own_front"]) expect(wgsl).toContain(`fn ${name}(`);
});
it.each([planes, pines])("plants no tree on the road", ({ count, places: packed }) => {
  const at = new Int16Array(Uint8Array.from(Buffer.from(packed, "base64")).buffer);
  expect(at.length).toBe(count * 3);
  for (let i = 0; i < at.length; i += 3) {
    const [x, z] = [at[i]! / 4, at[i + 2]! / 4];
    expect(points.some((p) => Math.hypot(p.x - x, p.z - z) < p.half + 0.8)).toBe(false);
  }
});
it("has signals with lamps in each head", () => {
  expect(SIGNALS.parts().every(([mesh]) => mesh.triangles > 0)).toBe(true);
});
