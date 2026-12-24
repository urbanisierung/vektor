import { Flag, Hour } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { check } from "./check";
import { follow, reading } from "./rules";
import { holds, run } from "./runner";
import { Told } from "./told";
import type { Talk } from "./types";

const world = (flags: Iterable<number> = [], hour: number = Hour.held, lamp = false) => {
  const set = new Set(flags);
  return { has: (f: number) => set.has(f), hour, lamp, set };
};
const talk = (nodes: Talk["nodes"], start: Talk["start"] = [{ node: "a" }]): Talk => ({
  person: "Bram",
  spots: [],
  start,
  nodes,
});

test("conditions", () => {
  const w = world([1, 2], Hour.noon, true);
  expect(holds(undefined, w)).toBe(true);
  expect(holds({ has: [1, 2], not: [3], any: [9, 2], lamp: true, hours: [Hour.noon] }, w)).toBe(
    true,
  );
  for (const no of [{ has: [3] }, { not: [1] }, { any: [8, 9] }, { lamp: false }, { hours: [] }])
    expect(holds(no, w)).toBe(false);
  expect(holds({ count: [[0, 4, 2]] }, w)).toBe(true);
  expect(holds({ count: [[0, 4, 3]] }, w)).toBe(false);
});

test("a talk goes bubble by bubble, sets its flags when read, and branches", () => {
  const w = world();
  const t = talk({
    a: {
      say: ["one", "two"],
      sets: [400],
      choices: [{ text: "go", to: "b" }, { text: "no", when: { has: [7] } }, { text: "end" }],
    },
    b: { say: ["three"], who: "" },
  });
  const r = run(t, w, (f) => w.set.add(f));
  expect(r.line).toEqual({ who: "Bram", text: "one", choices: [] });
  r.next();
  expect(r.line?.choices.map((c) => c.text)).toEqual(["go", "end"]);
  r.next();
  expect(r.line?.text).toBe("two");
  expect(w.has(400)).toBe(false);
  r.next(0);
  expect(w.has(400)).toBe(true);
  expect(r.line).toEqual({ who: "", text: "three", choices: [] });
  r.next();
  expect(r.line).toBeNull();
});

test("what a node tells opens and closes its own choices", () => {
  const w = world();
  const t = talk({
    a: {
      say: ["one"],
      sets: [400],
      choices: [
        { text: "again", when: { not: [400] } },
        { text: "and so", when: { has: [400] } },
      ],
    },
  });
  const r = run(t, w, (f) => w.set.add(f));
  expect(r.line?.choices.map((c) => c.text)).toEqual(["and so"]);
  expect(w.has(400)).toBe(false);
});

test("walking away counts only what was read to its end", () => {
  const w = world();
  const t = talk({ a: { say: ["one", "two"], sets: [400] } });
  run(t, w, (f) => w.set.add(f)).leave();
  expect(w.has(400)).toBe(false);
  const r = run(t, w, (f) => w.set.add(f));
  r.next();
  r.leave();
  expect(w.has(400)).toBe(true);
});

test("readings follow from the places, but not after the hour has struck", () => {
  const w = world([Flag.WALL_GAP, Flag.LIGHTHOUSE, 340, 341, 343]);
  follow(w, (f) => w.set.add(f));
  expect(w.has(reading("wall"))).toBe(true);
  expect(w.has(reading("warning"))).toBe(false);
  w.set.add(Told.signal + 5);
  w.set.add(Flag.HOUR_STRUCK);
  follow(w, (f) => w.set.add(f));
  expect(w.has(reading("warning"))).toBe(false);
});

test("the check finds what is broken", () => {
  const none = { voices: [], notes: [], pages: [] };
  const wrong = check({
    ...none,
    talks: [
      talk(
        {
          a: { say: ["x".repeat(121)], to: "gone" },
          b: { say: ["b"], to: "c" },
          c: { say: ["c"], to: "b", sets: [401] },
          d: { say: ["d"], choices: [{ text: "only", when: { has: [402] } }] },
        },
        [{ when: { has: [1] }, node: "a" }],
      ),
    ],
  }).join("\n");
  for (const part of [
    "121 letters",
    "no node gone",
    "b: never ends",
    "d: never reached",
    "no choice",
    "nothing to say",
    "401 is never asked",
    "402 is never set",
  ])
    expect(wrong).toContain(part);
  expect(check({ ...none, talks: [talk({ a: { say: ["hello"] } })] })).toEqual([]);
});
