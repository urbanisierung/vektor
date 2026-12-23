import type { Camera } from "@vektor/engine";
import {
  Box,
  BOX_STRIDE,
  Button,
  Ev,
  EVENT_CAP,
  EVENT_STRIDE,
  EventKind,
  loadSim,
  MAX_CARS,
  packInput,
  PARTS,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import wasm from "@vektor/sim-wasm/sim.wasm?url&inline";
import { describe, expect, test } from "vite-plus/test";
import { createChaseCamera } from "./camera";

const DT = 1 / 60;
const calm = { lookBack: false, reducedMotion: false, events: 0 };
const degrees = (d: number) => (d * Math.PI) / 180;

const newCamera = (): Camera => ({
  position: new Float32Array(3),
  target: new Float32Array(3),
  fov: 1,
  near: 0.1,
  roll: 0,
});

/** `boxes`: [cx, cy, cz, hx, hy, hz, qx, qy, qz, qw] each. */
function fakeSim(boxes: number[][] = []) {
  const data = new Float32Array(boxes.length * BOX_STRIDE);
  boxes.forEach((b, i) => data.set(b, i * BOX_STRIDE));
  const sim = {
    transforms: new Float32Array(MAX_CARS * PARTS * 16),
    telemetry: new Float32Array(MAX_CARS * TELEMETRY_STRIDE),
    boxes: data,
    boxCount: boxes.length,
    events: new Float32Array(EVENT_CAP * EVENT_STRIDE),
    localSlot: 0,
  };
  sim.telemetry[Tel.active] = 1;
  return sim as unknown as Sim;
}

/** Yaw 0 faces -Z, positive turns left. */
function place(sim: Sim, x: number, z: number, yaw = 0, y = 0.68) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  sim.transforms.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]);
}

const distance = (camera: Camera, x: number, z: number) =>
  Math.hypot(camera.position[0]! - x, camera.position[2]! - z);

/** Drives in a straight line at (vx, vz) with a fixed heading; returns the last position. */
function cruise(
  chase: ReturnType<typeof createChaseCamera>,
  camera: Camera,
  sim: Sim,
  vx: number,
  vz: number,
  seconds: number,
  dt = DT,
  opts = calm,
) {
  let x = 0;
  let z = 0;
  for (let i = 0; i <= Math.round(seconds / dt); i++) {
    x = vx * i * dt;
    z = vz * i * dt;
    place(sim, x, z);
    chase.update(camera, sim, dt, opts);
  }
  return [x, z] as const;
}

const run = (dt: number) => {
  const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim()];
  cruise(chase, camera, sim, 14, -14, 0.5, dt);
  return camera;
};

const shake = (car: number, reducedMotion: boolean, frames: number) => {
  const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim()];
  place(sim, 0, 0);
  chase.update(camera, sim, DT, calm);
  const rest = Array.from(camera.position);
  sim.events[Ev.kind] = EventKind.crash;
  sim.events[Ev.car] = car;
  sim.events[Ev.strength] = 12;
  chase.update(camera, sim, DT, { lookBack: false, reducedMotion, events: 1 });
  let moved = 0;
  for (let i = 0; i < frames; i++) {
    chase.update(camera, sim, DT, { ...calm, reducedMotion });
    if (i > frames - 10) {
      for (let k = 0; k < 3; k++) moved += Math.abs(camera.position[k]! - rest[k]!);
    }
  }
  return moved;
};

