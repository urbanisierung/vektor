import { News } from "@vektor/wayleave-wasm";
import { describe, expect, test } from "vite-plus/test";
import { newsFrom, type Numbers, simNews } from "./data";
import { createVoices } from "./voices";

const calm: Numbers = {
  day: 1,
  speed: 1,
  money: 100,
  income: 0,
  expenses: 0,
  people: 0,
  jobs: 0,
  wish: [0, 0, 0, 0, 0],
};

describe("news from the numbers", () => {
  test("nothing new, nothing said", () => {
    expect(newsFrom(calm, { ...calm })).toEqual([]);
  });
  test("only the first house: the sim tells the rest itself", () => {
    const now = { ...calm, day: 31, people: 120, money: -5, wish: [0, 0, 0.9, 0, 0] };
    expect(newsFrom(calm, now).map((n) => n.code)).toEqual(["firstHouse"]);
  });
});

describe("news of the sim", () => {
  const line = { number: 1, about: 0, day: 3, at: [10, 20] as const, n: 40 };
  test("every code has sentences that can be said, with and without a count", () => {
    for (const [name, code] of Object.entries(News)) {
      const item = simNews({ ...line, code });
      expect(item, name).not.toBeNull();
      expect(createVoices(() => 0).say(item!, 0), name).not.toBeNull();
    }
  });
  test("keeps the place, and drops counts that are no count of people", () => {
    expect(simNews({ ...line, code: News.fire })).toMatchObject({ code: "fire", x: 10, z: 20 });
    expect(simNews({ ...line, code: News.needHomes, n: 0.7 })!.n).toBe(0);
    expect(simNews({ ...line, code: News.noSchool, n: 30.4 })!.n).toBe(30);
    expect(simNews({ ...line, code: 99 })).toBeNull();
  });
});
