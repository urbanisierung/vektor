import { expect, test } from "vite-plus/test";
import { createRuns } from "./runs";

test("water stands and runs as the simulation says, slowly except at the start", () => {
  const [a, b] = [
    { visible: true, held: 0 },
    { visible: true, held: 0 },
  ];
  const standing = new Set([4]);
  const update = createRuns(
    [
      { water: a, part: 4 },
      { water: b, part: 7 },
    ],
    (part) => standing.has(part),
  );
  update(0.016);
  expect([a.held, b.held]).toEqual([1, 0]);
  standing.clear();
  standing.add(7);
  update(0.5);
  expect(a.held).toBeCloseTo(2 / 3);
  expect(b.held).toBeCloseTo(1 / 3);
  for (let i = 0; i < 10; i++) update(0.5);
  expect([a.held, b.held]).toEqual([0, 1]);
});
