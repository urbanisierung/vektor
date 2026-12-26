/** A cluster in which one problem has just begun. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { APPS, BASELINE, createCluster, createTerminal, PLAYER } from "@vektor/cluster";
import {
  ahead,
  applyChanges,
  catchUp,
  type Recorded,
  type Stage,
  startOf,
} from "@vektor/incidents";
import recordings from "@vektor/incidents/recorded.json";
import { createKubectl, type Kubectl } from "@vektor/kubectl";
import type { Entry } from "./problems";

let loading: Promise<Kubectl> | undefined;
/** `src` and `dist` lie side by side, so this is right for both. */
const WASM = join(import.meta.dirname, "../../kubectl/dist/kubectl.wasm.gz");
const load = (): Promise<Kubectl> =>
  (loading ??= createKubectl(gunzipSync(readFileSync(WASM)) as BufferSource));

/** As the game does it: seconds until the baseline stands. */
const WARM_UP = 60;

/** What comes before the problem in its incident has been solved as its author does it. */
export async function begin({ incident, problem, index }: Entry): Promise<Stage> {
  const kubectl = await load();
  const cluster = createCluster({
    apps: [...APPS, ...(incident.apps ?? [])],
    manifests: BASELINE,
    start: startOf(incident, index),
  });
  cluster.advance(WARM_UP);
  const stage: Stage = {
    cluster,
    user: PLAYER,
    terminal: (at) =>
      createTerminal({
        cluster,
        kubectl,
        user: at === "admin" ? "admin" : PLAYER,
        host: at === "admin" ? "control-1" : at,
      }),
  };
  await catchUp(stage, incident, incident.problems.slice(0, index), {
    recorded: recordings as unknown as Recorded,
  });
  cluster.advance(ahead(cluster, problem));
  applyChanges(cluster, problem.fault);
  cluster.advance(problem.settle ?? 60);
  return stage;
}
