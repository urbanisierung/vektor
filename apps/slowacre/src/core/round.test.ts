import { describe, expect, it } from "vite-plus/test";
import { type Manner, tour } from "./bot";
import { LEGS } from "./tuning";
import { World } from "./world";

/** `BALANCE=8` plays that many rounds each way and prints them, `LOG=1` every day. */
const many = Number(process.env["BALANCE"] ?? 0);
const play = (manner: Manner, seed: number) => {
  const t = tour(seed, manner);
  if (many) {
    if (process.env["LOG"]) console.log(t.log.join("\n"));
    const { log: _, ...rest } = t;
    console.log(manner, seed, JSON.stringify(rest));
  }
  return t;
};

describe("a great round", () => {
  it.each(Array.from({ length: many || 1 }, (_, i) => i + 1))(
    "with care, seed %i",
    (seed) => {
      const t = play("careful", seed);
      expect(t.days).toBeGreaterThan(40);
      expect(t.days).toBeLessThan(80);
      expect(t.homes).toBeGreaterThanOrEqual(6);
      // Whoever moves in early enough gets to the end of their story in the first round.
      expect(t.told).toBeGreaterThanOrEqual(6);
      expect(t.filled).toBeGreaterThanOrEqual(3 * LEGS - 5);
      expect(t.comfort).toBeGreaterThan(55);
      // Neither poor nor with nothing left to wish for long before the end.
      expect(t.earned).toBeGreaterThan(2500);
      expect(t.buttons).toBeLessThan(t.earned * 0.5);
    },
    60_000,
  );
  it.each(Array.from({ length: many || 1 }, (_, i) => i + 1))(
    "without, seed %i",
    (seed) => {
      const t = play("careless", seed);
      expect(t.days).toBeLessThan(100);
      expect(t.earned).toBeGreaterThan(400);
      expect(t.built).toBeGreaterThanOrEqual(2);
    },
    60_000,
  );
  it("goes on into the next, with other roads", () => {
    const world = new World(5);
    tour(5, "careless", 160, world);
    const { forks: _, roads, seed } = world.s;
    expect(world.s.arrived).toBe(true);
    world.nextRound();
    expect([world.s.round, world.leg, world.place, world.s.seed]).toEqual([1, 0, "marsh", seed]);
    expect(world.s.arrived).toBe(false);
    expect(world.s.miles).toBeLessThan(world.onRoad.miles / 2);
    const second = tour(5, "careless", 160, world);
    expect(second.days).toBeGreaterThan(20);
    expect(world.s.arrived).toBe(true);
    expect(world.s.roads.map((r) => r.name)).not.toEqual(roads.map((r) => r.name));
  }, 60_000);
});
