import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { cards, load, nameOf, room, save, saveIsland, sink, today } from "./shelf";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

test("choices come back, and nonsense becomes the usual", () => {
  const shelf = load();
  Object.assign(shelf, { sound: 0.3, turn: 2, invert: true, days: { "2026-12-31": 41 } });
  expect(save(shelf)).toBe(true);
  expect(load()).toEqual(shelf);
  kept.set("tidewright", JSON.stringify({ sound: "loud", music: 1e9, view: null, last: 99, days: { x: 1, "2026-01-02": "7" }, told: [1, "a"] })); // prettier-ignore
  expect(load()).toMatchObject({ sound: 0.8, music: 1, view: 68, last: 3, days: { "2026-01-02": 0 }, told: ["a"] }); // prettier-ignore
  for (const bad of ["", "null", "[", "7"]) {
    kept.set("tidewright", bad);
    expect(load().sound).toBe(0.8);
  }
});
test("islands have four places, and a broken one is an empty one", () => {
  expect(room()).toBe(0);
  saveIsland(0, '{"v":1,"seed":5,"mode":"story","day":3,"hour":9,"chapter":2,"heldBest":80}');
  saveIsland(1, "{nonsense");
  expect(cards()[0]).toEqual({ slot: 0, mode: "story", seed: 5, day: 3, chapter: 2, held: 80 });
  expect(room()).toBe(1);
  sink(0);
  expect(room()).toBe(0);
});
test("without a store the game goes on", () => {
  vi.stubGlobal("localStorage", {
    getItem() {
      throw new Error("no");
    },
    setItem() {
      throw new Error("full");
    },
  });
  expect(save(load())).toBe(false);
  expect(cards()).toEqual([null, null, null, null]);
});
test("days and names", () => {
  expect(today(new Date(2026, 0, 5))).toBe("2026-01-05");
  expect(nameOf(0)).toBe("Gull Holm");
  expect(nameOf(17)).toBe("Bell Sound");
});
