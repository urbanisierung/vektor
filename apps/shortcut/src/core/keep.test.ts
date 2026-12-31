import { expect, test } from "vite-plus/test";
import { finishDay, finishLevel, fit, fresh, isOpen, nextLevel, parse, rosettes, toSpend, unfit } from "./keep"; // prettier-ignore
import { LEVELS } from "./levels";
import type { World } from "./world";

const world = (more: Partial<World>): World =>
  ({
    phase: "won",
    tick: 1800,
    catches: 0,
    points: 500,
    mown: 40,
    clips: 1,
    nears: 2,
    ...more,
  }) as World;

test("three rosettes, each once", () => {
  const kept = fresh();
  expect(finishLevel(kept, "parterre-1", 20, world({ catches: 1 }))).toMatchObject({
    got: 1,
    fresh: 1,
  });
  expect(finishLevel(kept, "parterre-1", 40, world({}))).toMatchObject({ got: 7, fresh: 6 });
  expect(finishLevel(kept, "parterre-1", 40, world({ phase: "lost" }))).toMatchObject({
    got: 0,
    fresh: 0,
  });
  expect(rosettes(kept)).toBe(3);
  expect(kept.levels["parterre-1"]).toEqual({ rosettes: 7, time: 30, points: 500 });
});
test("parts cost rosettes and give them back", () => {
  const kept = fresh();
  expect(fit(kept, "engine")).toBe(false);
  for (const id of ["parterre-1", "parterre-2"]) finishLevel(kept, id, 99, world({}));
  expect(fit(kept, "engine")).toBe(true);
  expect(toSpend(kept)).toBe(2);
  expect(fit(kept, "engine")).toBe(false);
  expect(unfit(kept, "engine")).toBe(true);
  expect(toSpend(kept)).toBe(6);
});
test("one after the other opens, and one may be left out", () => {
  const kept = fresh();
  const win = (i: number): unknown => finishLevel(kept, LEVELS[i]!.id, 0, world({}));
  expect([isOpen(kept, 0), isOpen(kept, 1), isOpen(kept, 8)]).toEqual([true, false, false]);
  win(0);
  win(1);
  expect([isOpen(kept, 2), isOpen(kept, 3), isOpen(kept, 4)]).toEqual([true, true, false]);
  for (const i of [3, 4, 5]) win(i);
  expect([isOpen(kept, 8), nextLevel(kept)]).toEqual([true, 2]);
});
test("a stranger's save does no harm", () => {
  for (const bad of ["", "[]", "null", "{", '{"levels":[1],"days":3,"met":{},"fitted":"x"}'])
    expect(parse(bad)).toEqual(fresh());
  const kept = parse(
    JSON.stringify({
      sound: 7,
      music: 0.2,
      levels: { "parterre-1": { rosettes: 7, time: 12, points: -1 }, "parterre-2": { rosettes: 6, time: 12 }, x: { rosettes: 7, time: 1 } }, // prettier-ignore
      days: { "2026-01-01": { won: 1, time: "a" }, evil: {} },
      met: ["fox", "wolf", "fox"],
      fitted: { engine: 3 }, // prettier-ignore
    }),
  );
  expect([kept.sound, kept.music]).toEqual([0.8, 0.2]);
  expect(kept.levels).toEqual({ "parterre-1": { rosettes: 7, time: 12, points: 0 } });
  expect(kept.days).toEqual({ "2026-01-01": { won: false, time: 0, points: 0, catches: 0 } });
  expect(kept.met).toEqual(["fox"]);
  // Not earned.
  expect(kept.fitted.engine).toBe(0);
});
test("what is saved comes back", () => {
  const kept = fresh();
  finishLevel(kept, "parterre-1", 99, world({}));
  finishDay(kept, "2026-12-31", world({ catches: 1 }));
  expect(parse(JSON.stringify(kept))).toEqual(kept);
});
