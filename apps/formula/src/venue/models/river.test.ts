import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { MODELS } from "./index";
import { BRIDGE, DEEP, PAVILION, RIVER } from "./river";

const made = (name: string, level: number, lean = false): Kit => {
  const kit = new Kit(lean);
  MODELS[name]!.levels[level]!.build(kit);
  return kit;
};
const points = function* (kit: Kit): Generator<[number, number, number]> {
  for (const { vertices } of kit.pieces())
    for (let i = 0; i < vertices.length; i += 8)
      yield [vertices[i]!, vertices[i + 1]!, vertices[i + 2]!];
};

test("what stands around the river keeps its budget", () => {
  for (const [name, most] of Object.entries({
    pavilion: [8000, 3600],
    "steel-bridge": [13500, 8200],
    "river-skyline": [3800],
    silos: [1700],
    "port-crane": [260],
    freighter: [700, 260],
    sailboat: [80],
    "rowing-course": [1300],
  }))
    most.forEach((n, level) => {
      for (const lean of [false, true]) {
        const { triangles } = made(name, level, lean);
        expect(triangles, `${name} ${level}`).toBeLessThan(n);
        expect(triangles, name).toBeGreaterThan(30);
      }
    });
});
test("everything is finite, and what stands reaches below its place", () => {
  for (const name of Object.keys(RIVER)) {
    let low = Infinity;
    for (const [x, y, z] of points(made(name, 0))) {
      expect(Number.isFinite(x + y + z), name).toBe(true);
      low = Math.min(low, y);
    }
    // Ships and buoys dip into the water, the others are founded in the ground.
    expect(low, name).toBeLessThan(name === "rowing-course" ? DEEP : DEEP - 0.4);
  }
});
test("a ship passes under the bridge, and the pavilion has a waist", () => {
  const { span, deck } = BRIDGE;
  for (const [x, y] of points(made("steel-bridge", 0)))
    if (Math.abs(x) < span * 0.6) expect(y).toBeGreaterThan(deck - 14);
  let waist = Infinity;
  for (const [x, y, z] of points(made("pavilion", 1)))
    if (y > PAVILION.high * 0.4 && y < PAVILION.high * 0.5)
      waist = Math.min(waist, Math.hypot(x, z));
  expect(waist).toBeLessThan(PAVILION.foot);
});
