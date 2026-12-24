import { Act, Foe, FoeKind, FOES_AT, Hero, LAYOUT } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { createCamera } from "./camera";

type Ray = (
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
) => number;

const open: Ray = (...a) => a[6];
/** A flat wall or ceiling at `at` on one axis. */
const plane =
  (axis: 0 | 1 | 2, at: number): Ray =>
  (...a) => {
    const d = a[axis + 3]!;
    const t = d === 0 ? -1 : (at - a[axis]!) / d;
    return t >= 0 ? Math.min(t, a[6]) : a[6];
  };

function make(ray: Ray = open) {
  const camera = {
    position: new Float32Array(3),
    target: new Float32Array(3),
    fov: 1,
    near: 0.1,
    roll: 0,
  };
  let wall = ray;
  const view = createCamera(camera, {
    ray: (...a) => {
      expect(Math.hypot(a[3], a[4], a[5])).toBeCloseTo(1, 4);
      return wall(...a);
    },
  });
  const floats = new Float32Array(LAYOUT.floats);
  floats[Hero.lock] = -1;
  const run = (seconds: number, dt = 1 / 60, yaw = 0, pitch = 0) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) view.update(floats, yaw, pitch, dt);
  };
  const away = () => Math.hypot(...[0, 1, 2].map((i) => camera.position[i]! - camera.target[i]!));
  return { camera, view, floats, run, away, block: (next: Ray) => (wall = next) };
}

test("the camera stands behind her and comes closer at once when there is a wall", () => {
  const { camera, run, away, block } = make();
  run(1);
  expect(away()).toBeCloseTo(4.6, 2);
  expect(camera.position[2]).toBeGreaterThan(4);
  block(plane(2, 2));
  run(1 / 60);
  expect(camera.position[2]).toBeLessThanOrEqual(1.71);
  block(open);
  run(1 / 60);
  expect(camera.position[2]).toBeLessThan(2);
  run(2);
  expect(away()).toBeCloseTo(4.6, 1);
});

test("something beside the way is caught by the corner rays", () => {
  const { run, away } = make((...a) => (a[3] > 0.02 ? Math.min(2, a[6]) : a[6]));
  run(1);
  expect(away()).toBeLessThan(1.8);
});

test("under a low ceiling neither the pivot nor the camera goes through it", () => {
  const { camera, run } = make(plane(1, 1.8));
  run(1);
  expect(camera.target[1]).toBeLessThanOrEqual(1.51);
  expect(camera.position[1]).toBeLessThanOrEqual(1.51);
});

test("a warp snaps everything", () => {
  const a = make();
  a.floats[Hero.act] = Act.glide;
  a.run(1);
  a.floats[Hero.act] = Act.ground;
  a.floats[Hero.pos] = 100;
  a.run(1 / 60);
  const b = make();
  b.floats[Hero.pos] = 100;
  b.run(1 / 60);
  expect([...a.camera.position]).toEqual([...b.camera.position]);
  expect(a.camera.fov).toBe(b.camera.fov);
});

test("30 and 120 frames per second end in the same place", () => {
  const at = [30, 120].map((fps) => {
    const { camera, view, floats } = make();
    view.update(floats, 0, 0, 1 / fps);
    floats[Hero.act] = Act.glide;
    for (let i = 1; i <= fps; i++) {
      floats[Hero.pos] = (7.6 * i) / fps;
      floats[Hero.pos + 1] = (2 * i) / fps;
      view.update(floats, 0.3, -0.2, 1 / fps);
    }
    return camera.position;
  });
  for (let i = 0; i < 3; i++) expect(Math.abs(at[0]![i]! - at[1]![i]!)).toBeLessThan(0.02);
});