describe("chase camera", () => {
  test("snaps behind and above the car on the first call, looking ahead", () => {
    const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim()];
    place(sim, 3, 4);
    chase.update(camera, sim, DT, calm);
    expect(camera.position[0]).toBeCloseTo(3);
    expect(camera.position[2]).toBeGreaterThan(9);
    expect(camera.position[1]).toBeGreaterThan(2);
    expect(camera.target[2]).toBeLessThan(4);
    expect(camera.fov).toBeCloseTo(degrees(60));
  });

  test("follows the velocity in a slide, showing the flank", () => {
    const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim()];
    const [x, z] = cruise(chase, camera, sim, 14, -14, 3);
    // Heading is -Z, velocity is 45 degrees to the right: the eye sits back and to the left.
    expect(camera.position[0]! - x).toBeLessThan(-2);
    expect(camera.position[2]! - z).toBeGreaterThan(2);
  });

  test("keeps behind the heading when reversing", () => {
    const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim()];
    const [, z] = cruise(chase, camera, sim, 0, 10, 3);
    expect(camera.position[2]! - z).toBeGreaterThan(5);
  });

  test("smoothing does not depend on the frame rate", () => {
    const [a, b] = [run(1 / 30), run(1 / 120)];
    for (const i of [0, 1, 2]) expect(Math.abs(a.position[i]! - b.position[i]!)).toBeLessThan(0.4);
  });

  test("pulls in at a wall at once and eases out slowly", () => {
    const wall = [0, 2, 3.5, 20, 3, 0.15, 0, 0, 0, 1];
    const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim([wall])];
    place(sim, 0, -10);
    chase.update(camera, sim, DT, calm);
    const free = distance(camera, 0, -10);
    place(sim, 0, -3);
    chase.update(camera, sim, DT, calm);
    place(sim, 0, 0);
    chase.update(camera, sim, DT, calm);
    expect(camera.position[2]).toBeLessThan(3.35 - 0.3);
    place(sim, 0, -6);
    chase.update(camera, sim, DT, calm);
    expect(distance(camera, 0, -6)).toBeLessThan(free - 1);
    for (let i = 0; i < 300; i++) chase.update(camera, sim, DT, calm);
    expect(distance(camera, 0, -6)).toBeCloseTo(free, 1);
  });

  test("stays under a low ceiling, including a rotated one", () => {
    const q = Math.sin(0.05);
    for (const rot of [
      [0, 0, 0, 1],
      [q, 0, 0, Math.cos(0.05)],
    ]) {
      const ceiling = [0, 2.5, 0, 20, 0.15, 20, ...rot];
      const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim([ceiling])];
      place(sim, 0, 0);
      chase.update(camera, sim, DT, calm);
      // Bottom face height at the eye.
      const bottom =
        2.5 -
        0.15 / Math.cos(2 * Math.asin(rot[0]!)) -
        Math.tan(2 * Math.asin(rot[0]!)) * camera.position[2]!;
      expect(camera.position[1]).toBeLessThan(bottom);
    }
  });

  test("lookBack mirrors to the front without swinging", () => {
    const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim()];
    place(sim, 0, 0);
    chase.update(camera, sim, DT, calm);
    chase.update(camera, sim, DT, { ...calm, lookBack: true });
    expect(camera.position[2]).toBeLessThan(-5);
    expect(camera.target[2]).toBeGreaterThan(0);
    chase.update(camera, sim, DT, calm);
    expect(camera.position[2]).toBeGreaterThan(5);
  });

  test("widens the view with speed unless motion is reduced", () => {
    const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim()];
    cruise(chase, camera, sim, 0, -55, 3);
    expect(camera.fov).toBeCloseTo(degrees(78), 2);
    cruise(createChaseCamera(), camera, sim, 0, -55, 3, DT, { ...calm, reducedMotion: true });
    expect(camera.fov).toBeCloseTo(degrees(60));
  });

  test("shakes on the local car's events only, decaying, never when motion is reduced", () => {
    expect(shake(0, false, 9)).toBeGreaterThan(0.1);
    expect(shake(0, false, 240)).toBeLessThan(0.01);
    expect(shake(1, false, 9)).toBeCloseTo(0);
    expect(shake(0, true, 9)).toBeCloseTo(0);
  });

  test("snaps after a teleport", () => {
    const [chase, camera, sim] = [createChaseCamera(), newCamera(), fakeSim()];
    cruise(chase, camera, sim, 14, -14, 2);
    place(sim, -20, 15);
    chase.update(camera, sim, DT, calm);
    expect(camera.position[0]).toBeCloseTo(-20);
    expect(camera.position[2]).toBeGreaterThan(20);
  });
});

/** Index of a level box holding `p`, or -1. */
function boxAt(sim: Sim, p: Float32Array): number {
  for (let i = 0; i < sim.boxCount; i++) {
    const b = sim.boxes.subarray(i * BOX_STRIDE, (i + 1) * BOX_STRIDE);
    const v = [0, 1, 2].map((k) => p[k]! - b[Box.center + k]!);
    const [x, y, z] = [-b[Box.rot]!, -b[Box.rot + 1]!, -b[Box.rot + 2]!];
    const w = b[Box.rot + 3]!;
    const t = [
      2 * (y * v[2]! - z * v[1]!),
      2 * (z * v[0]! - x * v[2]!),
      2 * (x * v[1]! - y * v[0]!),
    ];
    const local = [
      v[0]! + w * t[0]! + y * t[2]! - z * t[1]!,
      v[1]! + w * t[1]! + z * t[0]! - x * t[2]!,
      v[2]! + w * t[2]! + x * t[1]! - y * t[0]!,
    ];
    if (local.every((c, k) => Math.abs(c) < b[Box.half + k]!)) return i;
  }
  return -1;
}

test("the eye is never inside the level during 60 s of fuzzed driving", async () => {
  const bytes = Uint8Array.from(atob(wasm.slice(wasm.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  for (const first of [1, 2, 3]) {
    let seed = first;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const sim = await loadSim(bytes);
    const [chase, camera] = [createChaseCamera(), newCamera()];
    const opts = { lookBack: false, reducedMotion: false, events: 0 };
    const inside: string[] = [];
    for (let tick = 0; tick < 3600; tick++) {
      if (tick % 30 === 0) {
        const buttons =
          (random() < 0.2 ? Button.handbrake : 0) |
          (random() < 0.4 ? Button.boost : 0) |
          (random() < 0.02 ? Button.reset : 0);
        const reverse = random() < 0.2;
        sim.setInput(packInput(random() * 2 - 1, reverse ? 0 : 1, reverse ? 1 : 0, buttons));
        opts.lookBack = random() < 0.15;
      }
      sim.step();
      sim.view(1);
      opts.events = sim.takeEvents();
      chase.update(camera, sim, DT, opts);
      const box = boxAt(sim, camera.position);
      if (box >= 0) inside.push(`tick ${tick} box ${box}`);
    }
    expect(inside).toEqual([]);
  }
}, 30_000);

test("the eye stays below the pipes and trays under the ceiling, even when shaken", () => {
  const chase = createChaseCamera();
  const camera = newCamera();
  const sim = fakeSim();
  // The lowest of them hang at 2.6 m (garage-services.ts); the near plane needs room as well.
  cruise(chase, camera, sim, 0, -20, 2);
  expect(camera.position[1]! + 0.14).toBeLessThan(2.5);
});
