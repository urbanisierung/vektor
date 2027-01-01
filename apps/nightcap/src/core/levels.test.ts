import { describe, expect, test } from "vite-plus/test";
import { crowd } from "./level";
import { LEVELS, PARTS } from "./levels";
import { follow } from "./plan";
import { search } from "./search";
import { DREAMS } from "./tuning";
import { World } from "./world";

test("forty-five nights, nine to a part, each with a name of its own", () => {
  expect(PARTS.map((p) => p.length)).toEqual([9, 9, 9, 9, 9]);
  expect(new Set(LEVELS.map((l) => l.id)).size).toBe(45);
  expect(new Set(LEVELS.map((l) => l.name)).size).toBe(45);
  expect(new Set(LEVELS.flatMap((l) => Object.keys(l.stock))).size).toBe(DREAMS.length);
});
describe("every night can be won with all three marks, by the real rules", () => {
  test.each(LEVELS.map((l) => [l.id, l] as const))("%s", (_, level) => {
    const world = new World(level);
    const guide = follow(world, level.plan);
    expect(guide.done).toBe(true);
    expect([world.home, world.woken]).toEqual([crowd(level), 0]);
    expect(world.used).toBeLessThanOrEqual(level.par);
    expect(level.need).toBeLessThanOrEqual(crowd(level));
    // Nobody waits longer than five minutes for the end.
    expect(world.tick).toBeLessThan(18_000);
  });
});
test("no night is won by doing nothing", () => {
  for (const level of LEVELS) {
    const world = new World(level);
    follow(world, [], 9000);
    expect(world.won, level.id).toBe(false);
  }
}, 60_000);
test("one dream is enough for few nights only, and never at the end of a part", () => {
  for (let part = 0; part < 5; part++) {
    const pars = LEVELS.filter((l) => l.part === part).map((l) => l.par);
    if (part > 0) expect(pars.filter((p) => p === 1).length, `part ${part}`).toBeLessThanOrEqual(2);
    for (const p of pars.slice(6)) expect(p, `part ${part}`).toBeGreaterThanOrEqual(3);
  }
});

/** `SEARCH=700`: tries for each night whether it can also be won with fewer dreams than its mark asks for. Minutes; `ONLY=choir`: that one. */
test.runIf(process.env["SEARCH"])(
  "nobody finds a cheaper way",
  () => {
    const found: string[] = [];
    const only = process.env["ONLY"];
    for (const level of LEVELS.filter((l) => l.par > 1 && (!only || l.id === only))) {
      for (const way of search(level, {
        dreams: level.par - 1,
        tries: Number(process.env["SEARCH"]),
        seed: 1,
        longest: 9000,
      } as Parameters<typeof search>[1]))
        // prettier-ignore
        if (way && way.home >= level.need) {
        found.push(`${level.id}: ${way.home} home with ${way.deeds.length}`);
        break;
      }
    }
    expect(found).toEqual([]);
  },
  1_200_000,
);
