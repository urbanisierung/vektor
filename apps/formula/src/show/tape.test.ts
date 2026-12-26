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