test("sprinting she is never far ahead, and a step up does not jerk", () => {
  const { camera, floats, run } = make();
  run(1);
  floats[Hero.vel] = 7.6;
  for (let i = 0; i < 60; i++) {
    floats[Hero.pos]! += 7.6 / 60;
    run(1 / 60);
  }
  expect(floats[Hero.pos]! + 0.3 - camera.target[0]!).toBeLessThan(0.25);
  floats[Hero.vel] = 0;
  run(2);
  floats[Hero.pos + 1] = 0.45;
  const before = camera.position[1]!;
  let last = before;
  for (let i = 0; i < 90; i++) {
    run(1 / 60);
    expect(Math.abs(camera.position[1]! - last)).toBeLessThan(0.05);
    last = camera.position[1]!;
  }
  expect(last - before).toBeCloseTo(0.45, 2);
});

test("locked on, both are framed from behind her", () => {
  const { camera, view, floats, run } = make();
  floats[FOES_AT + Foe.kind] = FoeKind.mower;
  floats[FOES_AT + Foe.pos] = 6;
  floats[Hero.lock] = 0;
  run(1);
  // The foe is towards +x, so the camera is towards -x of her.
  expect(view.yaw).toBeCloseTo(-Math.PI / 2, 2);
  expect(camera.position[0]).toBeLessThan(-5);
  expect(camera.target[0]).toBeGreaterThan(2);
  expect(camera.target[0]).toBeLessThan(4);
  floats[Hero.lock] = -1;
  run(1);
  expect(view.yaw).toBeCloseTo(0, 2);
});

test("locked on to a bell warden, its top and her feet are in the picture", () => {
  const { camera, floats, run } = make();
  floats[FOES_AT + Foe.kind] = FoeKind.bell;
  floats[Hero.lock] = 0;
  for (const apart of [3, 5, 9]) {
    floats[FOES_AT + Foe.pos] = apart;
    run(2);
    const [cx, cy] = camera.position as unknown as [number, number];
    const [tx, ty] = camera.target as unknown as [number, number];
    const middle = Math.atan2(ty - cy, tx - cx);
    // The Rake is the tallest, 7.5 m.
    expect(Math.atan2(7.5 - cy, apart - cx) - middle).toBeLessThan(camera.fov / 2);
    expect(middle - Math.atan2(-cy, -cx)).toBeLessThan(camera.fov / 2);
  }
});

test("swimming it stays over the water, diving it may go under", () => {
  const { camera, floats, run } = make();
  floats[Hero.pos + 1] = -1.25;
  floats[Hero.act] = Act.swim;
  run(2, 1 / 60, 0, 1);
  expect(camera.position[1]).toBeGreaterThan(0.25);
  floats[Hero.act] = Act.dive;
  floats[Hero.pos + 1] = -4;
  run(2, 1 / 60, 0, 1);
  expect(camera.position[1]).toBeLessThan(-3);
});

test("a hard landing shakes a little, and not with reduced motion", () => {
  for (const reduced of [false, true]) {
    const { camera, view, floats, run } = make();
    view.options.reduced = reduced;
    run(1);
    const still = [...camera.position];
    floats[Hero.act] = Act.air;
    floats[Hero.vel + 1] = -12;
    run(0.5);
    floats[Hero.act] = Act.ground;
    floats[Hero.vel + 1] = 0;
    let most = 0;
    for (let i = 0; i < 30; i++) {
      run(1 / 60);
      most = Math.max(most, Math.hypot(...still.map((v, j) => camera.position[j]! - v)));
    }
    if (reduced) expect(most).toBeLessThan(1e-4);
    else expect(most).toBeGreaterThan(0.003);
    expect(most).toBeLessThanOrEqual(0.0301);
    run(3);
    view.shake(1);
    run(1 / 60);
    expect(Math.abs(camera.roll)).toBeLessThanOrEqual((0.4 * Math.PI) / 180);
  }
});

test("no time passed gives finite numbers", () => {
  const { camera, run, view, floats } = make();
  view.update(floats, 0, 0, 0);
  run(0.1);
  view.update(floats, 1, 0.5, 0);
  for (const v of [...camera.position, ...camera.target, camera.fov, camera.roll])
    expect(Number.isFinite(v)).toBe(true);
});
