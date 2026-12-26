import { Car, CAR_STRIDE, CARS, Own, OWN_AT, Surface, Word } from "@vektor/formula-wasm";
import { describe, expect, it } from "vite-plus/test";
import { createFrame, createHearing, type Listening } from "./hear";

function race() {
  const floats = new Float32Array(OWN_AT + 16);
  const words = new Uint32Array(Word.cars + CARS);
  words[Word.count] = 2;
  const put = (car: number, at: number, value: number) => (floats[car * CAR_STRIDE + at] = value);
  // All four wheels on asphalt.
  const surfaces = (car: number, s: number) =>
    (words[Word.cars + car] = (((s | 8) * 0x1111) << 16) >>> 0);
  for (const car of [0, 1]) {
    surfaces(car, Surface.asphalt);
    put(car, Car.rpm, 10_000);
    put(car, Car.speed, 60);
    for (let w = 0; w < 4; w++) put(car, Car.spin + w, 60 / 0.36);
  }
  put(1, Car.pos, 5);
  floats[OWN_AT + Own.throttle] = 1;
  return { floats, words, put, surfaces };
}
const ear: Listening = { x: 0, y: 0, z: 0, fx: 0, fz: -1, own: 0, inside: true, outside: false };

describe("hearing a race", () => {
  it("takes the own engine from the own car and the other from its place", () => {
    const { floats, words } = race();
    const hearing = createHearing();
    const frame = createFrame();
    hearing.hear(frame, floats, words, ear, 1 / 60);
    expect(frame.own.rpm).toBe(10_000);
    expect(frame.own.load).toBeGreaterThan(0.9);
    const voice = frame.others.find((o) => o.level > 0)!;
    expect(voice.car).toBe(1);
    expect(voice.pan).toBeGreaterThan(0.6);
    expect(frame.others.filter((o) => o.level > 0)).toHaveLength(1);
  });

  it("drags when another brakes hard", () => {
    const { floats, words, put } = race();
    const hearing = createHearing();
    const frame = createFrame();
    for (let tick = 0; tick < 30; tick++) {
      put(1, Car.speed, 60 - tick * 0.6);
      hearing.hear(frame, floats, words, ear, 1 / 60);
    }
    expect(frame.others.find((o) => o.car === 1)!.load).toBeLessThan(0.2);
  });

  it("knows kerb, gravel and a standing wheel", () => {
    const { floats, words, put, surfaces } = race();
    const hearing = createHearing();
    const frame = createFrame();
    surfaces(0, Surface.gravel);
    hearing.hear(frame, floats, words, ear, 1 / 60);
    expect(frame.tyres.gravel).toBe(1);
    expect(frame.tyres.kerb).toBe(0);
    expect(frame.tyres.locked).toBe(0);
    floats[OWN_AT + Own.brake] = 1;
    put(0, Car.spin, 0);
    hearing.hear(frame, floats, words, ear, 1 / 60);
    expect(frame.tyres.locked).toBeGreaterThan(0);
  });

  it("has wind with speed and spray only in the wet, and nothing breaks without a car", () => {
    const { floats, words, put } = race();
    const hearing = createHearing();
    const frame = createFrame();
    hearing.hear(frame, floats, words, ear, 1 / 60);
    const fast = frame.wind;
    expect(frame.spray).toBe(0);
    put(0, Car.speed, 10);
    floats[OWN_AT + Own.wet] = 1;
    hearing.hear(frame, floats, words, ear, 1 / 60);
    expect(frame.wind).toBeLessThan(fast / 4);
    expect(frame.spray).toBeGreaterThan(0);
    expect(frame.rain).toBeGreaterThan(0);
    words[Word.count] = 0;
    hearing.hear(frame, floats, words, ear, 1 / 60);
    for (const value of [frame.wind, frame.crowd, frame.own.level])
      expect(value).toBeGreaterThanOrEqual(0);
    expect(frame.others.every((o) => o.level === 0)).toBe(true);
  });
});
