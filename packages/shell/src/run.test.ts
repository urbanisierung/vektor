import { expect, test } from "vite-plus/test";
import { firstScale, frameTime, mostScale, qualityFrom } from "./run";

test("time never runs backwards, not even in the first frame", () => {
  expect(frameTime(990, 1000)).toBe(0);
  expect(frameTime(1016, 1000)).toBeCloseTo(0.016);
  expect(frameTime(9000, 1000)).toBeLessThan(0.5);
});

const card = { tier: "medium", renderScale: 0.6, software: false, notes: [] } as const;
const asked = (query: string, saved: "high" | null = null) => {
  const quality = qualityFrom(new URLSearchParams(query), { tier: () => saved }, card);
  return { tier: quality.tier, first: firstScale(quality, card) };
};

test("the graphics check picks the settings that nobody chose", () => {
  expect(asked("")).toEqual({ tier: "medium", first: 0.6 });
});

test("what the player or the address chose wins over the check", () => {
  expect(asked("", "high")).toEqual({ tier: "high", first: undefined });
  expect(asked("tier=ultra")).toEqual({ tier: "ultra", first: undefined });
  expect(asked("scale=1").first).toBe(undefined);
});

test("a simple tier may still be sharp on a computer, a phone keeps to its tier", () => {
  const quality = { tier: "low", renderScale: 0.6 } as Parameters<typeof mostScale>[0];
  expect(mostScale(quality, false)).toBe(1);
  expect(mostScale(quality, true)).toBe(0.6);
});
