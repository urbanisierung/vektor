import { expect, it } from "vite-plus/test";
import { createScreen } from "./screen";

const camera = (target: number[], roll = 0) => ({
  position: new Float32Array([100, 50, 200]),
  target: new Float32Array(target),
  fov: Math.PI / 2,
  near: 0.1,
  roll,
});

it("places are where the camera sees them", () => {
  const screen = createScreen();
  const out = new Float64Array(3);
  // North, from above the ground.
  screen.look(camera([100, 50, 199]), 800, 400);
  expect(screen.place(out, 100, 50, 100)).toBe(true);
  expect([out[0], out[1]]).toEqual([400, 200]);
  // 100 m ahead and as far to the east is 45 degrees: half the height from the middle.
  screen.place(out, 200, 50, 100);
  expect(out[0]).toBeCloseTo(600);
  screen.place(out, 100, 100, 100);
  expect(out[1]).toBeCloseTo(100);
  expect(screen.place(out, 100, 50, 300)).toBe(false);
});

it("the picture turns with the head", () => {
  const screen = createScreen();
  const out = new Float64Array(3);
  // As `aimUp` sets it: the head to the right, so its up leans east: roll below zero.
  screen.look(camera([100, 50, 199], -Math.PI / 2), 800, 400);
  screen.place(out, 200, 50, 100);
  expect(out[0]).toBeCloseTo(400);
  expect(out[1]).toBeCloseTo(0);
});
