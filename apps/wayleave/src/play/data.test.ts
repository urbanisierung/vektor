import { describe, expect, test } from "vite-plus/test";
import { newsFrom, type Numbers } from "./data";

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
  test("first house, milestones, an empty purse", () => {
    const news = newsFrom(calm, { ...calm, people: 120, money: -5 });
    expect(news.map((n) => n.code)).toEqual(["firstHouse", "milestone", "broke"]);
  });
  test("a new month tells who came and what is wanted", () => {
    const news = newsFrom(
      { ...calm, people: 200 },
      { ...calm, day: 31, people: 210, wish: [0, 0, 0.9, 0, 0] },
    );
    expect(news.map((n) => n.code)).toEqual(["newcomers", "needShops"]);
  });
});
