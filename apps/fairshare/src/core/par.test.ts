/** Pars are honest: no solution still works when a transfer is left out of it, or two at different places. */
import { expect, test } from "vite-plus/test";
import { play } from "./bot";
import { ALL } from "./rooms";
import { World } from "./world";

// About ten times what it takes here: a busy computer must not fail it.
const LIMIT = 120_000;
/** The plan with one transfer fewer at a place, or without it. */
const less = (plan: readonly string[], at: number): string[] =>
  plan.flatMap((line, i) => {
    if (i !== at) return [line];
    const [verb, a, b, n] = line.split(" ");
    return Number(n) > 1 ? [`${verb} ${a} ${b} ${Number(n) - 1}`] : [];
  });
test("nothing can be left out", () => {
  const found: string[] = [];
  for (const room of ALL) {
    const flows = room.solve.flatMap((line, i) => (line.startsWith("flow") ? [i] : []));
    const plans = flows.flatMap((i) => [less(room.solve, i)]);
    for (const [k, i] of flows.entries())
      for (const j of flows.slice(k + 1)) plans.push(less(less(room.solve, j), i));
    // And without any.
    if (room.par > 0) plans.push(room.solve.filter((line) => !line.startsWith("flow")));
    for (const plan of plans) {
      const world = new World(room);
      if (play(world, plan, 60 * 40) === null) found.push(`${room.id} in ${world.count}: ${plan.filter((l) => l.startsWith("flow")).join(", ")}`); // prettier-ignore
    }
  }
  expect(found).toEqual([]);
}, LIMIT); // prettier-ignore
