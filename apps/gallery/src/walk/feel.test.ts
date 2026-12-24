import { expect, test } from "vite-plus/test";
import { boxes } from "../build/solids";
import type { Block as SolidBox } from "../build/things";
import { createFeel } from "./feel";
import { Walk, WALK_FLOATS } from "./walk";

const floor: SolidBox = { min: [-9, -0.2, -9], max: [9, 0, 9] };
const table: SolidBox = { min: [-1, 0.7, -1.5], max: [1, 0.75, -0.5] };
const wall: SolidBox = { min: [-1, 0, -1.5], max: [1, 3, -0.5] };

/** Where the head is after a while, relative to where the walk has it. */
function head(solids: SolidBox[], pitch: number, walk: (floats: Float32Array, i: number) => void) {
  const floats = new Float32Array(WALK_FLOATS);
  floats[Walk.grounded] = 1;
  const feel = createFeel(boxes([floor, ...solids]));
  const seen: number[][] = [];
  for (let i = 0; i < 120; i++) {
    walk(floats, i);
    const [position, target] = [new Float32Array(3), new Float32Array([0, 0, -1])];
    feel.apply(1 / 60, floats, 0, pitch, position, target);
    expect(target[2]! - position[2]!).toBeCloseTo(-1);
    seen.push([...position]);
  }
  return seen;
}

/** From the lowest to the highest eye. */
const swing = (seen: number[][]): number =>
  Math.max(...seen.map((p) => p[1]!)) - Math.min(...seen.map((p) => p[1]!));

test("the head bobs while walking and is almost still while standing", () => {
  const walking = head([], 0, (floats, i) => {
    floats[Walk.speed] = 3.2;
    floats[Walk.bob] = i * 0.053;
  });
  expect(swing(walking)).toBeGreaterThan(0.015);
  expect(swing(walking)).toBeLessThan(0.04);
  expect(swing(head([], 0, () => {}))).toBeLessThan(0.01);
});

test("looking down at a table leans over it, at a wall it does not", () => {
  expect(head([table], -0.8, () => {}).at(-1)![2]).toBeLessThan(-0.3);
  expect(head([table], 0, () => {}).at(-1)![2]).toBeCloseTo(0);
  expect(head([wall], -0.8, () => {}).at(-1)![2]).toBeCloseTo(0);
});
