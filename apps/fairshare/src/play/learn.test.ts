import type { CoachStep } from "@vektor/shell";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { Bot, play } from "../core/bot";
import { World } from "../core/world";
import { LESSON, lessonSteps, lessonWorld, type Stage } from "./learn";

vi.mock("@vektor/engine", () => ({
  createDevices: () => ({ keys: new Set(), gamepad: () => null }),
}));
vi.mock("@vektor/shell", () => ({ keyLabels: (k: readonly string[]) => k }));

// About ten times what one takes here: a busy computer must not fail them.
const LIMIT = 60_000;
let stage: { world: World; set(world: World): void };
let steps: CoachStep[];
beforeEach(() => {
  stage = {
    world: new World(LESSON),
    set(world) {
      stage.world = world;
    },
  } satisfies Stage;
  steps = lessonSteps(stage);
});
/** What somebody does who follows the words of a step. */
const WAYS: readonly (readonly string[])[] = [
  ["go 8 9"],
  ["take blue"],
  ["give red 1"],
  ["undo", "wait 0.1"],
  ["go 9 12", "pick red", "go 10.5 9", "put 12 0 5", "wait 1"],
  ["flow blue red 2", "wait 1"],
  ["until exit", "go 6 5", "exit"],
];
const follow = (step: number, plan: readonly string[]): boolean => {
  const bot = new Bot(stage.world, plan);
  for (let i = 0; i < 2400; i++) {
    bot.think();
    stage.world.step();
    stage.world.eventCount = 0;
    if (Number(steps[step]!.done(1 / 60)) >= 1) return true;
    if (bot.over && i > 60) return false;
  }
  return false;
};
test("is learnt in one go, and no step ends by itself", () => {
  steps.forEach((step, i) => {
    step.begin?.();
    expect(follow(i, ["wait 0.5"]), `${step.title} by itself`).toBe(false);
    expect(follow(i, WAYS[i]!), step.title).toBe(true);
  });
}, LIMIT); // prettier-ignore
test("each step stands ready when all before it were skipped, and when one comes back to it", () => {
  for (const i of [6, 0, 5, 2, 4, 3, 1, 6, 4]) {
    steps[i]!.begin!();
    expect(follow(i, WAYS[i]!), steps[i]!.title).toBe(true);
  }
}, LIMIT); // prettier-ignore
test("its room is a room like all others", () => {
  expect(play(new World(LESSON), LESSON.solve)).toBe(null);
  expect(lessonWorld(6).signals.get("scale")).toBe(true);
}, LIMIT); // prettier-ignore
