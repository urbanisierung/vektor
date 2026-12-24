/**
 * The one place where the display reads the sim. What the sim cannot answer yet (reasons of a building, news, history:
 * queries 4, 5, 9) is left out or worked out here from the plain numbers, and moves to the real query when `economy` has it.
 */
import { type City, Stat } from "@vektor/wayleave-wasm";
import type { NewsItem } from "./ports";

export interface Numbers {
  day: number;
  speed: number;
  money: number;
  /** Of last month. */
  income: number;
  expenses: number;
  people: number;
  jobs: number;
  /** Houses, flats, shops, offices, industry: -1..1. */
  wish: number[];
}

export function numbers(city: City): Numbers {
  const s = city.stats;
  return {
    day: s[Stat.day]!,
    speed: s[Stat.speed]!,
    money: s[Stat.money]!,
    income: s[Stat.income]!,
    expenses: s[Stat.expenses]!,
    people: s[Stat.people]!,
    jobs: s[Stat.jobs]!,
    wish: Array.from(s.subarray(Stat.wish, Stat.wish + 5)),
  };
}

const STEPS = [100, 500, 1000, 2500, 5000, 10_000, 25_000, 60_000, 100_000];
const WANTS = ["needHomes", "needHomes", "needShops", "needJobs", "needJobs"] as const;

/** News that the plain numbers tell, between one look and the next. */
export function newsFrom(before: Numbers, now: Numbers): NewsItem[] {
  const news: NewsItem[] = [];
  if (before.people === 0 && now.people > 0) news.push({ code: "firstHouse", n: now.people });
  for (const step of STEPS) {
    if (before.people < step && now.people >= step) news.push({ code: "milestone", n: step });
  }
  if (before.money >= 0 && now.money < 0) news.push({ code: "broke", n: Math.round(-now.money) });
  const newMonth = Math.floor(before.day / 30) !== Math.floor(now.day / 30);
  if (newMonth) {
    const moved = Math.round(now.people - before.people);
    const most = now.wish.reduce((best, w, i) => (w > now.wish[best]! ? i : best), 0);
    if (moved > 0) news.push({ code: "newcomers", n: moved });
    else if (moved < 0) news.push({ code: "leavers", n: -moved });
    if (now.wish[most]! > 0.5) news.push({ code: WANTS[most]!, n: 0 });
  }
  return news;
}
