import { Car, CAR_STRIDE, CueKind, OWN_AT, Phase, Word } from "@vektor/formula-wasm";
import { Cue, CUE_STRIDE } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { createMarks } from "./marks";

/** Three cars, 10 m apart, in a race of 1000 m a lap. */
function race() {
  const floats = new Float32Array(OWN_AT + 200);
  const words = new Uint32Array(74);
  const cues = new Float32Array(CUE_STRIDE * 8);
  const marks = createMarks(1000);
  const told: number[] = [];
  let time = 0;
  words[Word.phase] = Phase.race;
  words[Word.count] = 3;
  const order = (...cars: number[]): void => words.set(cars, Word.order);
  const at = (car: number, s: number): void => {
    floats[car * CAR_STRIDE + Car.s] = s;
    floats[car * CAR_STRIDE] = s;
  };
  order(0, 1, 2);
  at(0, 20);
  at(1, 10);
  at(2, 995);
  const run = (seconds: number, n = 0): void => {
    for (let i = 0; i < seconds * 10; i++) {
      time += 0.1;
      marks.update(time, { floats, words, cues }, i === 0 ? n : 0, (car) => told.push(car));
    }
  };
  const cue = (i: number, kind: number, car: number, strength: number): void => {
    cues[i * CUE_STRIDE + Cue.kind] = kind;
    cues[i * CUE_STRIDE + Cue.seat] = car;
    cues[i * CUE_STRIDE + Cue.strength] = strength;
  };
  return { marks, told, order, at, run, cue, kinds: () => marks.list.map((m) => m.kind) };
}

test("a pass is noted when it lasts, with who lost the place and when it began", () => {
  const r = race();
  r.run(12);
  r.order(0, 2, 1);
  r.run(0.5);
  r.order(0, 1, 2);
  r.run(3);
  expect(r.marks.list).toEqual([]);
  r.order(0, 2, 1);
  r.run(2);
  expect(r.marks.list).toHaveLength(1);
  expect(r.marks.list[0]).toMatchObject({ kind: "pass", car: 2, other: 1 });
  expect(r.marks.list[0]!.time).toBeCloseTo(15.6, 1);
  expect(r.told).toEqual([2]);
});

test("the crowd of the start and cars far apart are no passes", () => {
  const r = race();
  r.run(2);
  r.order(1, 0, 2);
  r.run(12);
  r.at(0, 400);
  r.order(0, 1, 2);
  r.run(3);
  expect(r.marks.list).toEqual([]);
});

test("one touch of two cars is one mark, and a light one none", () => {
  const r = race();
  r.at(1, 16);
  r.run(1);
  r.cue(0, CueKind.hit, 0, 7);
  r.cue(1, CueKind.hit, 1, 7);
  r.run(1, 2);
  expect(r.marks.list).toHaveLength(1);
  expect(r.marks.list[0]).toMatchObject({ kind: "hit", car: 0, other: 1 });
  r.cue(0, CueKind.hit, 2, 3);
  r.run(1, 1);
  expect(r.kinds()).toEqual(["hit"]);
  // The director hears of all three.
  expect(r.told).toEqual([0, 1, 2]);
});
