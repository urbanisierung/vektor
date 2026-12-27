import { expect, test } from "vite-plus/test";
import { noteLoss, startsLean, wantsLess } from "./comeback";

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
