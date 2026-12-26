import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { ARDENNES, OLD_BAY } from "./ardennes";

const made = (name: string, level: number): Kit => {
  const kit = new Kit(false);
  ARDENNES[name]!.levels[level]!.build(kit);
  return kit;
};

test("cows and the old pits are cheap, the far ones cheaper", () => {
  for (const name of Object.keys(ARDENNES)) {
    const [near, far] = [made(name, 0).triangles, made(name, 1).triangles];
    expect(near, name).toBeLessThanOrEqual(260);
    expect(far, name).toBeLessThan(near);
  }
});

test("bays of the old pits meet and do not reach over the wall in front", () => {
  for (const { vertices } of made("old-pits-0", 0).pieces())
    for (let i = 0; i < vertices.length; i += 8) {
      expect(Math.abs(vertices[i]!)).toBeLessThanOrEqual(OLD_BAY / 2 + 0.001);
      expect(vertices[i + 2]!).toBeGreaterThan(-1.6);
    }
});

test("a cow is as large as a cow and stands on its feet", () => {
  for (const name of ["cow-spotted", "cow-brown", "cow-standing"]) {
    const y = made(name, 0)
      .pieces()
      .flatMap(({ vertices }) => [...vertices].filter((_, i) => i % 8 === 1));
    expect(Math.min(...y)).toBeLessThan(0);
    expect(Math.max(...y)).toBeGreaterThan(1.3);
    expect(Math.max(...y)).toBeLessThan(1.8);
  }
});
