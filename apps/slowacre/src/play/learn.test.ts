import type { CoachStep } from "@vektor/shell";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { CROPS } from "../core/goods";
import type { World } from "../core/world";
import { heading } from "./hands";
import { lessonSteps, lessonWorld } from "./learn";

vi.mock("@vektor/engine", () => ({ createDevices: () => ({ keys: new Set() }) }));
vi.mock("@vektor/shell", async () => ({
  during: (await import("../../../../packages/shell/src/coach")).during,
  keyLabels: (k: readonly string[]) => k,
}));

const stage = { world: null as unknown as World, zoom: 0.3, turn: 0 };
let steps: CoachStep[];
let clock = 0;
beforeEach(() => {
  Object.assign(stage, { world: lessonWorld(), zoom: 0.3 });
  steps = lessonSteps(stage);
});
/** Plays until the step is done, at most so many ticks. */
function play(step: number, ticks: number, move: (world: World) => void): boolean {
  for (let i = 0; i < ticks; i++) {
    const { world } = stage;
    Object.assign(world.input, { x: 0, z: 0, act: false });
    move(world);
    world.step();
    world.events.length = 0;
    if (Number(steps[step]!.done(1 / 60)) >= 1) return true;
  }
  return false;
}
const nothing = (): void => {};
/** Walks to the first of these things that still wants something, and holds the button there. */
const go =
  (kind: string, wants: (world: World, n: number) => boolean = () => true) =>
  (world: World): void => {
    // prettier-ignore
    const t = world.things.find((o) => o.kind === kind && wants(world, o.n));
    if (!t) return;
    if (world.aim?.kind === t.kind && world.aim.n === t.n) world.input.act = true;
    else Object.assign(world.input, world.way(t));
  };
const ripe = (w: World, n: number): boolean => {
  const { crop, grown } = w.bed(n);
  return crop !== null && grown >= CROPS[crop].days;
};
const dry = (w: World, n: number): boolean =>
  w.bed(n).crop !== null && !w.bed(n).wet && !ripe(w, n);
const WAYS: ((world: World) => void)[] = [
  // To and fro: there is something in the way sooner or later.
  ({ input }) => (input.z = Math.floor(clock++ / 60) % 2 ? 1 : -1),
  () => (stage.zoom += 0.01),
  go("bed", ripe),
  go("bed", (w, n) => !w.bed(n).crop),
  (w) => (w.s.can === 0 ? go("barrel") : go("bed", dry))(w),
  go("itch"),
  go("bell"),
];

test("the lesson is learnt in one go, and no step ends by itself", { timeout: 60_000 }, () => {
  steps.forEach((step, i) => {
    step.begin?.();
    expect(Number(step.done(0)), step.title).toBeLessThan(1);
    expect(play(i, 200, nothing), `${step.title} by itself`).toBe(false);
    expect(play(i, 5400, WAYS[i]!), step.title).toBe(true);
  });
  // The clock has stood, she has not walked on.
  expect([stage.world.s.hour, stage.world.s.miles]).toEqual([8.5, lessonWorld().s.miles]);
});
test(
  "each step stands ready when others were skipped, and when one comes back",
  { timeout: 60_000 },
  () => {
    // prettier-ignore
    for (const i of [6, 4, 2, 3, 5, 4, 0, 2, 5, 6]) {
    steps[i]!.begin?.();
    expect(play(i, 5400, WAYS[i]!), steps[i]!.title).toBe(true);
  }
  },
);
const near = (a: readonly number[], b: readonly number[]): void => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!)); // prettier-ignore
test("ahead is where the camera looks, and right is right of it", () => {
  near(heading(0, 1, 0), [0, 1]);
  near(heading(1, 0, 0), [-1, 0]);
  near(heading(0, 1, Math.PI / 2), [1, 0]);
});
