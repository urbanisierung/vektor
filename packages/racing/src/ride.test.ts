import type { Camera } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { chaseCamera, cockpitCamera, createRide, type Followed, mountCamera } from "./index";

const camera = (): Camera => ({
  position: new Float32Array(3),
  target: new Float32Array(3),
  fov: 1,
  near: 0.1,
  roll: 0,
});
const north = (): Required<Followed> => ({
  pos: new Float32Array([0, 1, 0]),
  rot: new Float32Array([0, 0, 0, 1]),
  vel: new Float32Array([0, 0, -90]),
  steer: 0,
  rough: 0,
  hit: 0,
  gaze: 0,
  shake: 1,
  hubs: new Float32Array(4),
  floor: 0,
});
const DT = 1 / 60;
const RIDE = { hz: 10, damping: 0.2, gain: 1 };

test("a smooth road at full speed leaves the picture still, and a bump does not", () => {
  const nose = mountCamera({
    eye: [0, 0.4, 1],
    fov: 60,
    fovFast: 60,
    fast: 90,
    down: 0,
    ride: RIDE,
  });
  const [view, car] = [camera(), north()];
  for (let i = 0; i < 60; i++) nose.update(view, car, DT);
  expect([view.position[1], view.roll]).toEqual([Math.fround(1.4), 0]);
  // The two left wheels over a kerb.
  (car.hubs as Float32Array).set([0.8, 0, 0.8, 0]);
  for (let i = 0; i < 3; i++) nose.update(view, car, DT);
  expect(view.position[1]).toBeGreaterThan(1.4005);
  expect(view.roll).toBeGreaterThan(5e-4);
  (car.hubs as Float32Array).fill(0);
  for (let i = 0; i < 90; i++) nose.update(view, car, DT);
  expect(Math.abs(view.roll)).toBeLessThan(1e-4);
});

test("the floor is felt when it lands, not while it lies there; and the wish for no shake holds", () => {
  const ride = createRide(RIDE);
  const still = new Float32Array(4);
  let landed = 0;
  for (let i = 0; i < 6; i++) {
    ride.ride(DT, still, 1, 0, 1);
    landed = Math.max(landed, Math.abs(ride.y));
  }
  for (let i = 0; i < 120; i++) ride.ride(DT, still, 1, 0, 1);
  expect(landed).toBeGreaterThan(0.003);
  expect(Math.abs(ride.y)).toBeLessThan(1e-4);
  ride.ride(DT, still, 1, 1, 0);
  expect([ride.x, ride.y, ride.roll, ride.pitch].every((v) => v === 0)).toBe(true);
});

test("a head swings a little too far, settles, and keeps its horizon while the car rolls", () => {
  const head = cockpitCamera({ eye: [0, 0.5, 0], fov: 60, neck: true });
  const [view, car] = [camera(), north()];
  head.update(view, car, DT);
  // The car alone goes on at 4 g to the right: the head stays behind, to the left.
  let most = 0;
  for (let i = 0; i < 90; i++) {
    car.vel[0] = car.vel[0]! + 40 * DT;
    head.update(view, car, DT);
    most = Math.min(most, view.position[0]!);
  }
  const rest = view.position[0]!;
  expect(rest).toBeLessThan(-0.03);
  expect(most).toBeLessThan(rest * 1.1);
  expect(most).toBeGreaterThan(-0.08);
  // A quick roll of 0.1 rad: nearly all of it is seen on the car, not on the horizon.
  const level = cockpitCamera({ eye: [0, 0.5, 0], fov: 60, neck: true });
  const rolled = north();
  level.update(view, rolled, DT);
  rolled.rot.set([0, 0, Math.sin(0.05), Math.cos(0.05)]);
  level.update(view, rolled, DT);
  expect(Math.abs(view.roll)).toBeLessThan(0.02);
});

test("the chase camera runs up under braking and swings wide in a bend; calm keeps its place", () => {
  const shape = { back: 5, up: 1.5, fov: 50, fovFast: 60, fast: 90, weight: true };
  const [view, car] = [camera(), north()];
  const chase = chaseCamera(shape);
  for (let i = 0; i < 30; i++) chase.update(view, car, DT);
  expect(view.position[2]).toBeCloseTo(5, 1);
  for (let i = 0; i < 40; i++) {
    car.vel[2] = car.vel[2]! + 45 * DT;
    chase.update(view, car, DT);
  }
  expect(view.position[2]).toBeLessThan(4.6);
  expect(view.position[2]).toBeGreaterThan(4.2);
  const quiet = chaseCamera(shape);
  const other = north();
  for (let i = 0; i < 40; i++) {
    other.vel[2] = other.vel[2]! + 45 * DT;
    quiet.update(view, other, DT, false, true);
  }
  expect(view.position[2]).toBeCloseTo(5, 2);
});
