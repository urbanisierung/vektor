import { expect, test } from "vite-plus/test";
import { BALL, type Cloth, createCloth, gridLinks, STEP } from "./cloth";

const N = 9;
const GAP = 0.25;
/** A sheet facing +x, hung by its top row. */
function hung(): Cloth {
  const home = new Float32Array(N * N * 3);
  const normals = new Float32Array(N * N * 3);
  const pins = new Uint8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      home.set([0, 2 - j * GAP, (i - 4) * GAP], (j * N + i) * 3);
      normals[(j * N + i) * 3] = 1;
      if (j === 0) pins[i] = 1;
    }
  const index = Int32Array.from({ length: N * N }, (_, i) => i);
  return createCloth({ home, normals, pins, links: gridLinks(N, N, index, home), tether: 40 });
}
const run = (cloth: Cloth, seconds: number, each?: () => void): void => {
  for (let t = 0; t < seconds * 60; t++) {
    each?.();
    cloth.step(1 / 60);
  }
};
const middle = (4 * N + 4) * 3;

test("it hangs, stays where it is pinned and falls asleep", () => {
  const cloth = hung();
  run(cloth, 1);
  expect(cloth.asleep).toBe(true);
  expect(cloth.points[1]).toBe(2);
  expect(cloth.step(1 / 60)).toBe(false);
});

test("the ball never shows beyond the sheet", () => {
  const cloth = hung();
  // From the -x side, resting 6 cm beyond where the sheet hangs.
  run(cloth, 0.5, () => cloth.hit(-0.05, 1, 0, 0, 0, 0));
  const x = cloth.points[middle]!;
  expect(x).toBeGreaterThanOrEqual(-0.05 + BALL - 1e-3);
});

test("a shot makes a bulge that swings back and settles in 2 s", () => {
  const cloth = hung();
  const rest = cloth.points.slice();
  cloth.hit(-0.15, 1, 0, 20, 0, 0);
  let most = 0;
  let least = 0;
  run(cloth, 2, () => {
    const x = cloth.points[middle]! - rest[middle]!;
    most = Math.max(most, x);
    least = Math.min(least, x);
  });
  expect(most).toBeGreaterThan(0.12);
  expect(most).toBeLessThan(0.8);
  expect(least).toBeLessThan(-0.01);
  for (let i = 0; i < rest.length; i++)
    expect(Math.abs(cloth.points[i]! - rest[i]!)).toBeLessThan(0.02);
  run(cloth, 0.5);
  expect(cloth.asleep).toBe(true);
});

test("reset puts it at rest at once", () => {
  const cloth = hung();
  const rest = cloth.points.slice();
  cloth.hit(-0.15, 1, 0, 20, 0, 0);
  run(cloth, 0.1);
  cloth.reset();
  expect(cloth.points).toEqual(rest);
  expect(cloth.asleep).toBe(true);
});

test("a long frame takes four steps at most", () => {
  const a = hung();
  const b = hung();
  a.hit(-0.15, 1, 0, 20, 0, 0);
  b.hit(-0.15, 1, 0, 20, 0, 0);
  a.step(1);
  b.step(4 * STEP);
  expect(a.points).toEqual(b.points);
});
