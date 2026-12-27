import { Kit, placer } from "@vektor/hudson/landmarks/model";
import { describe, expect, it } from "vite-plus/test";
import places from "../../../../../packages/cities/places/chicago.json";
import file from "../../../data/chicago.json";
import { readCourse } from "../../course/course";
import { MODELS } from "./models";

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
        // Corners and points between them: great triangles are long.
        for (let a = 0; a <= 8; a++)
          for (let b = 0; a + b <= 8; b++) {
            const [x, y, z] = [0, 1, 2].map(
              (k) => (c[0]![k]! * a + c[1]![k]! * b + c[2]![k]! * (8 - a - b)) / 8,
            ) as [number, number, number];
            const over = way.filter(
              (p) => y > p.y + 0.12 && y < p.y + 4.5 && Math.hypot(p.x - x, p.z - z) < p.half,
            );
            if (!over.length) continue;
            // On a slope only the place beside it tells the road's height.
            const p = way.reduce((m, q) =>
              Math.hypot(q.x - x, q.z - z) < Math.hypot(m.x - x, m.z - z) ? q : m,
            );
            if (!over.includes(p)) continue;
            const key = `${stuff} at ${points.indexOf(p) * 4} m`;
            hits.set(key, Math.max(hits.get(key) ?? 0, y - p.y));
          }
      }
    expect([...hits].slice(0, 12)).toEqual([]);
  });
});
it("has a model for every mark", () => {
  const drawn = MODELS.flatMap((m) => m.marks ?? []);
  expect(drawn.toSorted((a, b) => a - b)).toEqual(places.landmarks.map((l) => l.id));
});
