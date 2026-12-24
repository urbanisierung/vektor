import { expect, test } from "vite-plus/test";
import {
  calendar,
  champion,
  form,
  goalBy,
  type MatchResult,
  newCup,
  newLeague,
  playDay,
  playRound,
  simulate,
  table,
  topScorers,
} from "./contests";
import { CLUBS, clubOf } from "./list";
import { squadOf } from "./squads";

const ids = CLUBS.map((c) => c.id);
const res = (home: string, away: string, a: number, b: number): MatchResult => ({
  home,
  away,
  goals: [a, b],
  scorers: [],
});

test("calendar: 15 days, everybody meets once, 7 or 8 at home", () => {
  const days = calendar(3);
  expect(days).toHaveLength(15);
  const pairs = new Set<string>();
  const homes = new Map<string, number>();
  for (const day of days) {
    expect(new Set(day.flatMap((f) => [f.home, f.away])).size).toBe(16);
    for (const f of day) {
      pairs.add([f.home, f.away].toSorted().join());
      homes.set(f.home, (homes.get(f.home) ?? 0) + 1);
    }
  }
  expect(pairs.size).toBe(120);
  for (const id of ids) expect([7, 8]).toContain(homes.get(id));
  expect(calendar(3)).toEqual(days);
  expect(calendar(4)).not.toEqual(days);
});

test("simulated results: deterministic, realistic, home and strength count", () => {
  expect(simulate("a", "isar", "spree")).toEqual(simulate("a", "isar", "spree"));
  // verbena 0.88 against grachten 0.8 is a gap of 0.08; orloj 0.75 and belvedere 0.86 of 0.11.
  let goals = 0;
  let strong = 0;
  let homeWins = 0;
  let awayWins = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const [a, b] = simulate(`${i}`, "isar", "isar").goals;
    goals += a + b;
    homeWins += a > b ? 1 : 0;
    awayWins += b > a ? 1 : 0;
    const home = i % 2 === 0;
    const r = simulate(`s${i}`, home ? "looms" : "prater", home ? "prater" : "looms");
    strong += (home ? r.goals[0] - r.goals[1] : r.goals[1] - r.goals[0]) > 0 ? 1 : 0;
  }
  expect(goals / n).toBeGreaterThan(2.5);
  expect(goals / n).toBeLessThan(2.9);
  expect(homeWins).toBeGreaterThan(awayWins * 1.15);
  expect(clubOf("looms").strength - clubOf("prater").strength).toBeCloseTo(0.11);
  expect(strong / n).toBeGreaterThan(0.45);
  expect(strong / n).toBeLessThan(0.58);
});

test("knockout draws are settled, scorers are named and forwards score more", () => {
  let extra = 0;
  let shootouts = 0;
  const by = { ST: 0, CB: 0, GK: 0 } as Record<string, number>;
  for (let i = 0; i < 600; i++) {
    const r = simulate(`k${i}`, "farol", "bogaz", true);
    const level = r.goals[0] === r.goals[1];
    if (r.extraTime) extra++;
    if (r.penalties) {
      shootouts++;
      expect(level).toBe(true);
      expect(r.penalties[0]).not.toBe(r.penalties[1]);
    } else expect(level).toBe(false);
    expect(r.scorers).toHaveLength(r.goals[0] + r.goals[1]);
    expect(r.scorers.filter((g) => g.club === "farol")).toHaveLength(r.goals[0]);
    for (const g of r.scorers) {
      const p = squadOf(clubOf(g.club))[g.player]!;
      expect(g.name).toBe(`${p.first} ${p.name}`);
      by[p.position] = (by[p.position] ?? 0) + 1;
    }
  }
  expect(extra).toBeGreaterThan(shootouts);
  expect(shootouts).toBeGreaterThan(20);
  expect(by["ST"]!).toBeGreaterThan(by["CB"]! * 3);
  expect(by["GK"]).toBe(0);
});

