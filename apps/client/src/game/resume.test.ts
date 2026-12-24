import { expect, test } from "vite-plus/test";
import { keepMatch, takeMatch } from "./resume";

const store = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};

test("a match that was on is taken up once", () => {
  const kept = store();
  keepMatch(true, kept);
  expect(takeMatch(kept)).toBe(true);
  expect(takeMatch(kept)).toBe(false);
});

test("the title screen keeps nothing, and no storage is no error", () => {
  const kept = store();
  keepMatch(false, kept);
  expect(takeMatch(kept)).toBe(false);
  keepMatch(true, undefined);
  expect(takeMatch(undefined)).toBe(false);
});
