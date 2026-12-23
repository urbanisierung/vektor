/** What was healthy when a problem began, and is not any more when it is solved. */
import type { Cluster, Manifest, Ref } from "@vektor/cluster";
import type { Problem } from "@vektor/incidents";
import { refOf } from "../cluster/view";

/** Runs, or is there. A workload that somebody wants to have no pods is not healthy. */
const health: Readonly<Record<string, (m: Manifest) => boolean>> = {
  deployment: (m) => (m["status"]?.availableReplicas ?? m["status"]?.readyReplicas ?? 0) > 0,
  statefulset: (m) => (m["status"]?.readyReplicas ?? 0) > 0,
  daemonset: (m) => (m["status"]?.numberReady ?? 0) > 0,
  service: () => true,
  persistentvolumeclaim: (m) => m["status"]?.phase === "Bound",
  node: (m) =>
    (m["status"]?.conditions ?? []).some(
      (c: { type: string; status: string }) => c.type === "Ready" && c.status === "True",
    ),
};

export function healthy(cluster: Cluster): Set<Ref> {
  const found = new Set<Ref>();
  for (const [kind, runs] of Object.entries(health))
    for (const m of cluster.list(kind)) if (runs(m)) found.add(refOf(m));
  return found;
}

/** What the problem is about does not count: its solution may have to stop or delete it. */
export function harmed(before: ReadonlySet<Ref>, cluster: Cluster, problem: Problem): Ref[] {
  const about = JSON.stringify([problem.goal, problem.fault, problem.solution]);
  const now = healthy(cluster);
  return [...before].filter((ref) => !now.has(ref) && !about.includes(ref.split("/").at(-1)!));
}
