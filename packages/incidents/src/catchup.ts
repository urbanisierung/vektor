/**
 * A cluster in which the first problems of an incident have been solved as their authors do it: for
 * whoever goes on in the middle. The recordings in recorded.json were made by this, so it has to do the
 * same in the same order as then, or the pods get other names.
 */
import { applyChanges, evaluate, type Stage, step, terminal } from "./check";
import type { Check, Incident, Problem } from "./format";
import { type Call, type Recorded, recordingOf, repeat } from "./recorded";

/** A solution or a start may take this long in the cluster. */
export const PATIENCE = 180;

/** Without kubectl and without reading a log. */
export const cheap = (check: Check): boolean => !("run" in check || "log" in check);

export interface CatchUp {
  recorded?: Recorded | undefined;
  /** 0..1; false when nobody waits for the cluster any more. */
  progress?(part: number): Promise<boolean>;
  /** Solves it in another way than from the recordings or by typing: for making them. */
  solve?(problem: Problem): Promise<void>;
  /** For tests. */
  solved?(problem: Problem, from: readonly Call[] | null | undefined): Promise<void>;
}

const holds = async (stage: Stage, checks: readonly Check[]): Promise<boolean> => {
  for (const check of checks)
    if (!(await evaluate(stage.cluster, terminal(stage, "admin"), check)).ok) return false;
  return true;
};

/** Seconds until all of them hold, undefined when they do not. */
export async function reach(stage: Stage, checks: readonly Check[]): Promise<number | undefined> {
  for (let waited = 5; waited <= PATIENCE; waited += 5) {
    stage.cluster.advance(5);
    if (await holds(stage, checks)) return waited;
  }
  return undefined;
}

/** `stage` is a new one, as it comes from the factory. */
export async function catchUp(
  stage: Stage,
  incident: Incident,
  earlier: readonly Problem[],
  { recorded = {}, progress = async () => true, solve, solved }: CatchUp = {},
): Promise<void> {
  const { cluster } = stage;
  const unready = (): boolean =>
    cluster
      .list("deployment")
      .some((d) => (d["status"]?.readyReplicas ?? 0) < (d["spec"]?.replicas ?? 1));
  cluster.advance(10);
  for (let waited = 0; unready() && waited < PATIENCE; waited += 5) cluster.advance(5);
  if (incident.setup) {
    applyChanges(cluster, incident.setup);
    cluster.advance(30);
  }
  for (const [i, problem] of earlier.entries()) {
    if (!(await progress(i / earlier.length))) return;
    applyChanges(cluster, problem.fault);
    cluster.advance(problem.settle ?? 60);
    if (!(await progress((i + 0.5) / earlier.length))) return;
    const calls = recordingOf(recorded, incident.id, problem);
    const goal = problem.goal.filter(cheap);
    if (solve) await solve(problem);
    else {
      for (const call of calls ?? []) await repeat(stage, call);
      // The other goals ask kubectl; the recordings are tested with them.
      const done = calls && ((await holds(stage, goal)) || (await reach(stage, goal)));
      if (!done) {
        for (const [n, what] of problem.solution.entries()) {
          // What a step says about itself is for the authors' test.
          await step(stage, problem, what);
          const part = 0.5 + (n + 1) / problem.solution.length / 2;
          if (!(await progress((i + part) / earlier.length))) return;
        }
        await reach(stage, problem.goal);
      }
    }
    await solved?.(problem, calls);
  }
}
