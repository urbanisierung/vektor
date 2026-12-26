import { expect, test } from "vite-plus/test";
import { mouldOne } from "../mould";
import { PADDOCK, PADDOCK_LAYOUT, ROTOR } from "./paddock";
import { AREA, LANE } from "./paddock-layout";

/** Triangles allowed per level, from close by to far; the last number holds for all further levels. */
const BUDGETS: Record<string, readonly number[]> = {
  truck: [2600, 400, 30],
  hospitality: [4500, 600, 50],
  tent: [700, 80],
  container: [1500, 150],
  "tyre-stack": [1500, 150],
  forklift: [1500, 150],
  "scooter-row": [1500, 150],
  ambulance: [2600, 300, 25],
  recovery: [2600, 300, 25],
  helipad: [1500, 300, 120],
  helicopter: [6000, 900, 90],
};
const budgetOf = (name: string) => BUDGETS[name.replace(/-\d$/, "")]!;
const NAMES = [
  ...[0, 1, 2, 3, 4].map((i) => `truck-${i}`),
  ...[0, 1, 2].map((i) => `hospitality-${i}`),
  ...Object.keys(BUDGETS).filter((n) => n !== "truck" && n !== "hospitality"),
];

function boxOf(name: string, lean = false, level = 0) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const { vertices } of mouldOne(PADDOCK[name]!, lean).levels[level]!.pieces)
    for (let i = 0; i < vertices.length; i += 8)
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a]!, vertices[i + a]!);
        hi[a] = Math.max(hi[a]!, vertices[i + a]!);
      }
  return { lo, hi };
}

test("all models of the brief are there", () => {
  expect(Object.keys(PADDOCK).toSorted()).toEqual(NAMES.toSorted());
});

test.each(NAMES)("%s keeps its triangle budgets and few stuffs", (name) => {
  for (const lean of [false, true]) {
    const { levels } = mouldOne(PADDOCK[name]!, lean);
    levels.forEach(({ pieces }, i) => {
      const triangles = pieces.reduce((sum, p) => sum + p.indices.length / 3, 0);
      const budget = budgetOf(name)[Math.min(i, budgetOf(name).length - 1)]!;
      expect(triangles, `level ${i} lean ${lean}`).toBeGreaterThan(0);
      expect(triangles, `level ${i} lean ${lean}`).toBeLessThanOrEqual(
        lean && i === 0 ? budget * 0.6 : budget,
      );
      expect(pieces.length, `level ${i}`).toBeLessThanOrEqual(i === levels.length - 1 ? 5 : 8);
    });
  }
});

test("vehicles have their sizes", () => {
  const truck = boxOf("truck-0");
  expect(truck.hi[2]! - truck.lo[2]!).toBeCloseTo(16.5, 1);
  expect(truck.hi[1]).toBeCloseTo(4, 1);
  const van = boxOf("ambulance");
  expect(van.hi[0]! - van.lo[0]!).toBeGreaterThan(6);
  expect(van.hi[0]! - van.lo[0]!).toBeLessThan(6.6);
  const heli = boxOf("helicopter");
  expect(heli.lo[1]).toBeCloseTo(0, 1);
  expect(heli.hi[2]! - heli.lo[2]!).toBeGreaterThan(10.5);
  expect(heli.hi[2]! - heli.lo[2]!).toBeLessThan(11.5);
  // Blades turn above everything else of it.
  expect(ROTOR.y).toBeGreaterThanOrEqual(3.3);
  expect(heli.hi[1]).toBeLessThanOrEqual(ROTOR.y + 0.15);
  const pad = boxOf("helipad");
  expect(pad.hi[0]).toBeCloseTo(11, 1);
});

test("the layout stays on the paving, keeps the lane free and nothing overlaps", () => {
  expect(PADDOCK_LAYOUT.length).toBeGreaterThanOrEqual(60);
  expect(PADDOCK_LAYOUT.length).toBeLessThanOrEqual(90);
  const boxes = new Map(NAMES.map((n) => [n, boxOf(n)]));
  const placed = PADDOCK_LAYOUT.map(({ model, right, back, turn }) => {
    const { lo, hi } = boxes.get(model)!;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const corners = [lo[0]!, hi[0]!].flatMap((x) =>
      [lo[2]!, hi[2]!].map((z) => [right + c * x + s * z, back - s * x + c * z] as const),
    );
    const xs = corners.map((p) => p[0]);
    const zs = corners.map((p) => p[1]);
    return {
      model,
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      z0: Math.min(...zs),
      z1: Math.max(...zs),
    };
  });
  placed.forEach((a, i) => {
    const what = `${a.model} at ${a.x0.toFixed(1)} ${a.z0.toFixed(1)}`;
    expect(a.x0, what).toBeGreaterThanOrEqual(-AREA.right);
    expect(a.x1, what).toBeLessThanOrEqual(AREA.right);
    expect(a.z0, what).toBeGreaterThanOrEqual(AREA.back[0]);
    expect(a.z1, what).toBeLessThanOrEqual(AREA.back[1]);
    expect(a.z1 <= LANE.from || a.z0 >= LANE.to, `${what} in the lane`).toBe(true);
    for (const b of placed.slice(i + 1))
      expect(
        a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0,
        `${what} and ${b.model} at ${b.x0.toFixed(1)} ${b.z0.toFixed(1)}`,
      ).toBe(true);
  });
  expect(LANE.to - LANE.from).toBeGreaterThanOrEqual(9);
});
