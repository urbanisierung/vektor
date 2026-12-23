import { expect, test } from "vite-plus/test";
import { createRuns } from "./runs";

// 100 m square, flat, with a wall 30 m high at x = 0.
const side = 51;
const heights = Float32Array.from({ length: side * side }, (_, k) => (k % side === 25 ? 30 : 0));
const mesh = (x: number) => ({
  vertices: new Float32Array([x, 1, 0, 0, 1, 0, 0, 0]),
  indices: new Uint32Array(),
});

test("water in the light runs, water in shade comes to a stand", () => {
  const sun = { direction: new Float32Array([0.8, 0.6, 0]) };
  const west = { visible: true, held: 0 };
  const east = { visible: true, held: 0 };
  const update = createRuns(
    { side, spacing: 2, heights },
    [
      { water: west, mesh: mesh(-20) },
      { water: east, mesh: mesh(20) },
    ],
    sun,
  );
  update(0.016);
  expect([west.held, east.held]).toEqual([1, 0]); // from the start
  sun.direction.set([-0.8, 0.6, 0]);
  for (let i = 0; i < 10; i++) update(0.1);
  expect(west.held).toBeGreaterThan(0);
  expect(west.held).toBeLessThan(1);
  expect(east.held).toBeGreaterThan(0);
  for (let i = 0; i < 60; i++) update(0.1);
  expect([west.held, east.held]).toEqual([0, 1]);
});

test("at night all of it stands", () => {
  const water = { visible: true, held: 0 };
  const sun = { direction: new Float32Array([0.8, 0.6, 0]) };
  const update = createRuns(
    { side, spacing: 2, heights },
    [{ water, mesh: mesh(20) }],
    sun,
    () => true,
  );
  update(0.016);
  expect(water.held).toBe(1);
});
