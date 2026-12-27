import { describe, expect, test } from "vite-plus/test";
import {
  createEvening,
  type Evening,
  gatesFor,
  keyOf,
  LIMITS,
  type Memories,
  plan,
} from "./evening";
import { type Answer, brightness, DAY } from "./memory";
import { type CardSet, paste } from "./set";

const NOW = new Date(2027, 0, 4, 18).getTime();
/** The same numbers every time. */
const dice =
  (seed = 7) =>
  (): number =>
    (seed = (seed * 16807) % 2147483647) / 2147483647;

const setOf = (n: number, more: Partial<CardSet> = {}): CardSet => ({
  id: "s",
  name: "S",
  ask: "front",
  cards: paste(Array.from({ length: n }, (_, i) => `q${i}\tword${i}`).join("\n")).cards.map(
    (c, i) => ({ ...c, id: String(i) }),
  ),
  ...more,
});

const start = (sets: CardSet[], memories: Memories, now = NOW, typing = true): Evening =>
  createEvening(sets, memories, now, { typing, random: dice() });

/** Visits whatever is open until nothing is left. */
function play(e: Evening, now: number, judge: (key: string, nth: number) => Answer = () => "good") {
  const log: [string, string][] = [];
  const seen = new Map<string, number>();
  while (e.left > 0) {
    const key = e.open()[0]!;
    const q = e.ask(key);
    log.push([key, q.form]);
    const nth = seen.get(key) ?? 0;
    if (q.form !== "learn") seen.set(key, nth + 1);
    e.answer(key, judge(key, nth), now + log.length * 10_000);
    if (log.length > 400) throw new Error("never ends");
  }
  return log;
}

describe("an evening", () => {
  test("a new card is shown, and asked by gates after some others", () => {
    const memories: Memories = new Map();
    const log = play(start([setOf(30)], memories), NOW);
    expect(log.filter(([, f]) => f === "learn")).toHaveLength(LIMITS.fresh);
    expect(log.filter(([, f]) => f === "gates")).toHaveLength(LIMITS.fresh);
    const first = log.findIndex(([k]) => k === "s/0");
    const again = log.findIndex(([k], i) => i > first && k === "s/0");
    expect(again - first).toBeGreaterThan(LIMITS.pause);
    expect(memories.size).toBe(LIMITS.fresh);
  });

  test("a missed card comes again, and after three misses it waits for tomorrow", () => {
    const memories: Memories = new Map();
    const e = start([setOf(5)], memories);
    const log = play(e, NOW, (key, nth) =>
      key === "s/0" || (key === "s/1" && nth === 0) ? "missed" : "good",
    );
    expect(log.filter(([k]) => k === "s/0")).toHaveLength(1 + LIMITS.tries);
    expect(log.filter(([k]) => k === "s/1")).toHaveLength(3);
    expect(e.tally).toMatchObject({ lit: 4, fresh: 4, asked: 0 });
    const next = plan([setOf(5)], memories, NOW + DAY);
    expect(next.due.map(([, c]) => c.id)).toEqual(["0"]);
  });

  test("the weakest lamps come first, and never more than the limit", () => {
    const memories: Memories = new Map();
    const set = setOf(60);
    set.cards.forEach((c, i) =>
      memories.set(keyOf(set, c), {
        due: NOW - DAY,
        last: NOW - (i + 2) * DAY,
        stability: 1,
        difficulty: 5,
        reps: 3,
        lapses: 0,
        held: true,
      }),
    );
    const { due, fresh } = plan([set], memories, NOW);
    expect(fresh).toEqual([]);
    expect(due).toHaveLength(LIMITS.due);
    expect(due[0]![1].id).toBe("59");
  });

  test("sinking islands ask nothing", () => {
    expect(start([setOf(5, { asleep: true })], new Map()).total).toBe(0);
  });

  test("only cards known from before count for the share that was remembered", () => {
    const memories: Memories = new Map();
    play(start([setOf(4)], memories), NOW);
    const later = NOW + 4 * DAY;
    const e = start([setOf(4)], memories, later);
    expect(e.total).toBe(4);
    play(e, later, (key, nth) => (key === "s/0" && nth === 0 ? "missed" : "good"));
    expect(e.tally).toMatchObject({ asked: 4, right: 3, lit: 4 });
  });
});

describe("forms", () => {
  test("typed answers are judged, and those with thumbs never have to type", () => {
    const seen = new Set<string>();
    for (const typing of [true, false]) {
      const memories: Memories = new Map();
      const set = setOf(6);
      let now = NOW;
      for (let day = 0; day < 90; day++, now += DAY)
        for (const [, form] of play(start([set], memories, now, typing), now))
          seen.add(`${typing} ${form}`);
    }
    expect([...seen].toSorted()).toEqual([
      "false gates",
      "false learn",
      "false say",
      "true gates",
      "true learn",
      "true say",
      "true write",
    ]);
  });

  test("both sides are asked in turn", () => {
    const memories: Memories = new Map();
    const set = setOf(4, { ask: "both" });
    const sides = new Set<boolean>();
    let now = NOW;
    for (let day = 0; day < 30; day++, now += DAY) {
      const e = start([set], memories, now);
      for (const key of e.open()) sides.add(e.ask(key).turned);
      play(e, now);
    }
    expect(sides.size).toBe(2);
  });

  test("gates: the right one and two others, near ones for numbers", () => {
    for (let seed = 1; seed < 50; seed++) {
      const gates = gatesFor(setOf(9), "word3", "back", dice(seed))!;
      expect(new Set(gates).size).toBe(3);
      expect(gates).toContain("word3");
      const near = gatesFor(setOf(1), "1", "back", dice(seed))!;
      expect(new Set(near).size).toBe(3);
      expect(near.every((n) => Number(n) >= 0)).toBe(true);
    }
    expect(gatesFor(setOf(2), "word1", "back", dice())).toBeNull();
  });
});

describe("a test at school", () => {
  const exam = "2027-01-15";

  test("every card burns brightly on its day", () => {
    const memories: Memories = new Map();
    const set = setOf(90, { exam });
    for (let day = 0; day < 11; day++) {
      const now = NOW + day * DAY;
      // One in eight is missed at first.
      let n = 0;
      play(start([set], memories, now), now, (_, nth) =>
        nth === 0 && n++ % 8 === 0 ? "missed" : "good",
      );
    }
    const morning = new Date(2027, 0, 15, 8).getTime();
    expect(memories.size).toBe(90);
    const levels = set.cards.map((c) => brightness(memories.get(keyOf(set, c)), morning));
    expect(levels.filter((b) => b > 0.75).length).toBeGreaterThan(80);
  });

  test("without one there is no hurry", () => {
    const memories: Memories = new Map();
    expect(plan([setOf(90)], memories, NOW).fresh).toHaveLength(LIMITS.fresh);
    expect(plan([setOf(90, { exam: "2026-12-01" })], memories, NOW).fresh).toHaveLength(
      LIMITS.fresh,
    );
  });
});
