import { TEAMS } from "../brands";
import { expect, test } from "vite-plus/test";
import { Kit, type Model, type Piece } from "../kit";
import { START_LIGHT } from "../plan";
import { PITS } from "./pits";

const ten = (name: string): string[] => Array.from({ length: 10 }, (_, i) => `${name}-${i}`);
const made = (name: string, level = 0, lean = false): Kit => {
  const kit = new Kit(lean);
  PITS[name]!.levels[level]!.build(kit);
  return kit;
};
function points(pieces: Piece[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const { vertices } of pieces)
    for (let i = 0; i < vertices.length; i += 8)
      out.push([vertices[i]!, vertices[i + 1]!, vertices[i + 2]!]);
  return out;
}
function bounds(name: string, level = 0): { low: number[]; high: number[] } {
  const all = points(made(name, level).pieces());
  const of = (pick: (...v: number[]) => number) =>
    [0, 1, 2].map((a) => pick(...all.map((p) => p[a]!)));
  return { low: of(Math.min), high: of(Math.max) };
}
const budget = (name: string, most: number[]): void => {
  const model: Model = PITS[name]!;
  expect(model.levels.length, name).toBe(most.length);
  most.forEach((limit, level) => {
    for (const lean of [false, true]) {
      const kit = made(name, level, lean);
      expect(kit.triangles, `${name} ${level} ${lean}`).toBeGreaterThan(0);
      expect(kit.triangles, `${name} ${level} ${lean}`).toBeLessThanOrEqual(limit);
      expect(kit.pieces().length, `${name} ${level} stuffs`).toBeLessThanOrEqual(
        level === 2 ? 4 : 9,
      );
    }
  });
  // Phones get about a third near by.
  if (most.length > 1)
    expect(made(name, 0, true).triangles, name).toBeLessThan(made(name).triangles * 0.6);
};

test("has every model the pits are made of", () => {
  const names = [...ten("garage"), ...ten("pit-stand")];
  names.push("pits-end", "control-tower", "start-gantry", "start-light");
  expect(Object.keys(PITS).toSorted()).toEqual(names.toSorted());
});

test("keeps to the triangle budgets", () => {
  for (const name of ten("garage")) budget(name, [7000, 900, 80]);
  for (const name of ten("pit-stand")) budget(name, [1600, 250, 30]);
  budget("control-tower", [9000, 1500, 150]);
  budget("pits-end", [7000, 900, 80]);
  budget("start-gantry", [6000, 1500, 200]);
  budget("start-light", [80]);
  for (const name of ten("pit-stand")) expect(PITS[name]!.levels.at(-1)!.to).toBe(700);
  expect(PITS["start-light"]!.levels[0]!.to).toBe(1500);
  expect(PITS["start-light"]!.castsShadow).toBe(false);
});

test("bays are 18 m wide and the row's ends do not reach into them", () => {
  for (const level of [0, 1, 2]) {
    for (const name of ten("garage")) {
      const { low, high } = bounds(name, level);
      expect(low[0], name).toBeCloseTo(-9, 1);
      expect(high[0], name).toBeCloseTo(9, 1);
      expect(high[1], name).toBeLessThanOrEqual(13.9);
    }
    // Model +x runs from bay 0 towards bay 9 (see `arrange`): the entry end is at -x.
    expect(bounds("pits-end", level).high[0]).toBeLessThanOrEqual(0.01);
    expect(bounds("pits-end", level).low[0]).toBeGreaterThan(-7.7);
    expect(bounds("control-tower", level).low[0]).toBeGreaterThanOrEqual(-0.01);
    expect(bounds("control-tower", level).high[0]).toBeLessThanOrEqual(22.01);
  }
  expect(bounds("control-tower").high[1]).toBeGreaterThan(24);
});

test("teams are told apart by their colour, in linear light", () => {
  const colours = made("garage-0")
    .pieces()
    .map((p) => p.stuff.baseColor);
  const [red, , blue] = [1, 3, 5].map((at) => {
    const v = Number.parseInt(TEAMS[0]!.back.slice(at, at + 2), 16) / 255;
    return ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  expect(colours.some(([r, , b]) => Math.abs(r - red) < 0.002 && Math.abs(b - blue) < 0.002)).toBe(
    true,
  );
});

test("the gantry leaves the road free and holds the lights where the plan says", () => {
  const all = points(made("start-gantry").pieces());
  for (const [x, y] of all) if (x > -13 && x < 16) expect(y).toBeGreaterThan(5.9);
  for (let i = 0; i < 5; i++)
    expect(
      all.some(
        ([x, y]) => Math.abs(x - START_LIGHT.x(i) - 0.45) < 0.01 && Math.abs(y - 5.95) < 0.01,
      ),
    ).toBe(true);
});

test("the burning lamps lie just in front of the glasses, in the lower half", () => {
  for (const [x, y, z] of points(made("start-light").pieces())) {
    expect(Math.abs(x)).toBeLessThanOrEqual(0.151);
    expect(y).toBeLessThan(0);
    expect(z).toBeLessThan(-0.14);
    expect(z).toBeGreaterThan(-0.17);
  }
});

test("the stools of a pit stand leave the sitters' places free and carry them", () => {
  const all = points(made("pit-stand-0").pieces());
  for (const x of [-1.7, -0.85, 0, 0.85, 1.7])
    expect(
      all.some((p) => Math.abs(p[0] - x) < 0.25 && Math.abs(p[1] - 1.05) < 0.001 && p[2] > 0),
    ).toBe(true);
});

test("the house is closed towards the paddock on the lounge's floor", () => {
  const covered = made("garage-0")
    .pieces()
    .some(({ vertices, indices }) => {
      for (let t = 0; t < indices.length; t += 3) {
        const three = [0, 1, 2].map((c) => indices[t + c]! * 8);
        if (!three.every((v) => vertices[v + 5]! > 0.9 && vertices[v + 2]! > 17.7)) continue;
        // Is (0, 6.5), under the windows, inside the triangle?
        const sides = three.map((a, i) => {
          const b = three[(i + 1) % 3]!;
          const [ax, ay] = [vertices[a]!, vertices[a + 1]!];
          return (vertices[b]! - ax) * (6.5 - ay) - (vertices[b + 1]! - ay) * (0 - ax);
        });
        if (sides.every((s) => s >= 0)) return true;
      }
      return false;
    });
  expect(covered).toBe(true);
});
