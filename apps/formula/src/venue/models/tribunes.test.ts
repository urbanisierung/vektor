import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { AISLE, stepsOf } from "../places";
import { BAY } from "../plan";
import { TRIBUNES } from "./tribunes";

const BUDGET = { main: [9000, 1100, 60], roofed: [5000, 700, 45], open: [4000, 600, 40] } as const;
const KINDS = ["main", "roofed", "open"] as const;

const made = (name: string, level: number, lean = false): Kit => {
  const kit = new Kit(lean);
  TRIBUNES[name]!.levels[level]!.build(kit);
  return kit;
};
const points = (kit: Kit): [number, number, number][] =>
  kit
    .pieces()
    .flatMap(({ vertices }) =>
      Array.from({ length: vertices.length / 8 }, (_, i): [number, number, number] => [
        vertices[i * 8]!,
        vertices[i * 8 + 1]!,
        vertices[i * 8 + 2]!,
      ]),
    );

test("bays keep their budgets, lean ones a third of it near by", () => {
  for (const kind of KINDS)
    BUDGET[kind].forEach((most, level) => {
      expect(made(`tribune-${kind}`, level).triangles, `${kind} ${level}`).toBeLessThanOrEqual(
        most,
      );
      const lean = level === 0 ? most / 3 : most;
      expect(
        made(`tribune-${kind}`, level, true).triangles,
        `lean ${kind} ${level}`,
      ).toBeLessThanOrEqual(lean);
    });
});

test("a bay is exactly as wide as a bay and stands on foundations", () => {
  for (const kind of KINDS) {
    const all = points(made(`tribune-${kind}`, 0));
    const x = all.map((p) => p[0]);
    expect([Math.min(...x), Math.max(...x)]).toEqual([-BAY / 2, BAY / 2]);
    expect(Math.min(...all.map((p) => p[1]))).toBeCloseTo(-3, 1);
  }
});

test("every step on which people sit has its tread", () => {
  for (const kind of KINDS) {
    const all = points(made(`tribune-${kind}`, 0));
    for (const { y, z } of stepsOf(kind))
      expect(
        all.some(
          ([px, py, pz]) =>
            Math.abs(px) > AISLE && Math.abs(py - y) < 1e-4 && Math.abs(pz - z) < 1e-4,
        ),
        `${kind} at ${y}`,
      ).toBe(true);
  }
});

test("the end pieces lie outside the row, each on its side", () => {
  for (const kind of KINDS)
    for (const [side, sign] of [
      ["left", -1],
      ["right", 1],
    ] as const)
      for (let level = 0; level < 3; level++)
        for (const [x] of points(made(`tribune-${kind}-${side}`, level)))
          expect(x * sign).toBeGreaterThanOrEqual(0);
});
