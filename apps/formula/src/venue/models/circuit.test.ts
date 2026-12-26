import { expect, test } from "vite-plus/test";
import { Kit, type Piece } from "../kit";
import { CIRCUIT, SCREEN } from "./circuit";

const made = (name: string, level = 0, lean = false): Kit => {
  const kit = new Kit(lean);
  CIRCUIT[name]!.levels[level]!.build(kit);
  return kit;
};
const corners = ({ vertices }: Piece): [number, number, number][] =>
  Array.from({ length: vertices.length / 8 }, (_, i) => [
    vertices[i * 8]!,
    vertices[i * 8 + 1]!,
    vertices[i * 8 + 2]!,
  ]);

test("models keep their budgets", () => {
  const budgets: Record<string, readonly number[]> = {
    screen: [2500, 400, 20],
    "camera-tower": [2200, 350, 20],
    "marshal-post": [1800, 250, 20],
    bridge: [5000, 900, 60],
    "board-0": [160, 12],
    "post-number-16": [60],
    "panel-red": [20],
  };
  for (const [name, levels] of Object.entries(budgets))
    levels.forEach((most, level) => {
      for (const lean of [false, true])
        expect(made(name, level, lean).triangles, `${name} ${level} ${lean}`).toBeLessThanOrEqual(
          most,
        );
    });
});

test("every name that is placed has its model", () => {
  const names = [
    ...Array.from({ length: 16 }, (_, i) => `post-number-${i + 1}`),
    ...Array.from({ length: 8 }, (_, i) => `board-${i}`),
    ...["yellow", "green", "red", "blue"].map((c) => `panel-${c}`),
  ];
  for (const name of names) expect(CIRCUIT[name], name).toBeDefined();
});

test("nothing of the screen lies where its picture goes", () => {
  for (const piece of made("screen").pieces())
    for (const [x, y, z] of corners(piece))
      if (
        Math.abs(x) < SCREEN.width / 2 - 0.01 &&
        Math.abs(y - SCREEN.y) < SCREEN.height / 2 - 0.01
      )
        expect(z).toBeGreaterThan(SCREEN.z + 0.01);
});

test("the bridge is clear of the road and the space between its walls", () => {
  for (const piece of made("bridge").pieces())
    for (const [x, y] of corners(piece))
      if (Math.abs(x) < 24) expect(y).toBeGreaterThanOrEqual(6.2);
});

test("marshals have their places free", () => {
  for (const piece of made("marshal-post").pieces())
    for (const [x, y, z] of corners(piece))
      for (const at of [-1.4, 1.5, 2.4])
        expect(Math.abs(x - at) < 0.25 && z > 0.5 && z < 1.3 && y > 0.05 && y < 2).toBe(false);
});

test("a light panel burns in front of its housing", () => {
  const [glow] = made("panel-green").pieces();
  expect(glow!.stuff.emissive).toBeDefined();
  expect(CIRCUIT["panel-green"]!.castsShadow).toBe(false);
  for (const [, y] of corners(glow!)) expect(Math.abs(y - 3.3)).toBeLessThan(0.4);
});
