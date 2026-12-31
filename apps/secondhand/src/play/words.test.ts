import { expect, test } from "vite-plus/test";
import { createSim } from "../core/sim";
import { HZ } from "../core/tuning";
import { words } from "./words";

const NIGHT = { seed: 7, hour: 1, keeper: "ines", weapons: ["needle", "bell", "spark"] } as const;

test("the words fit the hand, and whoever knows them is left alone", () => {
  const sim = createSim();
  sim.begin(NIGHT);
  const { world } = sim;
  expect(words(world, "keys", false)).toBe(null);
  world.arm(world.arms[0]!);
  expect(words(world, "keys", false)).toContain("W A S D");
  expect(words(world, "touch", false)).toContain("thumb");
  expect(words(world, "keys", true)).toBe(null);
  world.tick = 13 * HZ;
  expect(words(world, "keys", false)).toContain("Space");
  expect(words(world, "pad", false)).toMatch(/^A:/);
});
