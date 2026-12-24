import { expect, test } from "vite-plus/test";
import { noteLoss, startsLean } from "./comeback";

const store = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
};
const T = 1_000_000_000;

test("a first start and one loss change nothing", () => {
  const s = store();
  expect(startsLean(s, T)).toBe(false);
  noteLoss(s, T);
  expect(startsLean(s, T + 5000)).toBe(false);
});

test("two losses in a minute start with less, and it stays so", () => {
  const s = store();
  noteLoss(s, T);
  noteLoss(s, T + 50_000);
  expect(startsLean(s, T + 51_000)).toBe(true);
  expect(startsLean(s, T + 900_000)).toBe(true);
});

test("two losses far apart do not", () => {
  const s = store();
  noteLoss(s, T);
  noteLoss(s, T + 70_000);
  expect(startsLean(s, T + 71_000)).toBe(false);
});

test("a page that ended without a goodbye counts as lost, an old note does not", () => {
  const s = store();
  s.setItem("vektor.alive", String(T));
  expect(startsLean(s, T + 4000)).toBe(false);
  s.setItem("vektor.alive", String(T + 20_000));
  expect(startsLean(s, T + 24_000)).toBe(true);
  const old = store();
  noteLoss(old, T);
  old.setItem("vektor.alive", String(T));
  expect(startsLean(old, T + 30_000)).toBe(false);
});

test("what is stored may be broken, or not storable", () => {
  const s = store();
  s.setItem("vektor.losses", "{");
  expect(startsLean(s, T)).toBe(false);
  s.setItem = () => {
    throw new Error("full");
  };
  expect(() => noteLoss(s, T)).not.toThrow();
});
