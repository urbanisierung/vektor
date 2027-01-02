import { Car, CAR_STRIDE, CueKind, Surface } from "@vektor/formula-wasm";
import { Cue, CUE_STRIDE } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { claims, feelOf, hitOf, respond, type Memory } from "./controls";

/** A word of `Word.cars`: gear, and the same surface under all wheels. */
const word = (gear: number, surface: number): number => {
  let w = (gear + 1) << 12;
  for (let i = 0; i < 4; i++) w |= (8 | surface) << (16 + i * 4);
  return w >>> 0;
};
const rolling = (speed: number): Float32Array => {
  const f = new Float32Array(CAR_STRIDE);
  f[Car.speed] = speed;
  f[Car.vel + 2] = -speed;
  f.fill(speed / 0.355, Car.spin, Car.spin + 4);
  f.fill(0.5, Car.slip, Car.slip + 4);
  f.fill(1900, Car.load, Car.load + 4);
  f.fill(1.6, Car.air, Car.air + 4);
  return f;
};
const memory = (): Memory => ({ car: -1, gear: 0 });
const feel = () => ({
  kerb: 0,
  slip: 0,
  lock: 0,
  rough: 0,
  hit: 0,
  shift: 0,
  floor: 0,
  speed: 0,
  flat: 0,
  turns: 0,
  front: 0,
});

test("a car that only rolls gives nothing to feel", () => {
  const [was, out] = [memory(), feel()];
  for (let i = 0; i < 2; i++) feelOf(rolling(50), 0, word(5, Surface.asphalt), 0, was, out);
  expect(out).toEqual({ ...feel(), speed: 50 });
});

test("tells lock-up from wheelspin, kerbs from grass, and feels shifts and the floor", () => {
  const [was, out] = [memory(), feel()];
  const f = rolling(50);
  feelOf(f, 0, word(5, Surface.asphalt), 0, was, out);
  f.fill(1.8, Car.slip, Car.slip + 4);
  f.fill(0, Car.spin, Car.spin + 4);
  feelOf(f, 0, word(4, Surface.kerb), 0, was, out);
  expect(out.lock).toBe(1);
  expect(out.slip).toBe(0);
  expect(out.kerb).toBeGreaterThan(0);
  expect(out.shift).toBe(1);
  f.fill(80 / 0.355, Car.spin, Car.spin + 4);
  feelOf(f, 0, word(4, Surface.gravel), 0, was, out);
  expect(out.lock).toBe(0);
  expect(out.slip).toBe(1);
  expect(out.rough).toBeGreaterThan(0.5);
  expect(out.shift).toBe(0);
  // In the air it slides in vain; the floor is felt then.
  f.fill(0, Car.load, Car.load + 4);
  f[Car.floor] = 0.25;
  feelOf(f, 0, word(4, Surface.kerb), 0, was, out);
  expect([out.slip, out.kerb, out.floor]).toEqual([0, 0, 0.5]);
});

test("the wheel pulls by what the front tyres do, and a flat side comes with its turns", () => {
  const [was, out] = [memory(), feel()];
  const f = rolling(40);
  f[Car.align] = -0.8;
  f[Car.flat + 2] = 0.5;
  feelOf(f, 0, word(5, Surface.asphalt), 0, was, out);
  expect(out.front).toBeCloseTo(0.8);
  expect([out.flat, out.turns]).toEqual([0.5, expect.closeTo(40 / 0.355 / (2 * Math.PI))]);
  f[Car.air] = 0.1;
  feelOf(f, 0, word(5, Surface.asphalt), 0, was, out);
  expect(out.flat).toBe(1);
});

test("following another car is not a shift", () => {
  const [was, out] = [memory(), feel()];
  feelOf(rolling(50), 0, word(5, 0), 0, was, out);
  feelOf(rolling(10), 0, word(2, 0), 3, was, out);
  expect(out.shift).toBe(0);
});

test("a blow counts for the car that took it, and only in its frame", () => {
  const cues = new Float32Array(2 * CUE_STRIDE);
  cues.set([CueKind.hit, 3], CUE_STRIDE);
  cues[CUE_STRIDE + Cue.strength] = 10;
  expect([hitOf(cues, 2, 3), hitOf(cues, 2, 0), hitOf(cues, 1, 3)]).toEqual([1, 0, 0]);
});

test("a device claims the car when it moves, not while it rests off centre", () => {
  const was = new Float32Array(2);
  expect(claims(was, 0.2, 0)).toBe(true);
  expect(claims(was, 0.21, 0)).toBe(false);
  expect(claims(was, 0.21, 1)).toBe(true);
});

test("sensitivity bends the response and leaves both ends where they are", () => {
  expect(respond(1, 0.5)).toBe(1);
  expect(respond(-1, 1.5)).toBe(-1);
  expect(respond(0, 1.5)).toBe(0);
  expect(respond(0.5, 1)).toBe(0.5);
  expect(respond(0.5, 1.5)).toBeGreaterThan(0.5);
  expect(respond(-0.5, 0.5)).toBe(-0.25);
});
