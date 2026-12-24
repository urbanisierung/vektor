import { expect, test } from "vite-plus/test";
import { aimGain, assist, targetAngles, TOUCH_LOOK } from "./aim";

test("slow drags aim finely, fast drags turn further", () => {
  expect(aimGain(0)).toBeLessThan(TOUCH_LOOK * 0.7);
  expect(aimGain(400)).toBeGreaterThan(aimGain(100));
  expect(aimGain(5000)).toBe(aimGain(2000));
  expect(aimGain(5000)).toBeLessThan(TOUCH_LOOK * 2);
});

test("angles to a target: yaw 0 looks along -z and grows to the left", () => {
  const at = targetAngles(0, 0, 0, -1, 1, -1);
  expect(at.yaw).toBeCloseTo(Math.PI / 4);
  expect(at.pitch).toBeCloseTo(Math.atan2(1, Math.SQRT2));
});

test("help slows the aim near a drone and draws it in, never past it", () => {
  const aim = { yaw: 0, pitch: 0 };
  const near = assist(aim, { yaw: 0.05, pitch: 0 }, 0.01, true);
  expect(near).toBeLessThan(1);
  expect(aim.yaw).toBeGreaterThan(0);
  expect(aim.yaw).toBeLessThanOrEqual(0.05);
  assist(aim, { yaw: 0.05, pitch: 0 }, 10, true);
  expect(aim.yaw).toBeCloseTo(0.05);
});

test("no pull without a finger at work, none for a far-off drone", () => {
  const aim = { yaw: 0, pitch: 0 };
  assist(aim, { yaw: 0.05, pitch: 0 }, 0.1, false);
  expect(aim.yaw).toBe(0);
  expect(assist(aim, { yaw: 1, pitch: 0 }, 0.1, true)).toBe(1);
  expect(aim.yaw).toBe(0);
});
