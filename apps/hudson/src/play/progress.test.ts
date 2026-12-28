import { expect, test } from "vite-plus/test";
import { createProgress, parseProgress, PROGRESS_KEY } from "./progress";

function memory(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[PROGRESS_KEY, initial]]);
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

test("finds, best times, marks and medals are kept, only the better ones", () => {
  const store = memory();
  const p = createProgress(store);
  expect(p.find("empire-state")).toBe(true);
  expect(p.find("empire-state")).toBe(false);
  expect(p.bridgeTime("east-river", 80)).toBe(true);
  expect(p.bridgeTime("east-river", 90)).toBe(false);
  expect(p.landing("jfk", 70)).toBe(true);
  expect(p.landing("jfk", 60)).toBe(false);
  expect(p.medal("parcel", 2)).toBe(true);
  expect(p.medal("parcel", 1)).toBe(false);
  const again = createProgress(store);
  expect(again.found("empire-state")).toBe(true);
  expect(again.best("east-river")).toBe(80);
  expect(again.mark("jfk")).toBe(70);
  expect(again.medalOf("parcel")).toBe(2);
});

test("what is stored is not trusted", () => {
  for (const bad of [null, "", "{", "[]", "null", "3"])
    expect(parseProgress(bad)).toEqual({
      found: [],
      times: {},
      marks: {},
      medals: {},
      lessons: [],
    });
  const read = parseProgress(
    '{"found":["a",1,"a",null],"times":{"r":-1,"s":"2","t":50},"marks":{"j":101,"k":99},"medals":{"m":4,"n":3,"__proto__":1},"lessons":["l",2,"l"]}',
  );
  expect(read).toEqual({
    found: ["a"],
    times: { t: 50 },
    marks: { k: 99 },
    medals: { n: 3 },
    lessons: ["l"],
  });
});

test("bad values are refused and a broken storage does no harm", () => {
  const p = createProgress({
    getItem: () => {
      throw new Error("no");
    },
    setItem: () => {
      throw new Error("no");
    },
  });
  expect(p.bridgeTime("r", Number.NaN)).toBe(false);
  expect(p.landing("j", -1)).toBe(false);
  expect(p.find("x")).toBe(true);
  expect(p.found("x")).toBe(true);
  expect(p.best("constructor")).toBeUndefined();
});
