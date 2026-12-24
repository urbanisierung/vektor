/** The one place that decides what the worker runs: the cluster and the machines in the building. */
import {
  type App,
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
  /** The player's name in RBAC. */
  user: string;
  /** May do anything: for the game's own checks. */
  admin(): Terminal;
  /** Called once per machine. */
  terminal(id: TerminalId): Terminal;
  /** Returns what to call after every second. */
  watch?(tell: (traffic: Traffic) => void): () => void;
  /** Fetches kubectl, if it is not there. */
  warm?(): void;
}
/** What outlives a cluster: kubectl. */
export type MakeWorld = (
  seed: number | undefined,
  progress: Progress,
) => (apps: readonly App[], start: number) => World;

/** Seconds until the baseline stands: the player finds it running. */
const WARM_UP = 60;

export const makeWorld: MakeWorld = (seed, progress) => {
  const kubectl = lazily(() => loadKubectl(wasm, progress));
  return (apps, start) => {
    const cluster = createCluster({
      apps: [...APPS, ...apps],
      manifests: BASELINE,
      start,
      ...(seed !== undefined && { seed }),
    });
    cluster.advance(WARM_UP);
    return {
      cluster,
      user: PLAYER,
      warm: kubectl.warm,
      watch: (tell) => createTraffic(cluster, tell),
      terminal: (host) => createTerminal({ cluster, kubectl, user: PLAYER, host }),
      admin: () => createTerminal({ cluster, kubectl, user: "admin", host: "control-1" }),
    };
  };
};
