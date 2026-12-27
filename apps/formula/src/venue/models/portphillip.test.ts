import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { MODELS } from "./index";
import { OVAL, PORT_PHILLIP } from "./portphillip";
import { DEEP } from "./river";

const made = (name: string, level: number, lean = false): Kit => {
  const kit = new Kit(lean);
  MODELS[name]!.levels[level]!.build(kit);
  return kit;
};

test("what stands around the lake keeps its budget", () => {
  for (const [name, most] of Object.entries({
    dinghy: [220, 90],
    "dinghy-red": [240, 100],
    "rowing-eight": [420, 210],
    "black-swans": [1500, 1100],
    clubhouse: [3200, 700],
    jetty: [900, 700],
    "cricket-oval": [9200, 600],
    marquees: [4200, 700],
    "food-trucks": [2000, 700],
    footbridge: [600],
  }))
    most.forEach((n, level) => {
      for (const lean of [false, true]) {
        const { triangles } = made(name, level, lean);
        expect(triangles, `${name} ${level}`).toBeLessThan(n);
        expect(triangles, name).toBeGreaterThan(30);
      }
    });
});

test("everything is finite, what floats lies in the water, the oval within its fence", () => {
  for (const name of Object.keys(PORT_PHILLIP)) {
    let [low, wide] = [Infinity, 0];
    for (const { vertices } of made(name, 0).pieces())
      for (let i = 0; i < vertices.length; i += 8) {
        const [x, y, z] = [vertices[i]!, vertices[i + 1]!, vertices[i + 2]!];
        expect(Number.isFinite(x + y + z), name).toBe(true);
        low = Math.min(low, y);
        wide = Math.max(wide, Math.abs(x));
      }
    if (/dinghy|eight|swans/.test(name)) expect(low, name).toBeLessThan(DEEP + 0.01);
    else expect(low, name).toBeLessThan(0.05);
    if (name === "cricket-oval") expect(wide).toBeLessThan(OVAL.a + 8);
  }
});
