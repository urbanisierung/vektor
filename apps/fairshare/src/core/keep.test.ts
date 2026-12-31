import { expect, test } from "vite-plus/test";
import { finish, finishDay, fresh, isOpen, nextOf, parse } from "./keep";
import { ROOMS } from "./rooms";

test("comes back as it went", () => {
  const kept = fresh();
  finish(kept, "morning", 1);
  finishDay(kept, "2026-12-31", 4);
  expect(parse(JSON.stringify(kept))).toEqual(kept);
});
test("what a stranger wrote is taken only where it fits", () => {
  for (const bad of ["", "null", "[]", "7", '{"best":[],"days":7}', "{"]) expect(parse(bad)).toEqual(fresh()); // prettier-ignore
  const kept = parse('{"sound":9,"look":"x","best":{"morning":-1,"stairs":2,"__proto__":3,"nope":1},"days":{"x":1,"2026-01-01":2.5}}'); // prettier-ignore
  expect(kept).toEqual({ ...fresh(), best: { stairs: 2 } });
});
test("two rooms ahead are open, and the next is the first that is left", () => {
  const kept = fresh();
  expect([0, 1, 2].map((i) => isOpen(kept, i))).toEqual([true, true, false]);
  finish(kept, ROOMS[0]!.id, 3);
  expect([nextOf(kept), isOpen(kept, 2)]).toEqual([1, true]);
  expect([finish(kept, ROOMS[0]!.id, 4), finish(kept, ROOMS[0]!.id, 2)]).toEqual([false, true]);
  expect(kept.best[ROOMS[0]!.id]).toBe(2);
});
