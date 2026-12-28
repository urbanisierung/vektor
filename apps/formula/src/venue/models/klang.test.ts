import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { stepsOf } from "../places";
import { MODELS } from "./index";
import { BASKET, KLANG, SAIL, sailAt } from "./klang";

const made = (name: string, level: number, lean = false): Kit => {
  const kit = new Kit(lean);
  MODELS[name]!.levels[level]!.build(kit);
  return kit;
};
const BUDGET = {
  sail: [3200, 700, 120],
  "basket-tower": [4200, 1600, 600],
  hibiscus: [700, 150],
  "travellers-palm": [700, 300, 200],
  shade: [700, 200, 60],
  airliner: [900, 500],
} as const;

test("each keeps its budget, and the far ones are cheaper", () => {
  expect(Object.keys(KLANG).toSorted()).toEqual(Object.keys(BUDGET).toSorted());
  for (const [name, most] of Object.entries(BUDGET)) {
    expect(MODELS[name]!.levels.length).toBe(most.length);
    most.forEach((n, level) => {
      expect(made(name, level).triangles, `${name} ${level}`).toBeLessThan(n);
      expect(made(name, level, true).triangles).toBeLessThanOrEqual(made(name, level).triangles);
      expect(made(name, level).triangles).toBeGreaterThan(20);
    });
  }
});

test("everyone in the stand sits under the cloth, clear of it, and pleats join", () => {
  for (const { y, z } of stepsOf("main"))
    for (const u of [0, 0.5, 1]) {
      const t = Array.from({ length: 101 }, (_, i) => i / 100).find((v) => sailAt(u, v)[2] >= z);
      if (t !== undefined) expect(sailAt(u, t)[1], `row at ${z}`).toBeGreaterThan(y + 2.6);
    }
  for (const t of [0, 0.4, 1]) {
    const [[a, h, z], [b, k, w]] = [sailAt(-1, t), sailAt(1, t)];
    expect([b - a, k, w]).toEqual([SAIL.wide, h, z]);
  }
});

test("the basket's crown stays within the room it has", () => {
  for (const { vertices } of made("basket-tower", 0).pieces())
    for (let i = 0; i < vertices.length; i += 8) {
      expect(Math.hypot(vertices[i]!, vertices[i + 2]!)).toBeLessThan(18.5);
      expect(vertices[i + 1]!).toBeLessThan(BASKET.high + 10);
    }
});
