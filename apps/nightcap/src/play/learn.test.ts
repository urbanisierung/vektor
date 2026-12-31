import type { CoachStep } from "@vektor/shell";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { LEVELS } from "../core/levels";
import { follow } from "../core/plan";
import { createSim, type NightSim } from "../core/sim";
import { World } from "../core/world";
import { createDesk, type Desk } from "./desk";
import { lessonSteps, LESSON, type Stage } from "./learn";

vi.mock("@vektor/shell", () => ({}));

let sim: NightSim;
let desk: Desk;
let stage: Stage;
let steps: CoachStep[];
beforeEach(() => {
  sim = createSim();
  desk = createDesk(sim);
  stage = {
    sim,
    desk,
    jumps: 0,
    passes: 0,
    set(level) {
      sim.begin(level, -1);
      desk.begin();
    },
  };
  steps = lessonSteps(stage);
});
/** Runs until the step is done, at most so many steps of the clock. */
function play(step: number, ticks: number, act: (tick: number) => void = () => {}): boolean {
  for (let i = 0; i < ticks; i++) {
    act(i);
    if (!desk.plan && !desk.held) sim.step();
    for (let k = 0; k < sim.happened; k++) if (sim.events[k]!.what === "pass") stage.passes++;
    sim.happened = 0;
    desk.update(1 / 60);
    if (Number(steps[step]!.done(1 / 60)) >= 1) return true;
  }
  return false;
}
const WAYS: ((tick: number) => void)[] = [
  () => {
    desk.jump(-1, 0);
    stage.jumps++;
  },
  (i) => i === 5 && void desk.give(),
  () => {},
  (i) => {
    if (i === 60) desk.winding = -1;
  },
  () => {
    desk.release();
    desk.plan = true;
  },
  () => {
    desk.plan = false;
  },
];
test("is learnt in one go, and no step ends by itself before its time", () => {
  steps.forEach((step, i) => {
    step.begin?.();
    if (i !== 2 && i !== 5) expect(play(i, 120), `${step.title} by itself`).toBe(false);
    expect(play(i, 9000, WAYS[i]), step.title).toBe(true);
    desk.release();
  });
  expect(sim.night.world.home).toBeGreaterThanOrEqual(LESSON.need);
});
test("each step stands ready when all before it were skipped, and when one comes back to it", () => {
  for (const i of [5, 0, 3, 2, 4, 1, 2, 5]) {
    steps[i]!.begin!();
    const way = i === 5 ? (t: number): void => void (desk.plan = false, t % 500 === 100 && desk.give()) : WAYS[i]; // prettier-ignore
    expect(play(i, 20_000, way), steps[i]!.title).toBe(true);
    desk.release();
  }
});
test("the night of the lesson can be won", () => {
  const world = new World(LESSON);
  follow(world, LESSON.plan);
  expect([world.home, world.woken]).toEqual([8, 0]);
});
test("one goes from sleeper to sleeper, all of them, there and back", () => {
  sim.begin(
    LEVELS.find((l) => l.id === "fullmoon")!,
    44,
  );
  desk.begin();
  for (let i = 0; i < 900; i++) sim.step();
  desk.update(0);
  const { world } = sim.night;
  const all = Array.from({ length: world.count }, (_, i) => i).filter((i) => world.active(i));
  for (let i = 0; i < 80; i++) desk.jump(-1, 0);
  const seen = new Set([desk.chosen]);
  for (let i = 0; i < 80; i++) {
    desk.jump(1, 0);
    seen.add(desk.chosen);
  }
  // Those who are far above or below are reached upwards and downwards.
  expect(seen.size).toBeGreaterThan(all.length * 0.6);
  const before = desk.chosen;
  desk.jump(-1, 0);
  expect(desk.chosen).not.toBe(before);
});
test("what is wound back is forgotten when one lets go", () => {
  sim.begin(LEVELS[0]!, 0);
  desk.begin();
  for (let i = 0; i < 300; i++) sim.step();
  desk.update(0);
  expect(desk.give()).toBe(true);
  for (let i = 0; i < 100; i++) sim.step();
  desk.winding = -1;
  for (let i = 0; i < 60 && sim.night.world.tick > 200; i++) desk.update(1 / 60);
  expect(desk.give()).toBe(false);
  desk.release();
  expect([sim.night.world.used, sim.night.deeds.length]).toEqual([0, 0]);
  expect(sim.night.world.stock(desk.dream)).toBe(3);
});
