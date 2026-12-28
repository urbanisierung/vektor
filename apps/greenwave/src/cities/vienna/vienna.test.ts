import { readFileSync } from "node:fs";
import { Kit, placer } from "@vektor/hudson/landmarks/model";
import { describe, expect, it } from "vite-plus/test";
import places from "../../../../../packages/cities/places/vienna.json";
import file from "../../../data/vienna.json";
import { readCourse } from "../../course/course";
import { MODELS } from "./models";
import { offTracks, RING, SIGNALS, TRAMS } from "./street";
import trees from "./trees.json";

const course = readCourse(file);
const { points } = course;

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
it("plants no tree on the road, and none on the tracks of the trams", () => {
  const { count, places: left } = offTracks(trees, course);
  const at = new Int16Array(Uint8Array.from(Buffer.from(left, "base64")).buffer);
  expect(count).toBeGreaterThan(1000);
  expect(at.length).toBe(count * 3);
  for (let i = 0; i < at.length; i += 3) {
    const [x, z] = [at[i]! / 4, at[i + 2]! / 4];
    const reach = (p: (typeof points)[number], from: number): number =>
      p.half + (from >= RING[0] / 4 && from < RING[1] / 4 ? 4.5 : 0.8);
    expect(points.some((p, k) => Math.hypot(p.x - x, p.z - z) < reach(p, k))).toBe(false);
  }
});
it("lets trams stand on the Ring only, where their tracks are", () => {
  for (const [s] of TRAMS) {
    expect(s).toBeGreaterThan(RING[0] + 12);
    expect(s).toBeLessThan(RING[1] - 12);
  }
});
it("has signals with lamps in each head", () => {
  expect(SIGNALS.parts().every(([mesh]) => mesh.triangles > 0)).toBe(true);
});
it("writes fronts for the kinds that the houses are given", () => {
  const wgsl = readFileSync(new URL("fronts.wgsl", import.meta.url), "utf8");
  for (const name of ["own_grid", "own_pane", "own_front"]) expect(wgsl).toContain(`fn ${name}(`);
});
