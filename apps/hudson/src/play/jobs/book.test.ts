import { describe, expect, test } from "vite-plus/test";
import { PLACES } from "../../places";
import {
  askedFor,
  dailyAddress,
  dailyCode,
  dayText,
  jobAddress,
  offers,
  readDay,
  shareText,
} from "./board";
import { KINDS, readCode } from "./job";
import {
  createLogbook,
  dayOf,
  levelOf,
  LOGBOOK_KEY,
  parseLogbook,
  pointsFor,
  RANKS,
  rankOf,
  type Touchdown,
} from "./logbook";

const NOW = Date.UTC(2026, 11, 31, 20);
function shelf(text: string | null = null) {
  const kept = new Map<string, string>();
  if (text !== null) kept.set(LOGBOOK_KEY, text);
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  };
}
const down: Touchdown = {
  aircraft: 0,
  sink: 1.2,
  across: 0,
  lamps: 0,
  sky: "clear",
  place: "como",
};
const job = { title: "Mail to Como", place: "como", aircraft: 1, kind: "mail", level: 2 } as const;

const lineOf = () => ({
  title: job.title,
  place: "como",
  aircraft: 1,
  seconds: 200,
  score: 80,
  medal: 2,
});

describe("the logbook", () => {
  test("begins empty, also from nonsense", () => {
    const empty = parseLogbook(null);
    expect(empty).toMatchObject({ points: 0, jobs: 0, landings: [0, 0, 0], lines: [], days: {} });
    for (const bad of [
      "",
      "{",
      "[]",
      "7",
      '{"points":-3,"seconds":"x","landings":[1e99],"places":["mars"],"days":{"x":1,"20000":{"medal":9}},"lines":[null,{"title":3}],"awards":["toString"],"kinds":{"mail":7}}',
    ])
      expect(parseLogbook(bad), bad).toEqual(empty);
  });

  test("keeps hours, landings, jobs and days over a reload", () => {
    const store = shelf();
    const book = createLogbook(store, () => NOW);
    for (let i = 0; i < 100; i++) book.fly(1, 0.5, 25);
    expect(store.kept.size).toBe(0);
    book.keep();
    expect(book.land(down)).toEqual(["first"]);
    expect(book.land({ ...down, sink: 0.3, across: 6, lamps: 1 })).toEqual([
      "feather",
      "across",
      "night",
    ]);
    const done = book.finish(job, { score: 80, medal: 2, seconds: 200.4 }, 20_818);
    expect(done).toEqual({ points: 100, rank: 0, promoted: false, awards: [] });
    book.finish(job, { score: 60, medal: 1, seconds: 300 }, 20_818);
    const again = createLogbook(store).data;
    expect(again).toEqual(book.data);
    expect(again.seconds[1]).toBe(50);
    expect(again.metres).toBe(2500);
    expect(again.softest).toBe(0.3);
    // The better one counts.
    expect(again.days["20818"]).toEqual({ score: 80, medal: 2, seconds: 200, tries: 2 });
    expect(again.lines[1]).toEqual({ ...lineOf(), day: 20_818 });
    expect(again.kinds).toEqual({ mail: 2 });
  });

  test("awards are given once, for what they say", () => {
    const book = createLogbook(null, () => NOW);
    const won = new Set<string>();
    const land = (more: Partial<Touchdown>) => {
      for (const award of book.land({ ...down, ...more })) {
        expect(won.has(award), award).toBe(false);
        won.add(award);
      }
    };
    for (const aircraft of [0, 1, 2]) land({ aircraft, sink: 0.2 });
    expect([...won]).toEqual(["first", "feather", "three"]);
    for (const sky of ["rain", "snow", "fog"] as const) land({ sky });
    expect(won.has("skies")).toBe(true);
    for (const { id } of PLACES.slice(0, 4)) land({ place: id });
    expect(won.has("places")).toBe(true);
    expect(book.soared()).toEqual(["buzzard"]);
    expect(book.soared()).toEqual([]);
    const awards: string[] = [];
    for (let i = 0; i < 25; i++)
      awards.push(
        ...book.finish(
          { ...job, kind: KINDS[i % 5]! },
          { score: 95, medal: 3, seconds: 100 },
          20_800 + i,
        ).awards,
      );
    expect(awards.toSorted()).toEqual(["gold", "mail", "week"]);
    expect(book.data.lines.length).toBe(25);
  });

  test("a rank takes a few good jobs, the last one many", () => {
    let points = 0;
    let jobs = 0;
    const needed = RANKS.map(({ from }) => {
      while (points < from) {
        points += pointsFor(80, levelOf(points));
        jobs++;
      }
      return jobs;
    });
    expect(needed[1]).toBeLessThan(5);
    expect(needed.at(-1)).toBeGreaterThan(40);
    expect(needed.at(-1)).toBeLessThan(80);
    expect(rankOf(0)).toBe(0);
    expect(levelOf(1e6)).toBe(5);
  });
});

