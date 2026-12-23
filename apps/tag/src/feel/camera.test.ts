import type { Camera } from "@vektor/engine";
import { Move, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { createView } from "./camera";

const FOV = 1.2;
const options = { fov: FOV, bob: true };
const DT = 1 / 60;

function setup() {
  const floats = new Float32Array(SEATS * RUNNER_STRIDE);
  floats[Runner.active] = 1;
  floats[Runner.height] = 1.8;
  const camera: Camera = {
    position: new Float32Array(3),
    target: new Float32Array(3),
    fov: 0,
    near: 0.1,
    roll: 0,
  };
  const view = createView();
  const run = (frames = 1, o = options, yaw = 0, pitch = 0, dt = DT) => {
    for (let i = 0; i < frames; i++) view.update(camera, floats, 0, yaw, pitch, dt, o);
  };
  const y = () => camera.position[1]!;
  return { floats, camera, view, run, y };
}

test("eye above the feet, view direction exactly yaw and pitch", () => {
  const s = setup();
  s.floats.set([3, 2, -4], Runner.pos);
  s.floats[Runner.lean] = 0.2;
  s.run(1, options, 0, 0);
  s.run(1, options, 2.5, -1.2);
  const [p, t] = [s.camera.position, s.camera.target];
  expect(s.y()).toBeCloseTo(3.65);
  expect(t[0]! - p[0]!).toBeCloseTo(-Math.sin(2.5) * Math.cos(-1.2), 5);
  expect(t[1]! - p[1]!).toBeCloseTo(Math.sin(-1.2), 5);
  expect(t[2]! - p[2]!).toBeCloseTo(-Math.cos(2.5) * Math.cos(-1.2), 5);
});

test("a wall on the left (lean right) eases the head to the right: negative camera roll", () => {
  const s = setup();
  s.run();
  s.floats[Runner.lean] = 0.21;
  s.floats[Runner.move] = Move.wallLeft;
  s.run();
  expect(s.camera.roll).toBeLessThan(0);
  expect(s.camera.roll).toBeGreaterThan(-0.15);
  s.run(12);
  expect(s.camera.roll).toBeCloseTo(-0.21, 2);
});

test("slide lowers the eye smoothly", () => {
  const s = setup();
  s.run();
  s.floats[Runner.height] = 1;
  s.run();
  expect(s.y()).toBeGreaterThan(1.1);
  expect(s.y()).toBeLessThan(1.65);
  s.run(12);
  expect(s.y()).toBeCloseTo(0.85, 1);
});

test("step-ups are smoothed, jumps and falls are not", () => {
  const s = setup();
  s.run();
  s.floats[Runner.pos + 1] = 0.35;
  s.run();
  expect(s.y()).toBeLessThan(1.8);
  s.run(30);
  expect(s.y()).toBeCloseTo(2, 3);

  s.floats[Runner.move] = Move.air;
  s.floats[Runner.pos + 1] = 0.6;
  s.run();
  expect(s.y()).toBeCloseTo(2.25, 4);
  s.floats[Runner.pos + 1] = 0.1;
  s.run();
  expect(s.y()).toBeCloseTo(1.75, 4);
});

test("landing dips at most 12 cm and springs back without wobble", () => {
  const s = setup();
  s.run();
  s.view.land(40);
  let low = s.y();
  for (let i = 0; i < 15; i++) {
    s.run();
    low = Math.min(low, s.y());
    expect(s.y()).toBeLessThanOrEqual(1.65 + 1e-6);
  }
  expect(low).toBeLessThan(1.56);
  expect(low).toBeGreaterThanOrEqual(1.53 - 1e-3);
  expect(s.y()).toBeGreaterThan(1.635);
});

test("bob follows the stride on the ground only; fov widens with speed", () => {
  const s = setup();
  s.floats[Runner.vel] = 13;
  s.run(60);
  expect(s.camera.fov).toBeCloseTo(FOV * 1.12, 3);
  const low = s.y();
  s.floats[Runner.stride] = 0.25;
  s.run();
  expect(s.y() - low).toBeCloseTo(0.025, 2);
  expect(s.camera.position[0]).not.toBeCloseTo(0, 3);
  s.floats[Runner.move] = Move.air;
  s.run(60);
  expect(s.y()).toBeCloseTo(1.65, 4);
  expect(s.camera.position[0]).toBeCloseTo(0, 4);
});

test("a lunge kicks the fov briefly", () => {
  const s = setup();
  s.run();
  s.floats[Runner.lunge] = 0.02;
  s.run();
  expect(s.camera.fov).toBeGreaterThan(FOV * 1.02);
  s.floats[Runner.lunge] = 0.5;
  s.run();
  expect(s.camera.fov).toBeCloseTo(FOV, 4);
});

test("bob off: no bob, dip or fov change, half roll", () => {
  const s = setup();
  const off = { fov: FOV, bob: false };
  s.floats[Runner.vel] = 13;
  s.floats[Runner.lean] = 0.2;
  s.floats[Runner.stride] = 0.25;
  s.floats[Runner.lunge] = 0.02;
  s.run(1, off);
  s.view.land(20);
  s.run(3, off);
  expect(s.y()).toBeCloseTo(1.65, 5);
  expect(s.camera.position[0]).toBeCloseTo(0, 6);
  expect(s.camera.fov).toBe(FOV);
  expect(s.camera.roll).toBeCloseTo(-0.1, 2);
});

test("a teleport snaps everything", () => {
  const s = setup();
  s.floats[Runner.vel] = 13;
  s.run(60);
  s.view.land(20);
  s.run();
  s.floats.fill(0, Runner.vel, Runner.vel + 3);
  s.floats.set([10, 0.2, 5], Runner.pos);
  s.floats[Runner.height] = 1;
  s.run();
  expect(s.y()).toBeCloseTo(1.05, 5);
  expect(s.camera.fov).toBeCloseTo(FOV, 5);
});

test("no NaN at dt 0, also on the first frame", () => {
  const s = setup();
  s.run(1, options, 0, 0, 0);
  s.view.land(10);
  s.floats[Runner.pos + 1] = 0.3;
  s.run(2, options, 0, 0, 0);
  for (const v of [...s.camera.position, ...s.camera.target, s.camera.fov, s.camera.roll]) {
    expect(Number.isFinite(v)).toBe(true);
  }
});
