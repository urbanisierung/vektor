import { make } from "@vektor/hudson/landmarks/model";
import { describe, expect, it } from "vite-plus/test";
import place from "../../../../../../packages/cities/places/san-francisco.json";
import { MODELS } from "./index";

describe.each(MODELS.map((m) => [m.id, m] as const))("%s", (_, model) => {
  const { pieces } = make(model);
  const triangles = (level: "near" | "far"): number =>
    pieces
      .filter((p) => p.level === level || p.level === "both")
      .reduce((n, p) => n + p.indices.length / 3, 0);

  it("keeps the budget", () => {
    expect(triangles("near")).toBeLessThan(60_000);
    expect(triangles("far")).toBeLessThan(3_000);
    expect(triangles("far")).toBeGreaterThan(0);
  });
  it("has sound meshes", () => {
    for (const { stuff, vertices, indices } of pieces) {
      expect(vertices.every(Number.isFinite), stuff).toBe(true);
      for (let i = 0; i < vertices.length; i += 8) {
        const long = Math.hypot(vertices[i + 3]!, vertices[i + 4]!, vertices[i + 5]!);
        if (Math.abs(long - 1) > 0.01) throw new Error(`${stuff}: normal of ${long}`);
      }
      expect(
        indices.every((i) => i < vertices.length / 8),
        stuff,
      ).toBe(true);
    }
  });
});
it("models everything that the map leaves out, and nothing else", () => {
  const marks = MODELS.flatMap((m) => m.marks ?? []).toSorted((a, b) => a - b);
  expect(marks).toEqual(place.landmarks.map((l) => l.id).toSorted((a, b) => a - b));
});
