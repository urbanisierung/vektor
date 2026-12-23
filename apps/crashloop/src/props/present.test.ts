import type { Incident } from "@vektor/incidents";
import { expect, test } from "vite-plus/test";
import { presentIn } from "./present";

const incident = (id: string): Incident =>
  ({ id, problems: [{ id: "a" }, { id: "b", waitsFor: "x" }, { id: "c" }] }) as unknown as Incident;
const playable = (i: Incident) => i.problems.filter((p) => p.waitsFor === undefined);

test("props come with their problem and stay after the incident", () => {
  const save = { done: { old: {} }, current: null, errands: {}, badges: [] } as never;
  const now = presentIn(
    { incident: "now", problem: 0, save },
    [incident("old"), incident("now"), incident("later")],
    playable,
  );
  expect([...now]).toEqual(["old", "old/a", "old/b", "old/c", "now", "now/a"]);
  const next = presentIn({ incident: "now", problem: 1, save }, [incident("now")], playable);
  expect([...next]).toEqual(["now", "now/a", "now/c"]);
});
