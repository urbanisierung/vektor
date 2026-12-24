/** For the tests: an incident on a fresh cluster with the original kubectl. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { type App, APPS, BASELINE, createCluster, createTerminal, PLAYER } from "@vektor/cluster";
import { createKubectl, type Kubectl } from "@vektor/kubectl";
import { playIncident, type Report, type Stage } from "./check";
import { startOf } from "./clock";
import type { Incident } from "./format";

let loading: Promise<Kubectl> | undefined;
const load = (): Promise<Kubectl> =>
  (loading ??= createKubectl(
    gunzipSync(readFileSync(new URL("../../kubectl/dist/kubectl.wasm.gz", import.meta.url))),
  ));

export async function createStage(apps: readonly App[] = [], start = startOf()): Promise<Stage> {
  const kubectl = await load();
  const cluster = createCluster({ apps: [...APPS, ...apps], manifests: BASELINE, start });
  return {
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
}

export const play = (incident: Incident): Promise<Report> =>
  playIncident(incident, { create: createStage });