describe("the board", () => {
  const book = { points: 0, jobs: 0, places: [] as string[] };

  test("offers three different jobs, one of them elsewhere", () => {
    for (const here of PLACES)
      for (const aircraft of [0, 1, 2])
        for (let jobs = 0; jobs < 12; jobs++) {
          const all = offers(here, aircraft, { ...book, jobs, points: jobs * 300 }).map((code) =>
            readCode(code)!,
          );
          expect(all.map((j) => j.place === here)).toEqual([true, true, false]);
          expect(all.every((j) => j.aircraft === aircraft)).toBe(true);
          expect(all[1]!.level).toBeGreaterThanOrEqual(all[0]!.level);
        }
    expect(offers(PLACES[0]!, 0, book)).not.toEqual(offers(PLACES[0]!, 0, book, 1));
    expect(offers(PLACES[0]!, 0, book)).not.toEqual(offers(PLACES[0]!, 0, { ...book, jobs: 1 }));
  });

  test("the flight of the day is the same all day, and goes everywhere", () => {
    const today = dayOf(NOW);
    expect(dailyCode(today)).toBe(dailyCode(dayOf(NOW - 19 * 3_600_000)));
    const year = Array.from({ length: 365 }, (_, i) => readCode(dailyCode(today + i))!);
    expect(new Set(year.map((j) => j.place.id)).size).toBe(PLACES.length);
    for (const kind of KINDS)
      expect(year.filter((j) => j.kind === kind).length).toBeGreaterThan(30);
    for (const aircraft of [0, 1, 2])
      expect(year.filter((j) => j.aircraft === aircraft).length).toBeGreaterThan(50);
    for (let i = 1; i < 365; i++) expect(year[i]!.place).not.toBe(year[i - 1]!.place);
  });

  test("addresses lead to the flight and are read back", () => {
    const day = dayOf(NOW);
    const at = "https://example.org/hudson/play/?city=venice&tier=low&stage=2&job=x";
    const daily = dailyAddress(day, at);
    const { place } = readCode(dailyCode(day))!;
    expect(new URL(daily).searchParams.get("stage")).toBeNull();
    expect(askedFor(new URL(daily).search, place, NOW)).toEqual({ code: dailyCode(day), day });
    const code = "como.mail.1.2.3";
    const como = PLACES.find((p) => p.id === "como")!;
    expect(askedFor(new URL(jobAddress(code, at)).search, como, NOW)).toEqual({ code, day: null });
    expect(askedFor("?job=como.mail.1.2.3", PLACES[0]!, NOW)).toBeNull();
    expect(readDay("2026-12-31", NOW)).toBe(day);
    for (const bad of ["2027-02-01", "2026-13-01", "2026-02-31", "yesterday", "1999-01-01", null])
      expect(readDay(bad, NOW), String(bad)).toBeNull();
  });

  test("the result can be passed on without anything of the player's own", () => {
    const day = dayOf(NOW);
    const text = shareText(
      day,
      "Mail to Como",
      { score: 84, medal: 2, seconds: 312 },
      "https://example.org/hudson/play/?tier=low&city=venice",
    );
    const lines = text.split("\n");
    expect(lines[0]).toBe("Hudson, flight of the day, 31 December 2026");
    expect(lines[2]).toBe("★★☆ 84 of 100, 5:12");
    expect(lines[3]).toMatch(/^https:\/\/example\.org\/hudson\/play\/\?.*daily=2026-12-31$/);
    expect(text).not.toContain("tier");
    expect(dayText(day)).toBe("31 December 2026");
  });
});
