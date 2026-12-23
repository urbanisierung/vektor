/** The one place that decides what the worker runs: the cluster and the machines in the building. */
import {
  APPS,
  BASELINE,
  type Cluster,
  createCluster,
  createTerminal,
  PLAYER,
  type Terminal,
} from "@vektor/cluster";
import type { TerminalId } from "@vektor/incidents";
import wasm from "@vektor/kubectl/kubectl.wasm.gz?url";
import { createTraffic, type Traffic } from "../machines/traffic";
import { lazily, loadKubectl, type Progress } from "./kubectl";

export interface World {
  cluster: Cluster;
  /** Called once per machine. */
  terminal(id: TerminalId): Terminal;
  /** Returns what to call after every second. */
  watch?(tell: (traffic: Traffic) => void): () => void;
}
export type MakeWorld = (seed: number | undefined, progress: Progress) => World;

/** Seconds until the baseline stands: the player finds it running. */
const WARM_UP = 60;

export const makeWorld: MakeWorld = (seed, progress) => {
  const kubectl = lazily(() => loadKubectl(wasm, progress));
  const cluster = createCluster({
    apps: APPS,
    manifests: BASELINE,
    ...(seed !== undefined && { seed }),
  });
  cluster.advance(WARM_UP);
  return {
    cluster,
    watch: (tell) => createTraffic(cluster, tell),
    terminal: (host) => createTerminal({ cluster, kubectl, user: PLAYER, host }),
  };
};
