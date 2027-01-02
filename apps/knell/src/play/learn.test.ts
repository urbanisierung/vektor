import { beforeEach, expect, test, vi } from "vite-plus/test";
import { Button, World } from "../core/world";
import { type Lesson, lessonSetup, lessonSteps, type Stage } from "./learn";

vi.mock("@vektor/engine", () => ({ createDevices: () => ({ keys: new Set() }) }));
vi.mock("@vektor/shell", async () => ({
  during: (await import("../../../../packages/shell/src/coach")).during,
  keyLabels: (k: readonly string[]) => k,
}));

let world: World;
let view = 0;
let lesson: Lesson;
const stage: Stage = {
  get world() {
    return world;
  },
  get view() {
    return view;
  },
  anew() {
    world = new World(lessonSetup("true"));
  },
};
beforeEach(() => {
  stage.anew();
  view = 0;
  lesson = lessonSteps(stage);
});
/** Plays until a step is done, at most so many ticks. */
function play(step: number, ticks: number, move: (w: World, i: number) => void): boolean {
  for (let i = 0; i < ticks; i++) {
    Object.assign(world.input, { x: 0, z: 0, buttons: 0 });
    move(world, i);
    world.step();
    for (let e = 0; e < world.eventCount; e++) lesson.hear(world.events[e]!);
    world.eventCount = 0;
    if (Number(lesson.steps[step]!.done(1 / 60)) >= 1) return true;
  }
  return false;
}
const nothing = (): void => {};
/** Up to the verger, facing it. */
const near = (w: World, far: number): number => {
  const f = w.foes[0]!;
  const [dx, dz] = [f.x - w.x, f.z - w.z];
  const d = Math.hypot(dx, dz);
  if (d > far) Object.assign(w.input, { x: dx / d, z: dz / d });
  return d;
};
const WAYS: (() => (w: World, i: number) => void)[] = [
  () => (w) => (w.input.z = 1),
  () => () => (view += 0.02),
  () => (w, i) => {
    if (near(w, 1.9) < 2.2 && i % 40 === 0) w.input.buttons = Button.light;
  },
  () => (w, i) => (w.input.buttons = i % 150 < 90 ? Button.heavy : 0),
  () => (w) => {
    near(w, 2.6);
    const f = w.foes[0]!;
    if (f.left < 9 && f.left > 5) Object.assign(w.input, { x: 1, z: 0, buttons: Button.dodge });
  },
  () => (w) => {
    near(w, 2);
    const f = w.foes[0]!;
    if (f.left < 12 && f.left > 8) w.input.buttons = Button.tap;
  },
  () => (w, i) => {
    near(w, 1.8);
    const f = w.foes[0]!;
    if (f.doing === "hushed") w.input.buttons = i % 2 ? Button.heavy : 0;
    else if (f.left < 12 && f.left > 8) w.input.buttons = Button.tap;
  },
  () => (w, i) => (w.input.buttons = i % 30 === 5 ? Button.drink : 0),
];

test("is learnt in one go, and no step ends by itself", { timeout: 60_000 }, () => {
  lesson.steps.forEach((step, i) => {
    step.begin!();
    expect(Number(step.done(0)), step.title).toBeLessThan(1);
    expect(play(i, 240, nothing), `${step.title} by itself`).toBe(false);
    expect(play(i, 5400, WAYS[i]!()), step.title).toBe(true);
  });
});
test("each step stands ready when one comes to it from anywhere", { timeout: 60_000 }, () => {
  for (const i of [7, 0, 5, 2, 6, 1, 4, 3, 6]) {
    lesson.steps[i]!.begin!();
    expect(play(i, 5400, WAYS[i]!()), lesson.steps[i]!.title).toBe(true);
  }
});
test("nobody falls in the lesson", { timeout: 60_000 }, () => {
  lesson.steps[5]!.begin!();
  play(5, 6000, (w) => near(w, 1.8));
  expect([world.act === "fallen", world.life > 0]).toEqual([false, true]);
});