test("table: points, difference, goals, head to head, name", () => {
  const rows = table([
    res("isar", "spree", 1, 0),
    res("farol", "isar", 1, 0),
    res("spree", "farol", 1, 0),
  ]);
  expect(rows).toHaveLength(16);
  expect(rows.slice(0, 3).map((r) => r.club)).toEqual(["farol", "isar", "spree"]);
  expect(rows[0]).toMatchObject({ played: 2, won: 1, lost: 1, for: 1, against: 1, points: 3 });
  // Level on everything overall, the winner of their meeting goes first.
  const two = table([
    res("spree", "isar", 1, 0),
    res("isar", "pigna", 1, 0),
    res("prater", "spree", 1, 0),
  ]).map((r) => r.club);
  expect(two.indexOf("spree")).toBeLessThan(two.indexOf("isar"));
});

test("form and top scorers", () => {
  const list = [1, 0, 2, 3, 1, 0].map((a) => res("isar", "spree", a, 1));
  expect(form(list, "isar")).toEqual(["L", "W", "W", "D", "L"]);
  expect(form(list, "spree")).toEqual(["W", "L", "L", "D", "W"]);
  const r = res("isar", "spree", 3, 0);
  r.scorers = [goalBy("isar", 9, 5), goalBy("isar", 9, 50), goalBy("spree", 2, 60, true)];
  expect(topScorers([r])).toEqual([
    { club: "isar", player: 9, name: r.scorers[0]!.name, goals: 2 },
  ]);
});

test("a league season records the played match and simulates the rest", () => {
  let league = newLeague(7);
  const mine = calendar(7)[0]![0]!;
  const played = { ...res(mine.home, mine.away, 5, 0), scorers: [goalBy(mine.home, 9, 3)] };
  const next = playDay(league, played);
  expect(league.results).toHaveLength(0);
  expect(next.day).toBe(1);
  expect(next.results).toHaveLength(8);
  expect(next.results).toContainEqual(played);
  expect(playDay(league, played)).toEqual(next);
  expect(() => playDay(next, played)).toThrow(RangeError);
  league = JSON.parse(JSON.stringify(next));
  while (league.day < 15) league = playDay(league);
  expect(league.results).toHaveLength(120);
  expect(() => playDay(league)).toThrow(RangeError);
});

test("the cup: sixteen, four rounds, winners advance", () => {
  let cup = newCup(11);
  expect(newCup(11)).toEqual(cup);
  expect(newCup(12)).not.toEqual(cup);
  expect(new Set(cup.rounds[0]!.flatMap((f) => [f.home, f.away])).size).toBe(16);
  const mine = cup.rounds[0]![0]!;
  expect(() => playRound(cup, res(mine.home, mine.away, 1, 1))).toThrow(RangeError);
  cup = playRound(cup, { ...res(mine.home, mine.away, 1, 1), penalties: [3, 4] });
  expect(cup.rounds[1]![0]!.home).toBe(mine.away);
  expect(champion(cup)).toBeUndefined();
  while (!champion(cup)) cup = playRound(cup);
  expect(cup.rounds.map((r) => r.length)).toEqual([8, 4, 2, 1]);
  expect(cup.results.flat()).toHaveLength(15);
  expect(() => playRound(cup)).toThrow(RangeError);
});

test("a shootout ends as soon as one side cannot catch up", () => {
  for (let i = 0; i < 4000; i++) {
    const { penalties } = simulate(`so${i}`, "lanterns", "spree", true);
    if (!penalties) continue;
    const [a, b] = penalties;
    // Within five kicks each the last one decides: a lead of three at most.
    if (Math.max(a, b) <= 5) expect(Math.abs(a - b)).toBeLessThanOrEqual(3);
    expect(`${a}-${b}`).not.toMatch(/^(5-[012]|[012]-5|4-0|0-4)$/);
  }
});
