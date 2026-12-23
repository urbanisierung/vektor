import { Door, portals, Room } from "@vektor/heist-wasm";
import { expect, test } from "vite-plus/test";
import { attenuation, doppler, muffleCutoff, muffleGain, pan, thrust } from "./audio-map";
import { CLOSED_COST, isVent, roomAt, ROOM_COUNT, roomSteps } from "./rooms";

test("points find their room", () => {
  expect(roomAt(0, 2, 5)).toBe(Room.atrium);
  expect(roomAt(-12, 1, -5)).toBe(Room.server);
  expect(isVent(roomAt(-7, 3.2, 0))).toBe(true);
  expect(roomAt(100, 0, 0, 3)).toBe(3);
});

test("every room is reachable, and closing doors only makes ways longer", () => {
  const open = new Uint8Array(ROOM_COUNT);
  const shut = new Uint8Array(ROOM_COUNT);
  let all = 0;
  for (const p of portals) if (p.door !== null) all |= Door.closed << (2 * p.door);
  roomSteps(Room.atrium, 0, open);
  roomSteps(Room.atrium, all >>> 0, shut);
  for (let i = 0; i < ROOM_COUNT; i++) {
    expect(open[i]).toBeLessThan(255);
    expect(shut[i]!).toBeGreaterThanOrEqual(open[i]!);
  }
  // The corridor lies behind a door of the atrium.
  expect(open[Room.corridor]).toBe(1);
  expect(shut[Room.corridor]!).toBeGreaterThan(1);
  expect(shut[Room.corridor]!).toBeLessThanOrEqual(CLOSED_COST + 1);
});

test("far and walled off is quieter and duller", () => {
  expect(attenuation(0.5)).toBe(1);
  expect(attenuation(20)).toBeLessThan(attenuation(5));
  expect(muffleGain(2)).toBeLessThan(muffleGain(1));
  expect(muffleCutoff(3)).toBeLessThan(muffleCutoff(1));
  expect(muffleCutoff(40)).toBe(250);
});

test("panning follows the side, and pitch the movement", () => {
  // Looking along -z, +x is on the right.
  expect(pan(5, 0, 0, -1)).toBeGreaterThan(0.5);
  expect(pan(-5, 0, 0, -1)).toBeLessThan(-0.5);
  expect(pan(0, -5, 0, -1)).toBeCloseTo(0);
  expect(doppler(10)).toBeLessThan(1);
  expect(doppler(-10)).toBeGreaterThan(1);
  expect(thrust(0, 0, 0)).toBe(0.5);
  expect(thrust(9, 3, 0)).toBe(1);
});
