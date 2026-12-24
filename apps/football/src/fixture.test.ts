import { expect, test } from "vite-plus/test";
import { CLUBS } from "./clubs/list";
import { squadOf } from "./clubs/squads";
import { apart, fixtureOf } from "./fixture";

test("no two teams ever look alike", () => {
  for (const home of CLUBS)
    for (const away of CLUBS) {
      if (home === away) continue;
      const { kits } = fixtureOf(new URLSearchParams({ home: home.id, away: away.id }));
      expect(apart(kits[0].shirt, kits[1].shirt), `${home.id} ${away.id}`).toBeGreaterThan(0.3);
    }
});

test("codes and ids are their own, and a squad stays the same", () => {
  expect(new Set(CLUBS.map((c) => c.code)).size).toBe(CLUBS.length);
  expect(new Set(CLUBS.map((c) => c.id)).size).toBe(CLUBS.length);
  expect(squadOf(CLUBS[3]!)).toEqual(squadOf(CLUBS[3]!));
});
