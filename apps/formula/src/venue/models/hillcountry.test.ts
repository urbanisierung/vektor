import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { FENCE_BAY, LOOKOUT } from "./hillcountry";
import { MODELS } from "./index";

const made = (name: string, level: number, lean = false): Kit => {
  const kit = new Kit(lean);
  MODELS[name]!.levels[level]!.build(kit);
  return kit;
};
const BUDGET = {
  lookout: [6600, 3100, 950],
  stage: [4200, 2500, 500],
  "water-tower": [1300, 750, 420],
  windpump: [450, 260],
  "cattle-fence": [100, 50],
  skyline: [420],
} as const;

test("each keeps its budget, and the far ones are cheaper", () => {
  for (const [name, most] of Object.entries(BUDGET)) {
    expect(MODELS[name]!.levels.length).toBe(most.length);
    most.forEach((n, level) => {
      expect(made(name, level).triangles, `${name} ${level}`).toBeLessThan(n);
      expect(made(name, level).triangles).toBeGreaterThan(20);
    });
  }
});

const pointsOf = (name: string): [number, number, number][] =>
  made(name, 0)
    .pieces()
    .flatMap(({ vertices }) =>
      Array.from({ length: vertices.length / 8 }, (_, i): [number, number, number] => [
        vertices[i * 8]!,
        vertices[i * 8 + 1]!,
        vertices[i * 8 + 2]!,
      ]),
    );

test("everything is finite and reaches into the ground", () => {
  for (const name of Object.keys(BUDGET)) {
    const all = pointsOf(name);
    expect(
      all.every((p) => p.every(Number.isFinite)),
      name,
    ).toBe(true);
    expect(Math.min(...all.map((p) => p[1])), name).toBeLessThan(-0.4);
  }
});

test("the lookout is slender: its timbers meet at a waist and stay behind its origin", () => {
  const all = pointsOf("lookout").filter(([, y]) => y > 6);
  const { back, head, deck, top } = LOOKOUT;
  const widest = Math.max(...all.map(([x, , z]) => Math.hypot(x, z - back)));
  expect(widest).toBeLessThan(head + 6);
  expect(Math.min(...all.map((p) => p[2]))).toBeGreaterThan(-0.5);
  expect(Math.max(...all.map((p) => p[1]))).toBeLessThan(top + 6);
  expect(deck).toBeGreaterThan(20);
});

test("pieces of the fence meet", () => {
  const xs = pointsOf("cattle-fence").map((p) => p[0]);
  expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(FENCE_BAY, 1);
});
