/**
 * For stills: a cluster in the page itself, broken in a known way. `?shot=console&fault=crash`.
 * Loaded only when asked for.
 */
import { APPS, BASELINE, createCluster } from "@vektor/cluster";
import type { ClusterClient } from "../cluster/client";
import { createView } from "../cluster/view";
import { createTraffic, type Traffic } from "./traffic";

import { DATA } from "./stills/data";
import { NODES } from "./stills/nodes";
import { PAPER } from "./stills/paper";
import { type Faults, WORKLOADS } from "./stills/workloads";

const FAULTS: Faults = { none: [() => {}, 0], ...WORKLOADS, ...NODES, ...DATA, ...PAPER };

export async function createBrokenCluster(
  name: string,
): Promise<Pick<ClusterClient, "view" | "onTraffic"> & { run(seconds: number): Promise<void> }> {
  const cluster = createCluster({ apps: APPS, manifests: BASELINE });
  cluster.advance(60);
  const view = createView();
  const watchers = new Set<(traffic: Traffic) => void>();
  const step = createTraffic(cluster, (traffic) => {
    for (const watcher of watchers) watcher(traffic);
  });
  let sent = 0;
  const feed = (): void => {
    view.take({ now: cluster.now, revision: cluster.revision, ...cluster.changes(sent) });
    sent = cluster.revision;
  };
  const run = async (seconds: number): Promise<void> => {
    for (let i = 0; i < seconds; i++) {
      cluster.advance(1);
      step();
      feed();
      await Promise.resolve();
    }
  };
  feed();
  const [fault, seconds] = FAULTS[name] ?? [() => {}, 0];
  fault(cluster);
  await run(seconds);
  return {
    view,
    run,
    onTraffic(listener) {
      watchers.add(listener);
      return () => watchers.delete(listener);
    },
  };
}
