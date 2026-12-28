import { expect, test } from "vite-plus/test";
import { heaviness, lighter, noteHeavy, noteLoss, startsLean, wantsLess } from "./comeback";

const store = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
};
const T = 1_000_000_000;

test("a first start loads everything", () => {
  expect(startsLean(store(), T)).toBe(false);
});

test("after a loss a page starts with less, and it stays so", () => {
  const s = store();
  noteLoss(s);
  expect(startsLean(s, T)).toBe(true);
  expect(startsLean(s, T + 900_000)).toBe(true);
});

test("a page that ended without a goodbye counts as lost, an old note does not", () => {
  const s = store();
  s.setItem("vektor.alive", String(T));
  expect(startsLean(s, T + 4000)).toBe(true);
  const old = store();
  old.setItem("vektor.alive", String(T));
  expect(startsLean(old, T + 30_000)).toBe(false);
});

test("a store that refuses is no reason to fail", () => {
  const s = store();
  s.setItem = () => {
    throw new Error("full");
  };
  expect(() => noteLoss(s)).not.toThrow();
});

test("a large game starts with less unless the address says otherwise", () => {
  expect(wantsLess(null, false)).toBe(false);
  expect(wantsLess(null, true)).toBe(true);
  expect(wantsLess("0", true)).toBe(false);
  expect(wantsLess("", false)).toBe(true);
});

test("on a computer a game that was too heavy starts lighter each time, and only that game", () => {
  const s = store();
  expect(heaviness(s, "/a/", null)).toBe(0);
  noteHeavy(s, "/a/");
  noteHeavy(s, "/a/");
  expect([heaviness(s, "/a/", null), heaviness(s, "/b/", null)]).toEqual([2, 0]);
  for (let i = 0; i < 5; i++) noteHeavy(s, "/a/");
  expect(heaviness(s, "/a/", null)).toBe(3);
  expect(heaviness(s, "/a/", "0")).toBe(0);
  expect(heaviness(s, "/a/", null)).toBe(0);
  expect(heaviness(s, "/a/", "")).toBe(1);
});

test("a start that ended without a goodbye counts, too, once", () => {
  const s = store();
  s.setItem("vektor.starting:/a/", "1");
  expect(heaviness(s, "/a/", null)).toBe(1);
  expect(heaviness(s, "/a/", null)).toBe(1);
});

test("one tier less each time, never below the lowest", () => {
  expect(lighter("high", 1)).toBe("medium");
  expect(lighter("ultra", 3)).toBe("low");
  expect(lighter("low", 2)).toBe("low");
  expect(lighter("phone", 1)).toBe("phone");
});
