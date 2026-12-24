import { EXAMPLE } from "@vektor/incidents/example";
import { expect, test } from "vite-plus/test";
import { pagesAt, standOf } from "../book/stands";
import { PLACE_PLAN, roomOf, AREAS, spotOf } from "../building/plan";
import { contentOf } from "../story/content";
import { parse } from "../story/store";
import type { StoryView } from "../story/view";
import { areaAt, type Thing, thingAt } from "./things";

test("every place has a stand that can be reached from its shelf", () => {
  for (const { id } of PLACE_PLAN) {
    const [x, y, z] = standOf(id);
    const { at, yaw } = spotOf(id, "shelf");
    expect(areaAt(x, y, z)).toBe(AREAS[roomOf(id)]);
    const thing: Thing = { at: [x, y, z], prompt: () => "E  take", use() {} };
    const eye = [at[0], at[1] + 1.65, at[2]];
    const look = Math.atan2(eye[0]! - x, eye[2]! - z);
    expect(thingAt(eye, look, -0.6, [thing])).toBe(thing);
    expect(thingAt(eye, look + Math.PI, 0, [thing])).toBeNull();
    expect(Math.abs(yaw - look) % (2 * Math.PI)).toBeLessThan(2 * Math.PI);
    expect(thingAt(eye, look, -0.6, [{ ...thing, prompt: () => null }])).toBeNull();
  }
});

test("pages wait for the player to be ready, or for the problem that needs them", () => {
  const content = contentOf([EXAMPLE]);
  const save = { done: {}, current: null, errands: {}, badges: [] };
  const view = (incident: string | null) => ({ incident, save }) as unknown as StoryView;
  expect(pagesAt(content, "desk", view(null), new Set(["look-first"]))).toEqual(["off-and-on"]);
  expect(pagesAt(content, "vault", view(null), new Set())).toEqual([]);
  expect(pagesAt(content, "vault", view("monday-hunter"), new Set())).toEqual(["secrets"]);
});

test("a broken save loses only what is broken", () => {
  expect(parse("{")).toEqual({ pages: [], lessons: [] });
  const good = { hints: 0, commands: 3, par: 4, seconds: 9, harmed: [] };
  const raw = {
    pages: ["a", 3],
    story: {
      done: { one: good, two: { hints: "x" } },
      current: { incident: "one", problem: -1 },
      errands: { e: 1, f: "2" },
      badges: ["vault", "roof"],
    },
  };
  expect(parse(JSON.stringify(raw))).toEqual({
    pages: ["a"],
    lessons: [],
    story: { done: { one: good }, current: null, errands: { e: 1 }, badges: ["vault"] },
  });
});
