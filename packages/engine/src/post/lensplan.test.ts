import { expect, test } from "vite-plus/test";
import { circleOfConfusion, lensPlan, motionScale, tapsFor } from "./lensplan";

const fov = 2 * Math.atan(0.5); // picture height = distance
const coc = (distance: number, aperture = 0.1) =>
  circleOfConfusion(distance, 20, aperture, fov, 1000);

test("the circle of confusion is signed: nothing at the focus, negative before it", () => {
  expect(coc(20)).toBe(0);
  expect(coc(40)).toBeCloseTo(0.5 * 0.1 * (1 / 20 - 1 / 40) * 1000);
  expect(coc(10)).toBeCloseTo(-0.5 * 0.1 * (1 / 10 - 1 / 20) * 1000);
});

test("the circle of confusion stops at 2% of the picture height", () => {
  expect(coc(Infinity, 5)).toBe(20);
  expect(coc(0.5, 5)).toBe(-20);
});

test("no aperture or no focus blurs nothing", () => {
  expect(coc(5, 0)).toBe(0);
  expect(circleOfConfusion(5, 0, 0.1, fov, 1000)).toBe(0);
});

test("motion is scaled by the open time of a 1/25 s frame, and guarded at dt 0", () => {
  expect(motionScale(0.5, 1, 1 / 50)).toBeCloseTo(1);
  expect(motionScale(0.5, 0.5, 1 / 50)).toBeCloseTo(0.5);
  expect(motionScale(1, 1, 0)).toBe(0);
  expect(motionScale(0, 1, 1 / 60)).toBe(0);
});

test("the plan says which parts run", () => {
  const lens = { focus: 20, aperture: 0, shutter: 0, speed: 1 };
  expect(lensPlan(lens, 1 / 60, false)).toEqual({ dof: false, motion: false });
  expect(lensPlan({ ...lens, aperture: 0.1 }, 1 / 60, false)).toEqual({ dof: true, motion: false });
  expect(lensPlan({ ...lens, shutter: 0.5 }, 1 / 60, false)).toEqual({ dof: false, motion: true });
  expect(lensPlan({ ...lens, shutter: 0.5 }, 1 / 60, true)).toEqual({ dof: false, motion: false });
  expect(lensPlan({ ...lens, shutter: 0.5 }, 0, false)).toEqual({ dof: false, motion: false });
});

test("leaner tiers take fewer taps", () => {
  expect(tapsFor("ultra")).toEqual({ gather: 32, motion: 12 });
  expect(tapsFor("medium").gather).toBe(16);
  expect(tapsFor("phone")).toEqual({ gather: 10, motion: 8 });
});
