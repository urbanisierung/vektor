/**
 * The recordings with which the game catches up on earlier problems without kubectl. When a solution or
 * the cluster has changed so that one does not work any more, make them again:
 *   RECORD=1 pnpm --filter @vektor/incidents exec vp test run src/recorded.test.ts
 * and then `vp fmt src/recorded.json`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { catchUp, reach } from "./catchup";
import { evaluate, type Stage, step, terminal } from "./check";
import { startOf } from "./clock";
import type { Incident, Problem } from "./format";
import { PACKS } from "./packs";
import { type Call, record, type Recorded, recordingOf, signOf } from "./recorded";
import { createStage } from "./testing";

const FILE = new URL("./recorded.json", import.meta.url);
const making = process.env["RECORD"] !== undefined;
const only = process.env["ONLY"];
const recorded: Recorded = JSON.parse(readFileSync(FILE, "utf8"));

/** As the game makes it, see `make.ts` there. */
async function begin(incident: Incident): Promise<Stage> {
  const stage = await createStage(incident.apps, startOf(incident, incident.problems.length - 1));
  stage.cluster.advance(60);
  return stage;
}

/** A file as large as a snapshot of etcd. */
const whole = (calls: readonly Call[]): boolean =>
  calls.some((c) => c[0] === "host.write" && String(c[3]).length > 50_000);

async function make(incident: Incident, earlier: readonly Problem[]): Promise<void> {
  const stage = await begin(incident);
  const made: Recorded[string] = {};
  const all = record(stage);
  await catchUp(stage, incident, earlier, {
    async solve(problem) {
      const before = all.length;
      for (const what of problem.solution) await step(stage, problem, what);
      const calls = all.slice(before); // without those of the checks
      const seconds = await reach(stage, problem.goal);
      expect(seconds, `${incident.id}/${problem.id} is not solved`).toBeDefined();
      calls.push(["advance", seconds!]);
      made[problem.id] = { of: signOf(problem), calls: whole(calls) ? null : calls };
    },
  });
  recorded[incident.id] = made;
}

for (const incident of PACKS.flatMap((p) => p.incidents).filter((i) => !only || i.id === only)) {
  const earlier = incident.problems.slice(0, -1);
  test.concurrent(`${incident.id}: the recordings solve it`, async () => {
    if (making) {
      await make(incident, earlier);
      writeFileSync(FILE, `${JSON.stringify(recorded)}\n`);
      return;
    }
    for (const problem of earlier)
      expect(
        recordingOf(recorded, incident.id, problem),
        `${problem.id} has changed: make the recordings again`,
      ).toBeDefined();
    const stage = await begin(incident);
    await catchUp(stage, incident, earlier, {
      recorded,
      async solved(problem) {
        for (const check of problem.goal) {
          const { ok } = await evaluate(stage.cluster, terminal(stage, "admin"), check);
          expect(ok, `${incident.id}/${problem.id}: ${JSON.stringify(check)}`).toBe(true);
        }
      },
    });
  }, 600_000);
}
