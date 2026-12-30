import { Drill, Lesson, Verdict } from "@vektor/football-wasm";
import { expect, test } from "vite-plus/test";
import { fixtureOf } from "../../fixture";
import { ACTIONS, DEFAULTS } from "../settings";
import {
  capName,
  COMBOS,
  COURSES,
  coursesFor,
  keyGroups,
  nextOf,
  phrase,
  SHEET,
  stepOf,
  verdictText,
} from "./lessons";

const said = (
  say: string,
  device: "keys" | "pad" | "touch",
  settings = DEFAULTS,
  defends = false,
) => phrase(say, device, settings, defends).join("");

test("there is one course for each lesson of the sim", () => {
  expect(COURSES.map((c) => c.lesson)).toEqual(Object.values(Lesson));
  expect(fixtureOf(new URLSearchParams("drill=7")).drill).toBe(Drill.school);
});

test("every button of the game is taught in a lesson and stands on the page of controls", () => {
  const taught = new Set(
    COURSES.flatMap((c) => c.steps.flatMap((s) => s.keys.map((k) => k.action))),
  );
  expect([...taught].toSorted()).toEqual([...ACTIONS].toSorted());
  const ways = ["up", "down", "left", "right"];
  expect(SHEET.map(([a]) => a).toSorted()).toEqual(
    ACTIONS.filter((a) => !ways.includes(a)).toSorted(),
  );
  expect(COMBOS.every(([keys]) => keys.length === 2)).toBe(true);
});

test("the words name the keys as they are set", () => {
  expect(said("Tap {pass} with {aim}.", "keys")).toBe("Tap S with the arrow keys.");
  const keys = {
    ...DEFAULTS.keys,
    pass: "KeyJ",
    up: "KeyI",
    left: "KeyJ",
    down: "KeyK",
    right: "KeyL",
  };
  expect(said("Tap {pass} with {aim}.", "keys", { ...DEFAULTS, keys })).toBe("Tap J with I J K L.");
  expect(said("Tap {pass} with {aim}.", "pad")).toBe("Tap A with the stick.");
  expect(said("Tap {shoot}.", "touch", DEFAULTS, true)).toBe("Tap Tackle.");
  expect([capName("sprint", "keys", DEFAULTS), capName("up", "keys", DEFAULTS)]).toEqual([
    "Shift",
    "↑",
  ]);
});

test("no lesson names something that the device does not have", () => {
  for (const device of ["keys", "pad", "touch"] as const)
    for (const course of coursesFor(device)) {
      const defends = course.group === "Against the ball";
      const swipes = device === "touch" ? course.touch : undefined;
      const all = swipes ? [swipes] : course.steps.map((s) => s.say);
      for (const say of all) expect(said(say, device, DEFAULTS, defends), say).not.toMatch(/[?{}]/);
    }
});

test("it goes on with the first lesson that was not passed", () => {
  expect(nextOf(COURSES, new Set([0, 1])).lesson).toBe(2);
  expect(nextOf(COURSES, new Set(COURSES.map((c) => c.lesson))).lesson).toBe(0);
  expect(stepOf(COURSES[0]!, 2)).toBe(COURSES[0]!.steps[0]);
});

test("every way to fail has words", () => {
  for (const course of COURSES)
    for (const verdict of Object.values(Verdict))
      if (verdict !== Verdict.none) expect(verdictText(course, verdict, 1)).not.toBe("");
});

test("the page of keys has every action, and by touch only what has a button", () => {
  const rows = keyGroups(DEFAULTS).flatMap((g) => g.rows);
  for (const [action] of SHEET)
    expect(rows.some((r) => r.keys?.includes(capName(action, "keys", DEFAULTS)))).toBe(true);
  expect(rows.flatMap((r) => r.touch ?? [])).not.toContain("?");
});
