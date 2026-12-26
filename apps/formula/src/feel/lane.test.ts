import type { Edge, Node } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { createLane } from "./lane";

const edge = (wall: number): Edge => ({
  width: 6,
  camber: 0,
  kerb: 1,
  verge: 2,
  apron: 0,
  wall,
  near: 0,
  far: 0,
});
/** A circle of 400 m round, driven to the right, at height 5. */
const R = 400 / (2 * Math.PI);
const nodes: Node[] = Array.from({ length: 100 }, (_, i) => {
  const a = (i / 100) * 2 * Math.PI;
  return {
    pos: [R - R * Math.cos(a), 5, -R * Math.sin(a)] as const,
    left: edge(10),
    right: edge(14),
  };
});
const lane = createLane({
  nodes,
  length: 400,
  at: (places) => Float32Array.of(0, 5, 0, 0, 1, 0, 0, 0).subarray(0, (places.length / 2) * 8),
});

test("the road's bearing turns to the right round a circle", () => {
  expect(lane.bearing(2)).toBeCloseTo(0.03, 1);
  expect(lane.bearing(100)).toBeCloseTo(Math.PI / 2, 1);
});

test("a camera stays between the walls and over the ground", () => {
  const inside = new Float64Array([3, 8, 0]);
  lane.keep(inside, 396);
  expect([...inside]).toEqual([3, 8, 0]);
  const left = new Float64Array([-25, 4, 0]);
  lane.keep(left, 4);
  expect(left[0]).toBeCloseTo(-9.6, 1);
  expect(left[1]).toBeCloseTo(5.4);
  const right = new Float64Array([20, 8, 0]);
  lane.keep(right, 4);
  expect(right[0]).toBeCloseTo(13.6, 1);
});
