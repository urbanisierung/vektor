/** Decides whether a problem is solved. Looks only at the cluster, never at the way there. */
import {
  type Check,
  evaluate,
  harmed,
  type Problem,
  type Stage,
  terminal,
} from "@vektor/incidents";
import { goalOf } from "./goals";

/** Seconds until the second look: a repair that falls over does not count. */
export const LATER = 600;

export interface Look {
  ok: boolean;
  got: string;
}
export interface Judged {
  check: Check;
  /** When the player was done, and after `LATER`. */
  done: Look;
  later: Look;
}
export interface Verdict {
  solved: boolean;
  goals: Judged[];
  /** What ran when the problem began and does not run any more. */
  harmed: string[];
}

async function look(stage: Stage, checks: readonly Check[]): Promise<Look[]> {
  const looks: Look[] = [];
  // oxlint-disable-next-line no-await-in-loop
  for (const c of checks) looks.push(await evaluate(stage.cluster, terminal(stage, "admin"), c));
  return looks;
}

export async function judge(
  stage: Stage,
  problem: Problem,
  before: ReadonlySet<string>,
): Promise<Verdict> {
  const goal = goalOf(problem);
  const done = await look(stage, goal);
  stage.cluster.advance(LATER);
  const later = await look(stage, goal);
  const goals = goal.map((check, i) => ({ check, done: done[i]!, later: later[i]! }));
  return {
    solved: goals.every((g) => g.done.ok && g.later.ok),
    goals,
    harmed: harmed(before, stage.cluster, problem),
  };
}
