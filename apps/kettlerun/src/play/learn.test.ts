import { expect, test } from "vite-plus/test";
import { lesson } from "../core/levels/lesson";
import { DT, F, FOE, S, World } from "../core/world";
import { keyGroups, lessonSteps } from "./learn";
import { readKeys } from "./hands";

type Hands = (t: number, s: Float64Array, w: World) => string[];

function garden() {
  const world = new World(lesson);
  const steps = lessonSteps(world);
  const play = (title: string, hands: Hands, limit = 25): number => {
    const step = steps.find((s) => s.title === title)!;
    step.begin?.();
    for (let t = 0; t < limit; t += DT) {
      readKeys(new Set(hands(t, world.state, world)), world.input);
      world.step();
      if (Number(step.done(DT)) >= 1) return t;
    }
    return limit;
  };
  return { world, steps, play };
}
const nothing: Hands = () => [];
const right: Hands = () => ["KeyD"];
/** Jumps whenever she stands near `x`, and holds it. */
const leap =
  (x: number, ...more: string[]): Hands =>
  (_, s) =>
    s[S.x]! > x && (s[S.on] === 0 ? s[S.vy]! > 0 : s[S.x]! < x + 1.5)
      ? ["KeyD", "Space", ...more]
      : ["KeyD"];
/** Presses again as soon as she sinks. */
const puff: Hands = (_, s) => {
  if (s[S.x]! < 22 || s[S.y]! > 5) return ["KeyD"];
  return s[S.on]! > 0 || s[S.vy]! > 1
    ? ["KeyD", "Space"]
    : s[S.held]! & 1
      ? ["KeyD"]
      : ["KeyD", "Space"];
};
/** From wall to wall: presses again at each of them. */
const kick: Hands = (_, s) => {
  if (s[S.y]! > 7.9) return ["KeyD"];
  if (s[S.on]! > 0) return s[S.x]! > 42 ? ["KeyD", "Space"] : ["KeyD"];
  const touches = s[S.x]! < 41.7 || s[S.x]! > 43.5;
  if (touches && s[S.vy]! < 9) return s[S.held]! & 1 ? ["KeyD"] : ["KeyD", "Space"];
  return ["KeyD", "Space"];
};
const slam: Hands = (_, s) => {
  if (s[S.slam]! > 0) return ["KeyS"];
  if (s[S.x]! < 54.6) return ["KeyD"];
  if (s[S.on]! > 0) return ["KeyD", "Space"];
  return s[S.x]! < 57.5 ? ["KeyD", "Space"] : s[S.vy]! < 4 ? ["KeyS"] : ["Space"];
};
const burst =
  (foe: number): Hands =>
  (_, s, w) =>
    s[S.x]! < 64
      ? // Over the second pot.
        s[S.x]! > 59 && s[S.vy]! >= 0 && !(s[S.on]! > 0 && s[S.held]! & 1)
        ? ["KeyD", "Space"]
        : ["KeyD"]
      : Math.abs(s[w.at.foes + foe * FOE + F.x]! - s[S.x]!) < 3
        ? ["KeyD", "ShiftLeft"]
        : ["KeyD"];
const wheel: Hands = (t, s, w) =>
  s[S.x]! < 84 ? leap(77)(t, s, w) : s[S.x]! > 90 ? ["KeyD", "ShiftLeft"] : ["KeyD"];
/** To and fro through both rows of drops. */
const drink: Hands = (t, s) => {
  const way = t < 3.4 || s[S.x]! < 103 ? "KeyD" : "KeyA";
  return Math.floor(t * 5) % 3 === 0 ? [way, "Space"] : [way];
};
/** Over the woodlouse and down onto it, twice. */
const bounce: Hands = (_, s, w) => {
  const to = s[w.at.foes + 2 * FOE + F.x]! - s[S.x]!;
  const way = to > 0.3 ? ["KeyD"] : to < -0.3 ? ["KeyA"] : [];
  return s[S.on]! > 0
    ? Math.abs(to) < 4
      ? [...way, "Space"]
      : way
    : s[S.vy]! > 2
      ? [...way, "Space"]
      : way;
};

test("every step is done with the keys that it names, one after the other", () => {
  const { play, steps, world } = garden();
  const ways: [string, Hands][] = [
    ["Run", right],
    ["Jump", leap(10)],
    ["Puff", puff],
    ["Kick off a wall", kick],
    ["Come down hard", slam],
    ["Burst", burst(0)],
    ["Spin the pinwheel", wheel],
    ["Boil", drink],
    ["Bounce", bounce],
    ["The stove", right],
  ];
  expect(ways.map(([title]) => title)).toEqual(steps.map((s) => s.title));
  for (const [title, hands] of ways)
    expect([title, play(title, hands) < 20]).toEqual([title, true]);
  expect(world.state[S.done]).toBeGreaterThan(0);
});

test("no step is done by waiting, and only the first and last by running", () => {
  for (const { title } of garden().steps) {
    const { steps, play } = garden();
    for (const step of steps) {
      if (step.title === title) break;
      step.begin?.();
    }
    expect([title, play(title, nothing, 4)]).toEqual([title, 4]);
    if (title === "Run" || title === "The stove") continue;
    const again = garden();
    for (const step of again.steps) {
      if (step.title === title) break;
      step.begin?.();
    }
    // Drops are taken by running, too: one row is not enough to boil.
    expect([title, again.play(title, right, 4)]).toEqual([title, 4]);
  }
});

test("a step that is skipped or taken again puts her where it begins, with everything whole", () => {
  const { steps, play, world } = garden();
  for (const step of steps.slice(0, 5)) step.begin?.();
  expect(world.state[S.x]).toBe(lesson.candles[3]![0]);
  play("Come down hard", slam);
  expect(world.state[world.at.pots]).toBe(1);
  steps[4]!.begin?.();
  expect(world.state[world.at.pots]).toBe(0);
  expect(world.state[S.x]).toBe(lesson.candles[3]![0]);
});

test("the page of keys names all that the hands know", () => {
  expect(keyGroups().flatMap((g) => g.rows)).toHaveLength(7);
});

test("one stands at every tea light", () => {
  for (const [x, y] of lesson.candles) {
    const w = new World({ ...lesson, start: [x, y + 0.1], foes: [], candles: [] });
    for (let i = 0; i < 20; i++) w.step();
    expect([w.state[S.x], w.state[S.y]]).toEqual([x, y]);
  }
});
