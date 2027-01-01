import { expect, test } from "vite-plus/test";
import { aimAt, type Mark } from "./marker";

const out: Mark = { x: 0, y: 0, inside: false };
const camera = (target: [number, number, number], roll = 0) => ({
  position: new Float32Array([0, 100, 0]),
  target: new Float32Array(target),
  fov: Math.PI / 2,
  roll,
});
const north = camera([0, 100, -10]);

test("what is ahead is where one sees it", () => {
  expect(aimAt(out, north, 2, 0, 100, -500)).toEqual({ x: 0, y: 0, inside: true });
  // East is to the right when one looks north; half the height is 45 degrees up.
  const right = aimAt(out, north, 2, 500, 100, -500);
  expect(right.x).toBeCloseTo(0.5);
  expect(right.y).toBeCloseTo(0);
  expect(aimAt(out, north, 2, 0, 350, -500).y).toBeCloseTo(0.5);
  // Looking down, the thing below the middle of the view is still below.
  expect(aimAt(out, camera([0, 90, -10]), 2, 0, 0, -50).y).toBeLessThan(0);
});

test("the camera's roll turns it with the picture", () => {
  const { x, y } = aimAt(out, camera([0, 100, -10], Math.PI / 2), 1, 0, 350, -500);
  expect(Math.abs(x)).toBeCloseTo(0.5);
  expect(y).toBeCloseTo(0);
});

test("what is outside is at the edge, on the side to turn to", () => {
  const behind = aimAt(out, north, 2, 300, 100, 500);
  expect(behind.inside).toBe(false);
  expect(behind.x).toBeCloseTo(0.86);
  expect(aimAt(out, north, 2, -3000, 100, -10).x).toBeCloseTo(-0.86);
  for (let i = 0; i < 60; i++) {
    const a = aimAt(out, north, 1.7, Math.sin(i) * 900, i * 20, Math.cos(i) * 900);
    expect(Math.max(Math.abs(a.x), Math.abs(a.y))).toBeLessThanOrEqual(0.8601);
  }
});
