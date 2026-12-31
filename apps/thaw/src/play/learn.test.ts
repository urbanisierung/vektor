import { expect, test } from "vite-plus/test";
import { solve } from "../core/solve";
import { lessonSteps, lessonWorld, YARD } from "./learn";

test("every step of the lesson ends when one does what it says", () => {
  let world = lessonWorld();
  const stage = { get world() { return world; } }; // prettier-ignore
  const steps = lessonSteps(stage);
  const things = world.hall.things;
  const thing = (kind: string): number => things.findIndex((t) => t.kind === kind);
  const goals = [{ x: 10.5, y: 3 }, { x: YARD.gap + 2, y: 3 }, { x: 27.5, y: 6 }, { x: YARD.thin + 2, y: 3 }, { x: YARD.ice + 2, y: 3 }, thing("brazier"), thing("exit")]; // prettier-ignore
  for (const [i, goal] of goals.entries()) {
    const step = steps[i]!;
    step.begin?.();
    let says = "";
    const found = solve(world, goal, 6000, (s) => (says = s));
    expect(found, `${step.title}: ${says}`).not.toBeNull();
    let over = i === 0;
    ({ world } = found!);
    if (i === 0) {
      step.begin?.();
      for (const x of [0, 4, 8]) {
        Object.assign(world.hero, { x });
        over = Number(step.done(1 / 60)) >= 1;
      }
      Object.assign(world.hero, goal);
    } else over = Number(step.done(1 / 60)) >= 1;
    expect(over, step.title).toBe(true);
  }
  // Whoever is through has felled the guard.
  expect(Number(steps[7]!.done(1 / 60))).toBe(1);
});
