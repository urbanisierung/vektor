import { Kit, placer } from "@vektor/hudson/landmarks/model";
import { describe, expect, it } from "vite-plus/test";
import places from "../../../../../packages/cities/places/sydney.json";
import file from "../../../data/sydney.json";
import { readCourse } from "../../course/course";
import { MODELS } from "./models";
import { sphere } from "./models/opera-house";
import trees from "./trees.json";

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
            for (const p of way)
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
it("plants no tree on the road", () => {
  const at = new Int16Array(Uint8Array.from(Buffer.from(trees.places, "base64")).buffer);
  expect(at.length).toBe(trees.count * 3);
  for (let i = 0; i < at.length; i += 3) {
    const [x, z] = [at[i]! / 4, at[i + 2]! / 4];
    expect(points.some((p) => Math.hypot(p.x - x, p.z - z) < p.half + 0.8)).toBe(false);
    // Dawes Point, where one sees the Opera House across the cove: after `tool/plant.ts` take these out again.
    expect(x > 95 && x < 150 && z > -760 && z < -680).toBe(false);
  }
});
it("lays the shells on one sphere", () => {
  const [a, b, c] = [
    [20, 13, 0],
    [0, 60, -25],
    [0, 28, 22],
  ] as const;
  const middle = sphere(a, b, c, 75, [1, 0.35, 0]);
  for (const p of [a, b, c])
    expect(Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2])).toBeCloseTo(75, 6);
  // It bulges outwards.
  expect(middle[0]).toBeLessThan(0);
});
