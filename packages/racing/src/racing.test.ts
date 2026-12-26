import type { Camera, MeshData } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import {
  chaseCamera,
  cockpitCamera,
  type Course,
  createHands,
  createShake,
  extrude,
  mountCamera,
  type Followed,
  planOf,
  strip,
} from "./index";

/** Straight to the north, x is right. */
const north: Course = {
  length: 1000,
  at(places) {
    const out: number[] = [];
    for (let i = 0; i < places.length; i += 2)
      out.push(places[i + 1]!, 0, -places[i]!, 0, 1, 0, 0, 0);
    return out;
  },
};
/** Normal of a mesh's first triangle, by its winding. */
function facing({ vertices, indices }: MeshData): number[] {
  const p = (i: number) => vertices.subarray(indices[i]! * 8, indices[i]! * 8 + 3);
  const [a, b, c] = [p(0), p(1), p(2)];
  const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!] as const;
  const v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!] as const;
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const size = Math.hypot(...n);
  return n.map((x) => Math.round((x / size) * 100) / 100 + 0);
}

const across = (_: number, out: Float64Array) => out.set([-5, 0, 5]);

test("a strip lies face up and leaves out what is not wanted", () => {
  const all = strip(north, 0, 20, 4, 3, across);
  expect(facing(all)).toEqual([0, 1, 0]);
  expect(all.indices.length).toBe(5 * 2 * 6);
  const left = strip(north, 0, 20, 4, 3, across, undefined, (_, c) => c === 0);
  expect(left.indices.length).toBe(5 * 6);
});

test("a wall on the right shows its face to the road", () => {
  const wall = extrude(north, 0, 20, 4, () => 10, [
    [0, 0],
    [0, 1],
    [0.2, 1],
  ]);
  expect(facing(wall)).toEqual([-1, 0, 0]);
  expect([...wall.vertices.subarray(3, 6)].map((x) => x + 0)).toEqual([-1, 0, 0]);
  expect([...wall.vertices.subarray(19, 22)].map((x) => x + 0)).toEqual([0, 1, 0]);
});

const camera = (): Camera => ({
  position: new Float32Array(3),
  target: new Float32Array(3),
  fov: 1,
  near: 0.1,
  roll: 0,
});
const car = (): Followed => ({
  pos: new Float32Array([10, 1, -50]),
  rot: new Float32Array([0, 0, 0, 1]),
  vel: new Float32Array([0, 0, -60]),
  steer: 0,
});

test("cameras look where the car goes", () => {
  const view = camera();
  chaseCamera({ back: 5, up: 1.5, fov: 50, fovFast: 65, fast: 90 }).update(view, car(), 0.016);
  expect(view.position[0]).toBeCloseTo(10);
  expect(view.position[2]).toBeGreaterThan(-46);
  expect(view.target[2]).toBeLessThan(-50);
  cockpitCamera({ eye: [0, 0.5, 0.3], fov: 60 }).update(view, car(), 0.016);
  expect(view.position[2]).toBeCloseTo(-50.3);
  expect(view.target[2]).toBeLessThan(-60);
});

test("the head leans out of the bend and looks along the road", () => {
  const view = camera();
  const it = car();
  const head = cockpitCamera({ eye: [0, 0.5, 0], fov: 60 });
  head.update(view, it, 1 / 60);
  // 3 g to the right, straight on over a level road.
  for (let i = 0; i < 40; i++) {
    it.vel[0] = it.vel[0]! + 0.5;
    head.update(view, { ...it, gaze: 0.3, shake: 0 }, 1 / 60);
  }
  expect(view.position[0]).toBeLessThan(9.98);
  expect(view.position[0]).toBeGreaterThan(9.9);
  expect(view.target[0]).toBeGreaterThan(10.8);
  const level = camera();
  cockpitCamera({ eye: [0, 0.5, 0], fov: 60 }).update(
    level,
    { ...it, hit: 1 },
    1 / 60,
    false,
    true,
  );
  expect(level.position[0]).toBeCloseTo(10);
  expect(level.roll).toBeCloseTo(0);
});

test("gravel and blows shake, calm does not, and it passes", () => {
  const shake = createShake();
  let most = 0;
  for (let i = 0; i < 60; i++) {
    shake.update(1 / 60, 1, 1, 0, 1);
    most = Math.max(most, Math.abs(shake.y));
  }
  expect(most).toBeGreaterThan(0.008);
  expect(most).toBeLessThan(0.03);
  shake.update(1 / 60, 1, 1, 1, 0);
  expect([shake.x, shake.y, shake.roll, shake.pitch].every((v) => v === 0)).toBe(true);
  for (let i = 0; i < 120; i++) shake.update(1 / 60, 0, 0, 0, 1);
  expect(Math.abs(shake.y)).toBeLessThan(1e-4);
});

test("a mounted camera sits on the car and can look back", () => {
  const view = camera();
  const nose = mountCamera({ eye: [0, 0.4, 2], fov: 60, fovFast: 70, fast: 90, down: 0.05 });
  nose.update(view, car(), 0.016, false, true);
  expect(view.position[2]).toBeCloseTo(-52);
  expect(view.target[2]).toBeCloseTo(-62);
  expect(view.target[1]).toBeLessThan(view.position[1]!);
  nose.update(view, car(), 0.016, true, true);
  expect(view.target[2]).toBeCloseTo(-42);
});

test("keys turn the wheel gradually, and slower at speed", () => {
  const [slow, fast] = [createHands(), createHands()];
  for (let i = 0; i < 6; i++) {
    slow.update(1, 1, true, 10, 1 / 60);
    fast.update(1, 1, true, 80, 1 / 60);
  }
  expect(slow.steer).toBeGreaterThan(fast.steer);
  expect(fast.steer).toBeGreaterThan(0.1);
  expect(slow.steer).toBeLessThan(0.5);
  for (let i = 0; i < 12; i++) slow.update(0, 0, true, 10, 1 / 60);
  expect(slow.steer).toBe(0);
});

test("the plan fits its box", () => {
  const plan = planOf(
    [{ pos: [0, 0, 0] }, { pos: [100, 0, 0] }, { pos: [100, 0, -50] }],
    true,
    100,
    10,
  );
  const out: [number, number] = [0, 0];
  plan.place(0, 0, out);
  expect(out).toEqual([10, 70]);
  plan.place(100, -50, out);
  expect(out).toEqual([90, 30]);
});

test("feet that know only all or nothing are relieved in a corner, whatever steers", () => {
  const [analogue, pads] = [createHands(), createHands()];
  for (let i = 0; i < 120; i++) {
    analogue.update(1, -1, false, 60, 1 / 60);
    pads.update(1, -1, false, 60, 1 / 60, true);
  }
  expect(analogue.pedal).toBe(-1);
  expect(pads.steer).toBe(analogue.steer);
  expect(pads.pedal).toBeCloseTo(-0.25);
});
