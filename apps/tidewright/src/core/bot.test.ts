import { expect, test } from "vite-plus/test";
import { Bot, run } from "./bot";
import { grow } from "./gen";
import { growNow } from "./keep";
import { CHAPTERS } from "./story";
import { DAY } from "./tide";
import { World } from "./world";

const play = (seed: number): World => {
  const w = new World(growNow(grow(seed)));
  expect(run(w, new Bot(w).story(), DAY * 30), `island ${seed}`).toBe(true);
  return w;
};
// The proof that it can be finished: by walking, digging, making and placing alone. ISLANDS=8 looks at more of them.
test("a program plays the whole story to the morning after the great tide", () => {
  const w = play(3);
  expect(w.chapter).toBe(CHAPTERS.length);
  expect(w.day).toBeGreaterThan(8);
  expect(w.relics.size).toBe(5);
}, 200_000);
test("the same island and the same hands come to the same evening", () => {
  const [a, b] = [0, 1].map(() => {
    const w = new World(growNow(grow(5)));
    run(w, new Bot(w).story(), DAY * 2);
    return [w.tick, w.x, w.z, w.chance.state, w.relics.size];
  });
  expect(a).toEqual(b);
}, 60_000);
test.runIf(process.env.ISLANDS)(
  "other islands can be finished, too",
  () => {
    for (let i = 0; i < Number(process.env.ISLANDS); i++) expect(play(100 + i * 977).chapter).toBe(CHAPTERS.length); // prettier-ignore
  },
  1_800_000,
);
