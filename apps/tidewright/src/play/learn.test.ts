import type { CoachStep } from "@vektor/shell";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { B, RECIPES } from "../core/blocks";
import { grow, type Land } from "../core/gen";
import { cellOf, HIGH, xOf, yOf, zOf } from "../core/grid";
import { growNow } from "../core/keep";
import { closed, createLessonWorld, LESSON_SEED, type Lesson } from "../core/lesson";
import type { World } from "../core/world";
import { lessonSteps, type Stage } from "./learn";

vi.mock("@vektor/engine", () => ({ createDevices: () => ({ keys: new Set() }) }));
vi.mock("@vektor/shell", () => ({ keyLabels: (k: readonly string[]) => k, isPhone: () => false }));

const DT = 1 / 60;
let land: Land | null = null;
let lesson: Lesson;
let steps: CoachStep[];
let stage: Stage;
beforeEach(() => {
  land ??= growNow(grow(LESSON_SEED));
  lesson = createLessonWorld({ ...land, blocks: land.blocks.slice(), thing: land.thing.slice(), thingAt: land.thingAt.slice() }); // prettier-ignore
  const items: Stage["belt"]["items"] = [null, null, null, null, null, null, null, null];
  stage = {
    lesson,
    belt: { items, at: 0 },
    almanac: false,
    pack: false,
    moved() {},
    carry(...what) {
      for (const [i, w] of what.entries()) items[i] = w;
    },
  };
  steps = lessonSteps(stage);
}, 60_000);

const nothing = (): void => {};
/** Plays until a step is done, at most so many ticks. */
function play(i: number, ticks: number, act: (w: World, t: number) => void): boolean {
  const { world } = lesson;
  for (let t = 0; t < ticks; t++) {
    Object.assign(world.input, { x: 0, y: 0, jump: false, run: false, dig: false, use: false });
    world.holding = stage.belt.items[stage.belt.at] ?? null;
    act(world, t);
    world.step();
    world.eventCount = 0;
    if (Number(steps[i]!.done(DT)) >= 1) return true;
  }
  return false;
}
/** Walks up to the gap and puts dikes into it, by looking and pressing alone. */
const close = (w: World, t: number): void => {
  const c = lesson.gap.find((g) => w.topOf(g) < 24);
  if (c === undefined) return;
  const [dx, dz] = [xOf(c) - w.x, zOf(c) - w.z];
  const far = Math.hypot(dx, dz);
  w.input.yaw = Math.atan2(-dx, -dz);
  w.input.pitch = Math.atan2(yOf(w.topOf(c)) - 0.04 - w.y - 1.58, far);
  const wrong = Math.floor(w.aim.before / HIGH) !== c;
  if (far > (wrong ? 1.7 : 2.4)) w.input.y = 1;
  else if (far < 1.5) w.input.y = -1;
  else if (wrong) w.input.x = 1;
  w.input.use = !wrong && t % 20 < 4;
};
const WAYS: ((w: World, t: number) => void)[] = [
  (w) => Object.assign(w.input, { y: 1, yaw: w.input.yaw + 0.04 }),
  (w) => Object.assign(w.input, { dig: true, pitch: -1.2 }),
  (w) => w.make(RECIPES.find((r) => r.makes === "dike")!),
  close,
  () => (stage.almanac = true),
  nothing,
  (w) => (w.input.jump = true),
];

test("is learnt in one go, no step ends by itself before its time, and the hollow stays dry", () => {
  for (const [i, step] of steps.entries()) {
    step.begin?.();
    expect(Number(step.done(0)), step.title).toBeLessThan(1);
    if (i !== 5) expect(play(i, 60, nothing), `${step.title} by itself`).toBe(false);
    expect(play(i, 4000, WAYS[i]!), step.title).toBe(true);
  }
  const { world, middle, way } = lesson;
  expect(closed(lesson)).toBe(true);
  expect(world.water.isWet(cellOf(middle, world.topOf(middle)))).toBe(false);
  // Outside it is deeper than a person's knees.
  expect(world.water.level).toBeGreaterThan(22);
  expect(world.blocks[cellOf(way, 22)]).toBe(B.dike);
}, 60_000);
test("each step stands ready when all before it were skipped, and when one comes back to it", () => {
  for (const i of [6, 5, 2, 1, 4, 3, 0]) {
    steps[i]!.begin!();
    expect(play(i, 4000, WAYS[i]!), steps[i]!.title).toBe(true);
  }
}, 60_000);
