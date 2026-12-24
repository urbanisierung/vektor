/** For the tests: the same lines give the same cluster, on any computer, or nobody could compare two players. */
import type { Cluster } from "@vektor/cluster";
import { expect } from "vite-plus/test";
import { ahead, startOf } from "../clock";
import { applyChanges, step } from "../check";
import { catchUp, reach } from "../catchup";
import type { Incident } from "../format";
import { createStage } from "../testing";

const KINDS = [
  "configmap,secret,service,endpointslice,ingress,networkpolicy",
  "deployment,replicaset,statefulset,daemonset,job,cronjob,pod",
  "node,persistentvolume,persistentvolumeclaim,event",
]
  .join(",")
  .split(",");

/** Everything there is, one line per object, so that a difference is short. */
const all = (cluster: Cluster): string[] => [
  `now ${cluster.now}`,
  ...KINDS.flatMap((kind) => cluster.list(kind).map((o) => JSON.stringify(o))),
];

/** After each problem. */
async function play(incident: Incident): Promise<Map<string, string[]>> {
  const states = new Map<string, string[]>();
  const stage = await createStage(incident.apps, startOf(incident));
  await catchUp(stage, incident, []);
  for (const problem of incident.problems) {
    stage.cluster.advance(ahead(stage.cluster, problem));
    applyChanges(stage.cluster, problem.fault);
    stage.cluster.advance(problem.settle ?? 60);
    for (const what of problem.solution) await step(stage, problem, what);
    expect(await reach(stage, problem.goal), `${problem.id} is solved`).toBeDefined();
    states.set(problem.id, all(stage.cluster));
  }
  return states;
}

/** Twice at the same time, so that they slow each other down. */
export async function playTwice(incident: Incident): Promise<void> {
  const [one, other] = await Promise.all([play(incident), play(incident)]);
  for (const [problem, state] of one) expect(other.get(problem), problem).toEqual(state);
}
