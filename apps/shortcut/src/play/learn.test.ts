import type { CoachStep } from "@vektor/shell";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { distances, troubles } from "../core/maze";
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
  stage = { world: lessonWorld(false), set: (world) => void (stage.world = world) } satisfies Stage;
  steps = lessonSteps(stage);
});
function play(step: number, ticks: number, move: (world: World) => void): boolean {
  for (let i = 0; i < ticks; i++) {
    const { world } = stage;
    if (world.phase === "lost" || world.phase === "won") steps[step]!.begin!();
    const { input } = stage.world.mowers[0]!;
    Object.assign(input, { x: 0, y: 0, button: false });
    move(stage.world);
    stage.world.step();
    stage.world.eventCount = 0;
    if (Number(steps[step]!.done(DT)) >= 1) return true;
  }
  return false;
}
/** Rides the shortest way to the nearest cell of which that is so. */
const to = (wanted: (world: World, cell: number) => boolean, button = false) => (world: World): void => {
  const m = world.mowers[0]!;
  const at = m.dir < 0 ? m.cell : m.next;
  m.input.button = button;
  let [best, way] = [Infinity, -1];
  const from = new Int16Array(world.cells);
  for (let c = 0; c < world.cells; c++) {
    if (c === at || !wanted(world, c)) continue;
    distances(world.maze, c, from, new Int16Array(world.cells), true);
    if (from[at]! < 0 || from[at]! >= best) continue;
    best = from[at]!;
    for (let d = 0; d < 4; d++)
      if (world.free(at, d) && from[at + [1, world.maze.w, -1, -world.maze.w][d]!]! < best) way = d;
  }
  m.input.x = way === 0 ? 1 : way === 2 ? -1 : 0;
  m.input.y = way === 1 ? 1 : way === 3 ? -1 : 0;
}; // prettier-ignore
const mow = to((w, c) => w.long[c] === 1);
const WAYS: ((world: World) => void)[] = [
  (w) => (w.mowers[0]!.input.x = 1),
  mow,
  (w) => to((_, c) => c === (Math.floor(w.tick / 300) % 2 ? 0 : 5))(w),
  to((w, c) => w.long[c] === 1 && (c * 7 + Math.floor(w.tick / 90)) % 5 === 0, true),
  (w) => (w.tick < 60 ? mow(w) : to((o, c) => o.long[c] === 1 && (c * 7 + Math.floor(o.tick / 90)) % 5 === 0, true)(w)), // prettier-ignore
  to((w, c) => w.maze.sheds.includes(c)),
  (w) =>
    (w.mowers[0]!.sharp > 0
      ? to((o, c) => c === o.beasts[0]!.at)
      : to((o, c) => o.maze.sheds.includes(c) && o.stones[0]!.wait === 0))(w),
];

test("the lesson's gardens have no dead ends", () => {
  for (const fox of [false, true]) expect(troubles(lessonWorld(fox).maze)).toEqual([]);
});
test("is learnt in one go, and no step ends by itself", () => {
  steps.forEach((step, i) => {
    step.begin?.();
    expect(Number(step.done(0)), step.title).toBeLessThan(1);
    expect(play(i, 60, () => {}), `${step.title} by itself`).toBe(false); // prettier-ignore
    expect(play(i, 60 * 90, WAYS[i]!), step.title).toBe(true);
  });
}, 60_000);
test("each step stands ready when one comes back to it or has skipped those before", () => {
  for (const i of [6, 0, 5, 2, 4, 1, 3]) {
    steps[i]!.begin!();
    expect(play(i, 60 * 90, WAYS[i]!), steps[i]!.title).toBe(true);
  }
}, 60_000);
