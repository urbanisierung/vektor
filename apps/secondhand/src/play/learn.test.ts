import type { CoachStep } from "@vektor/shell";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { think } from "../core/bot";
import type { World } from "../core/world";
import { lessonSteps, lessonWorld, type Stage } from "./learn";

vi.mock("@vektor/engine", () => ({ createDevices: () => ({ keys: new Set() }) }));
vi.mock("@vektor/shell", async () => ({
  during: (await import("../../../../packages/shell/src/coach")).during,
  keyLabels: (k: readonly string[]) => k,
}));

const DT = 1 / 60;
let stage: { world: World; set(world: World): void };
let steps: CoachStep[];
beforeEach(() => {
  stage = {
    world: lessonWorld(0),
    set(world) {
      stage.world = world;
    },
  } satisfies Stage;
  steps = lessonSteps(stage);
});
/** Plays until the step is done, at most so many ticks, and takes the cards that are offered. */
function play(step: number, ticks: number, move: (world: World) => void): boolean {
  for (let i = 0; i < ticks; i++) {
    const { world } = stage;
    if (world.phase === "gear") world.gear(world.offers[0]!);
    if (world.phase === "arm") world.arm(world.arms[0]!);
    Object.assign(world.input, { x: 0, y: 0, dash: false });
    move(world);
    world.step();
    world.eventCount = 0;
    if (Number(steps[step]!.done(DT)) >= 1) return true;
  }
  return false;
}
const nothing = (): void => {};
/** Goes to the long hand. */
const toHand = ({ input, living, handX, handY }: World): void => {
  if (!living) return;
  input.x = handX * 5 - living.x;
  input.y = handY * 5 - living.y;
};
const WAYS: ((world: World) => void)[] = [
  ({ input }) => (input.x = 1),
  ({ input }) => Object.assign(input, { x: 1, dash: true }),
  think,
  think,
  toHand,
  think,
  think,
];

test("is learnt in one go, and no step ends by itself before its time", () => {
  steps.forEach((step, i) => {
    step.begin?.();
    expect(Number(step.done(0)), step.title).toBeLessThan(1);
    // Two ticks: the hand may stand over somebody.
    if (i < 4) expect(play(i, 90, nothing), `${step.title} by itself`).toBe(false);
    expect(play(i, 5400, WAYS[i]!), step.title).toBe(true);
  });
  expect(stage.world.loop).toBe(1);
  expect(stage.world.selves.length).toBe(2);
});
test("the clock waits until the player can walk", () => {
  steps[0]!.begin!();
  expect(play(0, 3000, nothing)).toBe(false);
  expect([stage.world.tick, stage.world.foes]).toEqual([0, 0]);
});
test("each step stands ready when all before it were skipped, and when one comes back to it", () => {
  for (const i of [6, 0, 3, 2, 5, 4, 6, 1]) {
    steps[i]!.begin!();
    expect(play(i, 5400, WAYS[i]!), steps[i]!.title).toBe(true);
  }
});
test("the self that is there already has held the first loop", () => {
  const { loop, phase, selves, springs, rules } = lessonWorld(1);
  expect([loop, phase, selves.length, springs]).toEqual([1, "loop", 2, rules.springs]);
});
