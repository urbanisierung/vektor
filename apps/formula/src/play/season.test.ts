import { expect, test } from "vite-plus/test";
import { addResult, isOver, newChampionship, pointsFor, ROUNDS, standings } from "./season";

const order = Array.from({ length: 20 }, (_, i) => (i + 5) % 20);

test("points fall with the place and the back of the field gets none", () => {
  expect(pointsFor(0)).toBeGreaterThan(pointsFor(1));
  expect(pointsFor(19)).toBe(0);
});

test("a championship of the rounds there are", () => {
  let season = newChampionship(0.5);
  expect(isOver(season)).toBe(false);
  for (const _ of ROUNDS) season = addResult(season, order);
  expect(isOver(season)).toBe(true);
  expect(addResult(season, order)).toBe(season);
  const table = standings(season);
  expect(table).toHaveLength(20);
  expect(table[0]).toEqual({ car: 5, points: pointsFor(0) * ROUNDS.length });
});

test("equal points go to the one with the better place", () => {
  const two = {
    level: 0,
    results: [
      [1, 0],
      [0, 1],
      [1, 0],
    ],
  };
  expect(standings(two, 2).map((e) => e.car)).toEqual([1, 0]);
});
