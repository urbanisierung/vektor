import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { MODELS } from "./index";
import { WHEEL } from "./funfair";

const made = (name: string, level: number, lean = false): Kit => {
  const kit = new Kit(lean);
  MODELS[name]!.levels[level]!.build(kit);
  return kit;
};
test("the funfair keeps its budget", () => {
  for (const [name, most] of Object.entries({
    "big-wheel": [11800, 5600, 1900],
    coaster: [6500, 3600, 1300],
    tents: [1600, 700],
  }))
    most.forEach((n, level) => {
      expect(made(name, level).triangles, `${name} ${level}`).toBeLessThan(n);
      expect(made(name, level).triangles).toBeGreaterThan(80);
    });
});
test("cabins hang clear of the platform and of each other", () => {
  const { radius, hub, cabins } = WHEEL;
  expect(hub - radius - 3.4).toBeGreaterThan(0.1);
  expect(2 * radius * Math.sin(Math.PI / cabins)).toBeGreaterThan(2.9);
});
test("everything reaches the ground and is finite", () => {
  for (const name of ["big-wheel", "coaster", "tents"]) {
    let low = Infinity;
    for (const { vertices } of made(name, 0).pieces())
      for (let i = 0; i < vertices.length; i += 8) {
        expect(Number.isFinite(vertices[i]! + vertices[i + 1]! + vertices[i + 2]!)).toBe(true);
        low = Math.min(low, vertices[i + 1]!);
      }
    expect(low, name).toBeLessThan(-0.4);
  }
});
