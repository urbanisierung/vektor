import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Car, CAR_STRIDE, LAYOUT, openDesk, OWN_AT, Pit, Status, Word } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { createTape } from "./tape";

const file = fileURLToPath(
  new URL("../../../../packages/formula-wasm/dist/sim.wasm", import.meta.url),
);

test("a stop is on the tape: how long it has stood, and what it waits for", () => {
  const floats = new Float32Array(OWN_AT + 200);
  const words = new Uint32Array(74);
  words[Word.count] = 2;
  const tape = createTape();
  for (let i = 0; i < 120; i++) {
    const stood = i / 60 - 0.5;
    words[Word.status + 1] = (stood > 0 ? Pit.standing : Pit.in) << Status.pit;
    floats[CAR_STRIDE + Car.stood] = Math.max(0, stood);
    floats[CAR_STRIDE + Car.penalty] = 5;
    floats[CAR_STRIDE + Car.speed] = stood > 0 ? 0 : 10;
    tape.record(1 / 60, floats, words);
  }
  tape.read(1.5, floats, words);
  expect(floats[CAR_STRIDE + Car.stood]).toBeCloseTo(1, 1);
  expect(floats[CAR_STRIDE + Car.penalty]).toBe(5);
  expect(floats[CAR_STRIDE + Car.spin]).toBeCloseTo(0);
});

test("the state of a car is on the tape: tyres one by one, floor, a bent arm, a puncture", () => {
  const [floats, words] = [new Float32Array(LAYOUT.floats), new Uint32Array(LAYOUT.words)];
  words[Word.count] = 1;
  const put = (at: number, ...values: number[]) => floats.set(values, at);
  put(Car.rot + 3, 1);
  put(Car.vel + 2, -50);
  put(Car.speed, 50);
  put(Car.spin, 50 / 0.355, 0, 50 / 0.355, 50 / 0.355);
  put(Car.slip, 0.4, 1.8, 0, 0);
  put(Car.worn, 0.2, 0.8, 0.4, 0.6);
  put(Car.flat, 0, 1, 0, 0);
  put(Car.dirt, 1, 0, 0, 1);
  put(Car.air, 1.6, 0, 1.6, 1.6);
  put(Car.under, 0.6);
  put(Car.align, -0.5);
  put(Car.turbo, 0.8);
  words[Word.status] = (1 << Status.puncture) | (1 << Status.bent) | 1;
  const tape = createTape();
  for (let i = 0; i < 30; i++) {
    put(Car.pos, 0, 0, (-50 * i) / 30);
    put(Car.bent, i < 15 ? 0 : -1);
    tape.record(1 / 30, floats, words);
  }
  const near = (at: number, n: number): number[] =>
    [...floats.subarray(at, at + n)].map((v) => Math.round(v * 10) / 10 + 0);
  floats.fill(9);
  tape.read(0.2, floats, words);
  expect(near(Car.worn, 4)).toEqual([0.2, 0.8, 0.4, 0.6]);
  expect(near(Car.wear, 1)).toEqual([0.5]);
  expect(near(Car.flat, 4)).toEqual([0, 1, 0, 0]);
  expect(near(Car.dirt, 4)).toEqual([1, 0, 0, 1]);
  expect(near(Car.air, 4).map((v) => v < 0.3)).toEqual([false, true, false, false]);
  expect([near(Car.under, 1), near(Car.turbo, 1)]).toEqual([[0.6], [0.8]]);
  expect(floats[Car.align]).toBeCloseTo(-0.5, 1);
  expect(floats[Car.bent]).toBe(0);
  // The wheel that stood is told from those that rolled.
  expect(floats[Car.along + 1]).toBeLessThan(-9);
  expect(floats[Car.along]).toBeCloseTo(0);
  expect(floats[Car.headwind]).toBeCloseTo(50, 0);
  tape.read(0.9, floats, words);
  expect(floats[Car.bent]).toBe(-1);
  expect(words[Word.status]).toBe((1 << Status.puncture) | (1 << Status.bent) | 1);
});

test("puts a race back: finely what was just now, closely what was long ago", async () => {
  const sim = await loadSim(await readFile(file), LAYOUT);
  const desk = openDesk(sim);
  sim.solo(0, 1, 0, 3);
  desk.race(3, 9, 19, 0.6);
  desk.autopilot(true);
  const tape = createTape();
  const kept: { time: number; floats: Float32Array; words: Uint32Array }[] = [];
  for (let i = 0; i < 60 * 60; i++) {
    sim.step();
    sim.view(1);
    tape.record(1 / 60, sim.floats, sim.words);
    if (i % 97 === 50)
      kept.push({ time: tape.to, floats: sim.floats.slice(), words: sim.words.slice() });
  }
  expect(tape.to).toBeCloseTo(60, 0);
  const [floats, words] = [sim.floats.slice(), sim.words.slice()];
  const worst = { old: 0, new: 0, turn: 0, speed: 0 };
  for (const then of kept.slice(1)) {
    tape.read(then.time, floats, words);
    for (let car = 0; car < 20; car++) {
      const o = car * CAR_STRIDE;
      const d = Math.hypot(...[0, 1, 2].map((k) => floats[o + k]! - then.floats[o + k]!));
      const age = then.time > tape.to - 29 ? "new" : "old";
      worst[age] = Math.max(worst[age], d);
      const dot = [3, 4, 5, 6].reduce((n, k) => n + floats[o + k]! * then.floats[o + k]!, 0);
      worst.turn = Math.max(worst.turn, 2 * Math.acos(Math.min(1, Math.abs(dot))));
      const speed = Math.abs(floats[o + Car.speed]! - then.floats[o + Car.speed]!);
      worst.speed = Math.max(worst.speed, speed);
    }
    expect(words[Word.phase]).toBe(then.words[Word.phase]);
  }
  expect(worst.new).toBeLessThan(0.02);
  expect(worst.old).toBeLessThan(0.12);
  expect(worst.turn).toBeLessThan(0.05);
  expect(worst.speed).toBeLessThan(2.5);
}, 30_000);

test("any length fits under 10 MB, from the first second to the last", () => {
  const tape = createTape();
  expect(tape.bytes).toBeLessThan(9e6);
  const [floats, words] = [new Float32Array(LAYOUT.floats), new Uint32Array(LAYOUT.words)];
  for (let car = 0; car < 20; car++) floats[car * CAR_STRIDE + Car.rot + 3] = 1;
  for (let i = 0; i <= 2000 * 10; i++) {
    floats[0] = i / 20;
    tape.record(0.1, floats, words);
  }
  for (const time of [0, 1, 777.77, 1500, 1995, 2000]) {
    tape.read(time, floats, words);
    expect(floats[0]).toBeCloseTo(time / 2, 1);
  }
  tape.clear();
  expect(tape.to).toBe(0);
});
