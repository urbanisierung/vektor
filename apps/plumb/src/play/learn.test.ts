import { readFile } from "node:fs/promises";
import { loadPhysics } from "@vektor/physics";
import type { CoachStep } from "@vektor/shell";
import { beforeEach, expect, it, vi } from "vite-plus/test";
import { follow, type Order } from "../core/route";
import { World } from "../core/world";
import { lessonSteps } from "./learn";

vi.mock("@vektor/engine", () => ({ createDevices: () => ({ keys: new Set() }) }));
vi.mock("@vektor/shell", () => ({ keyLabels: (k: readonly string[]) => k }));

const physics = await loadPhysics(
  await readFile(new URL("../../../../packages/physics/dist/physics.wasm", import.meta.url)),
);
let world: World;
let steps: CoachStep[];
beforeEach(async () => {
  world = await World.create(physics);
  steps = lessonSteps(world, () => {});
});
const OFF: Order = { wait: 240 };
/** Follows the orders until the step is done. */
const play = (step: number, route: readonly Order[]): boolean => {
  const more = follow(world, route);
  for (let i = 0; i < 1500 && more(); i++) {
    world.step();
    if (Number(steps[step]!.done(1 / 60)) >= 1) return true;
  }
  return false;
};
const WAYS: readonly (readonly Order[])[] = [
  [{ go: 1 }, { go: -2.5 }],
  [{ hop: 1 }],
  [{ lift: 0 }],
  [{ go: 2.6 }, { act: "throw", face: 1 }, OFF],
  [],
  [{ lift: 0 }, { go: -2.6 }, { act: "throw", face: -1 }, OFF],
  [{ hop: 1 }],
];

it("is learnt in one go", () => {
  steps.forEach((step, i) => {
    step.begin?.();
    expect(Number(step.done(0)), step.title).toBeLessThan(1);
    expect(play(i, [{ wait: 60 }]), `${step.title} by itself`).toBe(false);
    if (i === 4) {
      expect(play(i, [{ wait: 60 }, { hop: 1 }])).toBe(false);
      expect(world.stop).toBe("deep");
      world.back();
      expect(step.done(0)).toBe(true);
    } else expect(play(i, WAYS[i]!), step.title).toBe(true);
  });
  expect(world.on).toBe(1);
});
it("gives the pumpkin back that was thrown off too early", () => {
  steps[3]!.begin!();
  expect(play(3, [{ lift: 0 }, { go: -2.6 }, { act: "throw", face: -1 }, OFF])).toBe(false);
  expect(world.where(0).on).toBe(0);
});
it("stands ready for a step after others were skipped", () => {
  steps[5]!.begin!();
  expect(play(5, WAYS[5]!)).toBe(true);
  expect(play(6, WAYS[6]!)).toBe(true);
  steps[2]!.begin!();
  expect([world.on, world.where(0).on]).toEqual([0, 0]);
});
