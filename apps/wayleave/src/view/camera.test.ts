import { afterAll, beforeAll, describe, expect, test, vi } from "vite-plus/test";
import type { Setup } from "../game";
import { createCamera, FARTHEST, NEAREST } from "./camera";

type Height = (x: number, z: number) => number;
const flat: Height = () => 10;
const hilly: Height = (x, z) => 60 + 50 * Math.sin(x / 190) * Math.cos(z / 230);
const wall: Height = (_, z) => (z > 30 && z < 60 ? 80 : 0);
const steepHills: Height = (x, z) => 150 + 160 * Math.sin(x / 210) * Math.cos(z / 170);

beforeAll(() => {
  vi.stubGlobal("document", {
    getElementById: () => ({ clientWidth: 1600, clientHeight: 900 }),
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

function make(height: Height = flat, look = "0,0,700,0.5", still = false) {
  const lens = {
    position: new Float32Array(3),
    target: new Float32Array(3),
    fov: 1,
    near: 1,
    roll: 0,
  };
  const params = new URLSearchParams({ look });
  const camera = createCamera({
    engine: { camera: lens },
    city: { height },
    still,
    params,
  } as unknown as Setup);
  const run = (seconds: number, fps = 60, each?: () => void): void => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      camera.update(1 / fps, 0);
      each?.();
    }
  };
  const at = (u: number, v: number) => {
    const out = { x: 0, z: 0 };
    expect(camera.pick(u, v, out)).toBe(true);
    return out;
  };
  const eye = () => [...lens.position] as [number, number, number];
  return { camera, lens, run, at, eye, height };
}

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

describe("camera", () => {
  test("reaches from the street to the valley and up to a plan", () => {
    expect(NEAREST).toBe(25);
    expect(FARTHEST).toBe(5200);
    const { camera, run, eye, lens } = make();
    camera.zoom(1e-6, 0.5, 0.5);
    run(2);
    expect(camera.distance).toBeCloseTo(NEAREST, 1);
    camera.turn(0, 9);
    run(2);
    const flatWay = Math.hypot(eye()[0] - lens.target[0]!, eye()[2] - lens.target[2]!);
    expect(flatWay).toBeLessThan(1);
    camera.turn(0, -0.1);
    run(2);
    expect(Math.hypot(eye()[0] - lens.target[0]!, eye()[2] - lens.target[2]!)).toBeGreaterThan(1);
  });

  test("pick and project are inverse; the sky is not picked", () => {
    const { camera, run, at, height } = make(hilly);
    camera.zoom(0.3, 0.5, 0.5);
    run(2);
    const seen = { u: 0, v: 0 };
    for (const [u, v] of [
      [0.1, 0.6],
      [0.5, 0.5],
      [0.9, 0.95],
    ] as const) {
      const spot = at(u, v);
      expect(camera.project(spot.x, height(spot.x, spot.z), spot.z, seen)).toBe(true);
      expect(seen.u).toBeCloseTo(u, 2);
      expect(seen.v).toBeCloseTo(v, 2);
    }
    camera.turn(0, -9);
    camera.lens(75);
    run(2);
    expect(camera.pick(0.5, 0, { x: 0, z: 0 })).toBe(false);
  });

  test("project says false behind the camera", () => {
    const { camera, eye, lens } = make();
    const [x, y, z] = eye();
    const behind = [2 * x - lens.target[0]!, 2 * y - lens.target[1]!, 2 * z - lens.target[2]!];
    expect(camera.project(behind[0]!, behind[1]!, behind[2]!, { u: 0, v: 0 })).toBe(false);
  });

  test.each([
    ["flat", flat],
    ["hilly", hilly],
  ])("zoom keeps the pointer's ground point in every frame, %s", (_, height) => {
    for (const [factor, u, v] of [
      [0.15, 0.8, 0.7],
      [4, 0.2, 0.65],
    ] as const) {
      const { camera, run, at } = make(height);
      const under = at(u, v);
      camera.zoom(factor, u, v);
      let worst = 0;
      run(1.5, 60, () => {
        worst = Math.max(worst, apart(at(u, v), under) / camera.distance);
      });
      expect(camera.distance).toBeCloseTo(700 * factor, 0);
      expect(worst).toBeLessThan(0.005);
    }
  });

  test.each([
    ["flat", flat],
    ["hilly", hilly],
  ])("drag keeps the point under the finger, %s", (_, height) => {
    const { camera, at } = make(height);
    let [u, v] = [0.4, 0.6];
    const held = at(u, v);
    for (let i = 0; i < 20; i++) {
      camera.drag(u, v, u + 0.01, v + 0.008);
      u += 0.01;
      v += 0.008;
      expect(apart(at(u, v), held)).toBeLessThan(0.5);
    }
  });

  test("a pinch that drags while it zooms keeps the fingers' point", () => {
    const { camera, run, at } = make(hilly);
    const held = at(0.5, 0.6);
    camera.zoom(0.5, 0.5, 0.6);
    camera.drag(0.5, 0.6, 0.55, 0.65);
    run(1.5, 60, () => {
      expect(apart(at(0.55, 0.65), held)).toBeLessThan(0.005 * camera.distance);
    });
  });

  test("never in a hill or a house, and rises smoothly", () => {
    const { camera, run, eye, height } = make(steepHills, "0,0,60,0");
    const roof = (x: number, z: number) =>
      Math.sin(x / 40) * Math.sin(z / 40) > 0.5 ? height(x, z) + 30 : 0;
    camera.roof = roof;
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    camera.turn(0, -9);
    for (let i = 0; i < 600; i++) {
      camera.pan(random() * 40, random() * 40);
      camera.turn(random() * 0.3, 0);
      if (i % 40 === 0) camera.zoom(Math.exp(random() * 2), 0.5, 0.7);
      run(1 / 60);
      const [x, y, z] = eye();
      expect(y).toBeGreaterThanOrEqual(height(x, z) + 4 - 0.01);
      if (roof(x, z) > 0) expect(y).toBeGreaterThanOrEqual(roof(x, z) + 3 - 0.01);
    }
  });

  test("a hill between eye and target raises the view", () => {
    const { eye, lens } = make(wall, "0,0,200,0");
    const [, y, z] = eye();
    for (let t = 0.05; t < 0.95; t += 0.02) {
      const onZ = z + (lens.target[2]! - z) * t;
      expect(y + (lens.target[1]! - y) * t).toBeGreaterThan(wall(0, onZ));
    }
  });

  test("a fling goes on and dies, and input ends it", () => {
    const { camera, run, lens } = make();
    camera.fling(400, 0, 1, 0.5);
    run(0.5);
    const x = lens.target[0]!;
    expect(x).toBeGreaterThan(30);
    expect(camera.yaw).toBeGreaterThan(0.55);
    expect(camera.distance).toBeGreaterThan(710);
    run(1);
    expect(Math.abs(lens.target[0]! - x)).toBeLessThan(2);
    camera.fling(400, 0, 0, 0);
    camera.pan(0, 1);
    const before = lens.target[0]!;
    run(0.5);
    expect(lens.target[0]).toBeCloseTo(before, 1);
  });

  test("a flight arrives, rising over a long way", () => {
    const { camera, run, lens } = make(flat, "-1800,-1800,100,0");
    camera.fly(1800, 1800, 200, 2 * Math.PI + 1);
    expect(camera.flying).toBe(true);
    let highest = 0;
    run(1.7, 60, () => (highest = Math.max(highest, camera.distance)));
    expect(highest).toBeGreaterThan(1000);
    expect(camera.flying).toBe(false);
    expect(lens.target[0]).toBeCloseTo(1800, 1);
    expect(lens.target[2]).toBeCloseTo(1800, 1);
    expect(camera.distance).toBeCloseTo(200, 1);
    expect(camera.yaw).toBeCloseTo(1, 5);
  });

  test("input interrupts a flight, but empty key moves do not", () => {
    const { camera, run } = make();
    camera.fly(900, 0);
    camera.pan(0, 0);
    camera.turn(0, 0);
    expect(camera.flying).toBe(true);
    run(0.2);
    camera.zoom(0.9, 0.5, 0.5);
    expect(camera.flying).toBe(false);
  });

  test("follows until a pan, and lets the player turn and zoom", () => {
    const { camera, run, lens } = make();
    let x = 0;
    camera.follow((out) => {
      out.x = x += 0.5;
      out.z = 20;
      out.yaw = 1;
      return true;
    });
    run(2);
    camera.turn(0.3, 0);
    camera.zoom(0.5, 0.9, 0.9);
    run(2);
    expect(camera.following).toBe(true);
    expect(Math.abs(lens.target[0]! - x)).toBeLessThan(5);
    expect(camera.yaw).toBeCloseTo(1.3, 2);
    expect(camera.distance).toBeCloseTo(350, 0);
    camera.pan(5, 0);
    expect(camera.following).toBe(false);
    camera.follow(() => false);
    run(0.1);
    expect(camera.following).toBe(false);
  });

  test("the lens glides between its limits and back", () => {
    const { camera, run, lens } = make();
    const degrees = () => (lens.fov * 180) / Math.PI;
    camera.lens(5);
    run(0.05);
    expect(degrees()).toBeGreaterThan(20);
    run(2);
    expect(degrees()).toBeCloseTo(12, 2);
    camera.lens(null);
    run(2);
    expect(degrees()).toBeCloseTo(42, 2);
  });

  test("calm cuts", () => {
    const { camera, run, lens } = make();
    camera.calm = true;
    camera.fly(900, 300);
    expect(camera.flying).toBe(false);
    expect(lens.target[0]).toBeCloseTo(900, 3);
    camera.zoom(0.5, 0.5, 0.5);
    run(1 / 60);
    expect(camera.distance).toBeCloseTo(350, 3);
  });

  test("30 and 120 frames a second end nearly alike", () => {
    const [slow, fast] = [30, 120].map((fps) => {
      const { camera, run, eye } = make(hilly);
      camera.zoom(0.4, 0.7, 0.7);
      run(0.3, fps);
      camera.turn(0.5, 0.2);
      camera.pan(100, -50);
      run(0.5, fps);
      camera.fling(200, 100, 0.5, -0.3);
      run(1, fps);
      camera.fly(-600, 400, 300);
      run(0.5, fps);
      return eye();
    });
    for (let i = 0; i < 3; i++) expect(Math.abs(slow![i]! - fast![i]!)).toBeLessThan(3);
  });

  test("still looks take a lift as fifth number", () => {
    const a = make(flat, "100,200,500,0.5", true);
    const b = make(flat, "100,200,500,0.5,0.5", true);
    a.run(0.1);
    b.run(0.1);
    expect(a.lens.target[0]).toBe(100);
    expect(b.eye()[1]).toBeGreaterThan(a.eye()[1] + 50);
    const pitch = 0.42 + (0.5 * Math.log(500 / 28)) / Math.log(3200 / 28);
    expect(a.eye()[1]).toBeCloseTo(10 + 500 * Math.sin(pitch), 2);
  });
});
