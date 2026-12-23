import { rooms, Room } from "@vektor/heist-wasm";
import { expect, test } from "vite-plus/test";
import type { Ray } from "../ray";
import {
  aimDir,
  clampTurretYaw,
  flightPose,
  freeDistance,
  MARGIN,
  settle,
  TURRET_TURN,
} from "./camera";

/** A wall across z = 2. */
const wall: Ray = (_x, _y, z, _dx, _dy, dz, max) =>
  dz > 1e-6 && z < 2 ? Math.min(max, (2 - z) / dz) : max;

test("yaw 0 looks along -z and grows to the left", () => {
  const d = new Float64Array(3);
  aimDir(0, 0, d);
  expect(d[2]).toBeCloseTo(-1);
  aimDir(Math.PI / 2, 0, d);
  expect(d[0]).toBeCloseTo(-1);
});

test("a turret's aim stops at its reach, also across the wrap", () => {
  expect(clampTurretYaw(0.3, 0)).toBeCloseTo(0.3);
  expect(clampTurretYaw(3.1, 0)).toBeCloseTo(TURRET_TURN);
  expect(Math.cos(clampTurretYaw(0.1, 2 * Math.PI - 0.1))).toBeCloseTo(Math.cos(0.1));
});

test("the camera keeps its margin from walls", () => {
  expect(freeDistance(wall, 0, 0, 0, 0, 0, 1, 1.5)).toBeCloseTo(1.5);
  expect(freeDistance(wall, 0, 0, 0, 0, 0, 1, 5)).toBeCloseTo(2 - MARGIN);
  expect(freeDistance(wall, 0, 0, 1.95, 0, 0, 1, 5)).toBe(0);
});

test("the spring comes to rest without overshooting", () => {
  const s = new Float64Array([1, 0]);
  for (let i = 0; i < 120; i++) {
    settle(s, 0, 8, 1 / 60);
    expect(s[0]).toBeGreaterThanOrEqual(0);
  }
  expect(s[0]).toBeLessThan(0.001);
});

test("the title flight stays in the atrium and has no jumps", () => {
  const { min, max } = rooms[Room.atrium]!;
  const at = new Float64Array(6);
  const before = new Float64Array(6);
  flightPose(0, before);
  for (let t = 0.1; t < 70; t += 0.1) {
    flightPose(t, at);
    for (let k = 0; k < 3; k++) {
      expect(at[k]).toBeGreaterThan(min[k]! + 0.4);
      expect(at[k]).toBeLessThan(max[k]! - 0.4);
      expect(Math.abs(at[k]! - before[k]!)).toBeLessThan(0.2);
    }
    before.set(at);
  }
});
