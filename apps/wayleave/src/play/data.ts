/**
 * The one place where the display reads the plain numbers, and where the sim's news get the names that the voices know.
 */
import { type City, News, type NewsLine, Stat } from "@vektor/wayleave-wasm";
import type { NewsCode, NewsItem } from "./ports";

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

/** News that only the plain numbers tell. All else comes from the sim, see `simNews`. */
export function newsFrom(before: Numbers, now: Numbers): NewsItem[] {
  return before.people === 0 && now.people > 0 ? [{ code: "firstHouse", n: now.people }] : [];
}

/** `count`: whether the sim's `n` is one that a sentence may say. */
const told = (code: NewsCode, count = true) => ({ code, count });
const SIM: Readonly<Record<number, { code: NewsCode; count: boolean }>> = {
  [News.dark]: told("noPower"),
  [News.dry]: told("noWater"),
  [News.cold]: told("cold"),
  [News.sewage]: told("sewage"),
  [News.waste]: told("rubbish"),
  [News.fire]: told("fire"),
  [News.fireOut]: told("fireOut", false),
  [News.burnt]: told("burnt"),
  [News.crime]: told("crime"),
  [News.sick]: told("sick"),
  [News.schoolFull]: told("schoolFull"),
  [News.highFull]: told("highFull"),
  [News.noSchool]: told("noSchool"),
  [News.noPark]: told("noPark"),
  [News.smoke]: told("dirtyAir"),
  [News.noise]: told("noise"),
  [News.milestone]: told("milestone"),
  [News.left]: told("leavers"),
  [News.came]: told("newcomers"),
  [News.broke]: told("broke"),
  [News.ministry]: told("ministry"),
  [News.storm]: told("storm", false),
  [News.heat]: told("heat", false),
  [News.flood]: told("flood"),
  [News.floodOver]: told("floodOver", false),
  [News.idle]: told("needJobs"),
  [News.hands]: told("hands"),
  [News.level]: told("level"),
  // Their `n` is how strong the wish is, not a number of anything.
  [News.needHomes]: told("needHomes", false),
  [News.needShops]: told("needShops", false),
  [News.needWork]: told("needWork", false),
  [News.trade]: told("trade"),
  [News.loanPaid]: told("loanPaid", false),
  [News.rich]: told("rich"),
  [News.taxHigh]: told("taxHigh", false),
  [News.noFire]: told("noFire"),
};

export function simNews({ code, n, at }: NewsLine): NewsItem | null {
  const to = SIM[code];
  if (!to) return null;
  const item: NewsItem = { code: to.code, n: to.count ? Math.round(n) : 0 };
  if (at) [item.x, item.z] = at;
  return item;
}
