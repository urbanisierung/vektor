import { expect, test } from "vite-plus/test";
import { finish, finishDay, finishDrill, fresh, GOALS, nextGoal, open, parse, today } from "./keep"; // prettier-ignore
import { cupFixture, CUPS, dayOf, LEAGUES, newSeason, nextLeague, placeOf, ROUNDS, seasonFixture, seasonOver, table } from "./league"; // prettier-ignore
import { World } from "./world";

const played = (ours: number, theirs: number, goals = ours): World => {
  const world = new World({ tub: "sink", twist: "none", seed: 1, seconds: 60, teams: [[{ name: "a", boat: "tug" }], [{ name: "b", boat: "tug" }]] }); // prettier-ignore
  world.score[0] = ours;
  world.score[1] = theirs;
  world.boats[0]!.tally.goals = goals;
  return world;
};

test("what is written is read back", () => {
  const kept = fresh();
  kept.season = newSeason(5, 0, 2);
  kept.club = "Rubber Souls";
  finish(kept, played(4, 1), "season", null);
  finishDrill(kept, "buoys", 21.337);
  finishDay(kept, "2026-05-04", 1800);
  expect(parse(JSON.stringify(kept))).toEqual(kept);
});
test("what does not fit is left out", () => {
  const base = fresh();
  for (const junk of [
    null,
    "",
    "[]",
    "7",
    "{",
    '{"season":{"seed":1}}',
    '{"goals":-3,"boat":"dish","club":"  "}',
    '{"tub":"moon","skill":9,"drills":{"buoys":"x"},"days":{"today":5}}',
  ])
    // prettier-ignore
    expect(parse(junk)).toEqual(base);
  // A boat that is not won yet is not there.
  expect(parse('{"boat":"wheel","goals":2}').boat).toBe("tug");
  expect(parse('{"boat":"wheel","goals":3}').boat).toBe("wheel");
  // A table of clubs that do not exist, or a draw.
  const season = newSeason(5, 0, 2);
  expect(parse(JSON.stringify({ season: { ...season, others: ["x", ...season.others.slice(1)] } })).season).toBeNull(); // prettier-ignore
  expect(parse(JSON.stringify({ season: { ...season, results: [{ ours: 1, theirs: 1 }] } })).season).toBeNull(); // prettier-ignore
});
test("a season has seven rounds, moves one up, and all points add up", () => {
  const kept = fresh();
  kept.season = newSeason(9, 0, 1);
  for (let i = 0; i < ROUNDS; i++) {
    const f = seasonFixture(kept.season);
    expect(f.skill).toBe(0);
    finish(kept, played(3, i % 3), "season", null);
    const rows = table(kept.season);
    expect(rows.length).toBe(8);
    expect(rows.every((r) => r.played === i + 1)).toBe(true);
    expect(rows.reduce((n, r) => n + r.points, 0)).toBe(4 * 3 * (i + 1));
    expect(rows.reduce((n, r) => n + r.scored - r.against, 0)).toBe(0);
  }
  expect(seasonOver(kept.season)).toBe(true);
  expect(placeOf(kept.season)).toBe(1);
  expect(kept.titles).toBe(1);
  expect(kept.league).toBe(1);
  expect(nextLeague({ ...kept.season, league: 3 })).toBe(LEAGUES.length - 1);
});
test("cups go on where one has won, and open what they promise", () => {
  const kept = fresh();
  let opened: string[] = [];
  for (let round = 0; round < 3; round++) {
    expect(cupFixture(CUPS[0]!, round, 1).skill).toBe(0);
    opened = finish(kept, played(2, 0), "cup", { id: "duckling", round }).opened.map((g) => g.id);
  }
  expect(kept.cups["duckling"]).toBe(3);
  expect(opened).toContain("dish");
  expect(open(kept, "boat", "dish")).toBe(true);
  finish(kept, played(0, 2), "cup", { id: "duckling", round: 0 });
  expect(kept.cups["duckling"]).toBe(3);
});
test("a day is the same for everybody, and another one tomorrow", () => {
  expect(dayOf("2026-05-04")).toEqual(dayOf("2026-05-04"));
  expect(dayOf("2026-05-04")).not.toEqual(dayOf("2026-05-05"));
  expect(today(new Date(2026, 0, 5))).toBe("2026-01-05");
  const kept = fresh();
  for (let i = 0; i < 80; i++) finishDay(kept, today(new Date(2026, 0, 1 + i)), i);
  expect(Object.keys(kept.days).length).toBe(60);
});
test("there is always something to win until there is nothing left", () => {
  const kept = fresh();
  expect(nextGoal(kept)).not.toBeNull();
  Object.assign(kept, { matches: 99, wins: 99, goals: 99, saves: 99, waves: 99, high: 99, crests: 99, dunks: 99, cups: { duckling: 3, kettle: 3, neon: 3, deluge: 3 }, days: { "2026-01-01": 1, "2026-01-02": 1, "2026-01-03": 1 }, drills: { buoys: 1, walls: 1, foam: 1, dives: 1, flight: 1, shots: 99 } }); // prettier-ignore
  expect(GOALS.filter((g) => g.have(kept) < g.need).map((g) => g.id)).toEqual([]);
  expect(nextGoal(kept)).toBeNull();
});
