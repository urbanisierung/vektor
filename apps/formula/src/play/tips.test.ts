import { Car, LAYOUT, Own, OWN_AT, Word } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { createTips } from "./tips";

function road() {
  const floats = new Float32Array(LAYOUT.floats);
  const words = new Uint32Array(LAYOUT.words);
  words[Word.status] = 1;
  floats[Car.speed] = 60;
  floats[OWN_AT + Own.time] = 100;
  floats.fill(100, Car.skin, Car.skin + 4);
  const known = new Set<string>();
  const said: string[] = [];
  const tips = createTips({ has: (id) => known.has(id), add: (id) => known.add(id) }, (text) =>
    said.push(text),
  );
  const drive = (seconds: number, help = 0): void => {
    for (let t = 0; t < seconds; t += 1 / 60) tips(1 / 60, floats, words, help);
  };
  return { floats, said, drive };
}

test("nothing is said of what was not felt", () => {
  const t = road();
  t.drive(60);
  expect(t.said).toEqual([]);
});

test("a locked wheel is explained when it locks, once, and not for a blink", () => {
  const t = road();
  t.drive(5);
  t.floats[Car.brake] = 1;
  t.floats[Car.along + 1] = -9;
  t.drive(0.1);
  expect(t.said).toEqual([]);
  t.drive(1);
  expect(t.said).toHaveLength(1);
  expect(t.said[0]).toContain("locked wheel");
  t.drive(60);
  expect(t.said).toHaveLength(1);
});

test("two at a time come one after the other, with a rest between", () => {
  const t = road();
  t.floats[Car.flat] = 0.5;
  t.floats[Car.wake] = 0.3;
  t.drive(8);
  expect(t.said).toHaveLength(1);
  t.drive(15);
  expect(t.said).toHaveLength(2);
});
