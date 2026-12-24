import { expect, test } from "vite-plus/test";
import { Pose } from "./stage";
import { Things } from "./things";

const RADIUS = 0.3;
const make = (y: number) => {
  const things = new Things();
  // One metre wide and 0.6 deep, turned by a quarter: along z.
  const pose = new Pose(5, 4, 5, Math.PI / 2);
  things.set("a", { pose, min: [-0.5, y, -0.3], max: [0.5, 2, 0.3], describe: () => null });
  return things;
};

test("nobody walks through a machine", () => {
  const at = new Float64Array([4.5, 4, 5.2]);
  make(0).push(at, 1.8, RADIUS);
  expect(at[0]).toBeCloseTo(5 - 0.3 - RADIUS);
  expect(at[2]).toBeCloseTo(5.2);
  // From the middle, the short way out.
  at.set([5.05, 4, 5]);
  make(0).push(at, 1.8, RADIUS);
  expect(at[0]).toBeCloseTo(5.6);
});

test("what hangs on a wall or stands on another floor is not in the way", () => {
  const at = new Float64Array([4.9, 4, 5]);
  make(1.2).push(at, 1.8, RADIUS);
  expect([...at]).toEqual([4.9, 4, 5]);
  at.set([4.9, 0, 5]);
  make(0).push(at, 1.8, RADIUS);
  expect([...at]).toEqual([4.9, 0, 5]);
});
