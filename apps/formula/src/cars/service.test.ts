import { expect, test } from "vite-plus/test";
import { LIFT, liftAt, noseOnCar, offAt, onAt, servedBy, wheelOnCar, workTime } from "./service";

test("the jacks lift before the wheels come off and are down by two seconds", () => {
  for (const front of [true, false]) {
    expect(liftAt(0.05, front)).toBe(0);
    expect(liftAt(0.4, front)).toBeCloseTo(LIFT);
    expect(liftAt(1.7, front)).toBeCloseTo(LIFT);
    expect(liftAt(2.05, front)).toBe(0);
    expect(liftAt(7, front)).toBe(0);
  }
});

test("a wheel is the crew's from when it comes off until the new one is on", () => {
  expect(wheelOnCar(0.2)).toBe(true);
  expect(wheelOnCar(0.6)).toBe(false);
  expect(wheelOnCar(1.2)).toBe(false);
  expect(wheelOnCar(1.45)).toBe(true);
  expect(offAt(0.45)).toBe(0);
  expect(offAt(0.9)).toBe(1);
  expect(onAt(0.9)).toBe(0);
  expect(onAt(1.4)).toBe(1);
});

test("a broken nose is away while two change it", () => {
  expect(noseOnCar(2)).toBe(true);
  expect(noseOnCar(3)).toBe(false);
  expect(noseOnCar(5.4)).toBe(true);
});

test("a penalty is waited out before anybody touches the car", () => {
  expect(workTime(3, 0)).toBe(3);
  expect(workTime(3, 5)).toBe(0);
  expect(workTime(6, 5)).toBe(1);
});

test("who is served is kept per sim", () => {
  const a = {};
  expect(servedBy(a)).toBe(servedBy(a));
  expect(servedBy({})).not.toBe(servedBy(a));
});
