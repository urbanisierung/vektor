/** The computer player for whole halls: straight to the goal, or, where that is too much to foresee, from fire to fire. */
import { type Found, type Goal, type Keys, solve } from "./solve";
import type { World } from "./world";

export function cross(
  from: World,
  goal: Goal,
  most = 9000,
  trace?: (text: string) => void,
): Found | null {
  // prettier-ignore
  const straight = solve(from, goal, most, trace);
  if (straight) return straight;
  const fires = from.hall.things
    .flatMap((t, i) =>
      t.kind === "brazier"
        ? [{ i, far: Math.abs(t.x - from.hero.x) + Math.abs(t.y - from.hero.y) * 3 }]
        : [],
    ) // prettier-ignore
    .toSorted((a, b) => b.far - a.far);
  for (const { i } of fires) {
    if (i === from.hearth) continue;
    const first = solve(from, i, most);
    const then = first && solve(first.world, goal, most, trace);
    if (then) return { keys: [...first.keys, ...then.keys] as Keys, world: then.world, ticks: first.ticks + then.ticks }; // prettier-ignore
  }
  return null;
}
