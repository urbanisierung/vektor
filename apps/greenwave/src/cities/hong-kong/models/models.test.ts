import { make } from "@vektor/hudson/landmarks/model";
import { describe, expect, it } from "vite-plus/test";
import { MODELS } from "./index";

/** Metres above the sea of the highest point of each. */
const TOPS: Record<string, number> = {
  "bank-of-triangles": 367,
  "bank-with-frame": 188,
  "island-tower": 424,
  "island-tower-small": 218,
  "mast-tower": 379,
  "harbour-hall": 66,
  "far-shore-tower": 489,
  "clock-tower": 49,
  "harbour-wheel": 68,
  "koala-towers": 192,
  "round-windows": 184,
  "round-tower": 222,
  ferries: 17,
};

describe.each(MODELS.map((m) => [m.id, m] as const))("%s", (id, model) => {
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
  it("is as high as the real one", () => {
    let top = -Infinity;
    for (const { vertices } of pieces)
      for (let i = 1; i < vertices.length; i += 8) top = Math.max(top, vertices[i]!);
    expect(Math.abs(top + model.at[1] - TOPS[id]!)).toBeLessThan(6);
  });
});
it("has every landmark once, with its mark", () => {
  expect(MODELS.map((m) => m.id).toSorted()).toEqual(Object.keys(TOPS).toSorted());
  const marks = MODELS.flatMap((m) => m.marks ?? []).toSorted((a, b) => a - b);
  expect(marks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});
