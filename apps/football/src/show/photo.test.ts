import { expect, test } from "vite-plus/test";
import { createShot, look, project } from "./shot";
import {
  createRig,
  focusOf,
  FOV,
  In,
  PITCH,
  sliderOf,
  steer,
  take,
  write,
  X,
  Y,
  YAW,
  Z,
} from "./photo";

const free = { x: 61, z: 42, roof: 26 };
const run = (rig: ReturnType<typeof createRig>, input: Float32Array, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) steer(rig, input, free, 1 / 60);
};
function at(x: number, y: number, z: number, ax: number, ay: number, az: number, fov = 0.6) {
  const rig = createRig();
  const shot = createShot();
  look(shot, x, y, z, ax, ay, az, fov);
  take(rig, shot, free);
  return rig;
}

test("moves level in the direction of view", () => {
  const rig = at(0, 10, 0, 10, 0, 0);
  const input = new Float32Array(In.size);
  input[In.forward] = 1;
  run(rig, input, 1);
  expect(rig.now[X]).toBeGreaterThan(5);
  expect(rig.now[Y]).toBeCloseTo(10, 3);
  expect(rig.now[Z]).toBeCloseTo(0, 3);
  input[In.forward] = 0;
  input[In.right] = 1;
  run(rig, input, 1);
  expect(rig.now[Z]).toBeGreaterThan(5);
});

test("stays in the free air, however long and fast", () => {
  const rig = at(0, 5, 10, 0, 0, 0);
  const input = new Float32Array(In.size);
  for (const sign of [1, -1]) {
    input[In.forward] = input[In.right] = input[In.up] = sign;
    input[In.fast] = 1;
    run(rig, input, 30);
    expect(Math.abs(rig.now[X]!)).toBeLessThanOrEqual(free.x);
    expect(Math.abs(rig.now[Z]!)).toBeLessThanOrEqual(free.z);
    expect(rig.now[Y]).toBeGreaterThanOrEqual(0.25);
    expect(rig.now[Y]).toBeLessThanOrEqual(free.roof - 0.3);
  }
  expect(rig.now[Y]).toBeCloseTo(0.25, 2);
});

test("zoom and tilt have ends, and what was turned is used up", () => {
  const rig = at(0, 5, 10, 0, 0, 0);
  const input = new Float32Array(In.size);
  input[In.zoom] = 50;
  input[In.tilt] = 50;
  steer(rig, input, free, 1 / 60);
  expect(input[In.zoom]).toBe(0);
  run(rig, input, 2);
  expect(rig.now[FOV]).toBeCloseTo(1.2, 3);
  expect(rig.now[PITCH]).toBeLessThanOrEqual(1.45);
  input[In.zoom] = -50;
  run(rig, input, 2);
  expect(rig.now[FOV]).toBeCloseTo(0.1, 3);
});

test("a turn to the left looks to the left", () => {
  const rig = at(0, 5, 10, 0, 5, 0);
  const input = new Float32Array(In.size);
  input[In.turn] = 0.5;
  run(rig, input, 2);
  const shot = createShot();
  write(rig, shot);
  expect(rig.now[YAW]).toBeCloseTo(0.5, 2);
  expect(shot.at[0]).toBeLessThan(0);
});

test("opens with the same picture, also from outside the free air", () => {
  const from = createShot();
  look(from, 0, 24, 82, 6, 0.5, 3, 0.3);
  const rig = createRig();
  take(rig, from, free);
  const shot = createShot();
  write(rig, shot);
  expect(shot.eye[2]).toBeLessThanOrEqual(free.z + 1e-4);
  const [a, b] = [new Float32Array(3), new Float32Array(3)];
  for (const [x, z] of [
    [6, 3],
    [12, 3],
  ]) {
    project(from, 1.7, x!, 0.5, z!, a);
    project(shot, 1.7, x!, 0.5, z!, b);
    expect(b[0]).toBeCloseTo(a[0]!, 1);
    expect(b[1]).toBeCloseTo(a[1]!, 1);
  }
});

test("the focus slider: all sharp at its left end", () => {
  expect(focusOf(0)).toBe(0);
  expect(focusOf(1)).toBeCloseTo(1);
  expect(focusOf(1000)).toBeCloseTo(150);
  expect(focusOf(sliderOf(23))).toBeCloseTo(23, 0);
  expect(sliderOf(0)).toBe(0);
});
