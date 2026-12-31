/**
 * The game from its beginning to its end, by the real rules: a good player goes up through all four leagues and wins every cup. Here
 * only the first league and the first cup; all of it with `WHOLE=1`, some minutes.
 */
import { expect, test } from "vite-plus/test";
import { Mind } from "./bot";
import { DRILLS } from "./drills";
import { finish, finishDay, finishDrill, fresh, GOALS, type Kept, type Kind, nextGoal, open } from "./keep"; // prettier-ignore
import { clubOf, cupFixture, CUPS, dayOf, type Fixture, LEAGUES, newSeason, placeOf, ROUNDS, seasonFixture } from "./league"; // prettier-ignore
import { type BoatName, BOAT_NAMES } from "./tuning";
import { type Crew, World } from "./world";

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
const FRIENDS: Crew[] = [
  { name: "Bo", boat: "duck" },
  { name: "Juno", boat: "zip" },
];
/** Plays a match as the page does, the best computer player at the helm. */
function play(
  kept: Kept,
  kind: Kind,
  f: Fixture,
  cup: { id: string; round: number } | null = null,
  boat: BoatName = kept.boat,
) {
  // prettier-ignore
  const world = new World({ tub: f.tub, twist: f.twist, seed: f.seed, seconds: f.seconds, teams: [[{ name: "You", boat }, ...FRIENDS.slice(0, f.size - 1)], clubOf(f.club).crew.slice(0, f.size)] }); // prettier-ignore
  const minds = world.boats.map((b) => new Mind(b, b.index === 0 ? 3 : b.team === 0 ? f.mate : f.skill, f.seed)); // prettier-ignore
  while (world.phase !== "over") {
    for (const m of minds) m.think(world);
    world.step();
    world.eventCount = 0;
  }
  return finish(kept, world, kind, cup);
}
function winCup(kept: Kept, id: string): number {
  const cup = CUPS.find((c) => c.id === id)!;
  let tries = 0;
  for (let round = 0; round < 3; tries++)
    if (play(kept, "cup", cupFixture(cup, round, 900 + tries * 7), { id, round }).won) round++;
  return tries;
}
function season(kept: Kept, seed: number): number {
  kept.season = newSeason(seed, kept.league, 1);
  for (let i = 0; i < ROUNDS; i++) play(kept, "season", seasonFixture(kept.season));
  return placeOf(kept.season);
}
test("the first league and the first cup can be won", () => {
  const kept = fresh();
  expect(winCup(kept, "duckling")).toBeLessThan(9);
  expect(season(kept, 4)).toBeLessThanOrEqual(2);
  expect(kept.league).toBe(1);
}, 120_000);
test.runIf(env["WHOLE"])(
  "all of it can be won",
  () => {
    const kept = fresh();
    for (let n = 1; kept.league < 3 || kept.titles === 0; n++) {
      const league = kept.league;
      console.log(LEAGUES[league], "season", n, "place", season(kept, n * 31), kept.matches);
      expect(n).toBeLessThan(25);
    }
    for (const { id } of CUPS) {
      // With the best boat that one has by then.
      kept.boat = BOAT_NAMES.findLast((b) => open(kept, "boat", b))!;
      console.log(id, winCup(kept, id), "matches", kept.boat);
    }
    for (const d of ["2026-01-01", "2026-01-02", "2026-01-03"]) {
      const { boat, rounds } = dayOf(d);
      finishDay(
        kept,
        d,
        rounds.reduce((n, f) => n + play(kept, "day", f, null, boat).points, 0),
      );
    }
    // The drills have their own proof.
    for (const d of DRILLS) finishDrill(kept, d.id, d.medals[0]);
    while (nextGoal(kept)) {
      play(kept, "quick", { ...seasonFixture(newSeason(kept.matches, 0, 1)), twist: "none" });
      if (kept.matches > 400) break;
    }
    console.log(kept.matches, "matches", JSON.stringify(kept));
    expect(GOALS.filter((g) => g.have(kept) < g.need).map((g) => g.id)).toEqual([]);
  },
  580_000,
);
