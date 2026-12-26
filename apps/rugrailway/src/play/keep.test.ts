import { expect, test } from "vite-plus/test";
import { draw } from "../core/hand";
import { World } from "../core/world";
import { left, parse } from "./keep";

const NOW = new Date(2026, 11, 26, 15);

test("a railway comes back as it was", () => {
  const world = new World();
  draw(world, [
    [2, 0.16, -0.3],
    [6, 0.16, 2],
    [2, 0.16, 5],
  ]);
  const kept = parse(null, NOW);
  kept.world = world.save();
  kept.settings.minutes = 30;
  const again = parse(JSON.stringify(kept), NOW);
  const other = new World();
  other.load(again.world!);
  expect(other.net.edges.length).toBe(world.net.edges.length);
  expect(other.length).toBeCloseTo(world.length, 0);
  expect(again.settings.minutes).toBe(30);
});

test("nonsense is left out", () => {
  for (const text of [
    "",
    "null",
    "[]",
    "{",
    '{"settings":{"minutes":7,"volume":9},"world":{"track":3}}',
  ])
    expect(parse(text, NOW)).toEqual(parse(null, NOW));
});

test("the time of play counts for one day", () => {
  const kept = parse(null, NOW);
  kept.today.seconds = 1100;
  expect(left(parse(JSON.stringify(kept), NOW))).toBe(100);
  expect(left(parse(JSON.stringify(kept), new Date(2026, 11, 27, 8)))).toBe(1200);
  kept.settings.minutes = 0;
  expect(left(kept)).toBe(Infinity);
});
