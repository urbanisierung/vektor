import type { Manifest } from "../api";
import { remove } from "../store/deletion";
import type { Json } from "../util/json";
import { iso, seconds } from "../util/time";
import { type Controller, type Core, watchOwned } from "./loop";
import { claim, createPod, isActive, isAvailable, isReady } from "./pods";

const SOURCE = "replicaset-controller";

const rank = (p: Manifest): number =>
  (p["spec"].nodeName ? 2 : 0) + (p["status"]?.phase === "Running" ? 1 : 0) + (isReady(p) ? 4 : 0);

/** The first to go: not scheduled, not ready, then the youngest. */
const byWorth = (a: Manifest, b: Manifest): number => {
  return (
    rank(a) - rank(b) ||
    seconds(b.metadata["creationTimestamp"] as string) -
      seconds(a.metadata["creationTimestamp"] as string)
  );
};

export function replicaSet(core: Core): Controller {
  const { store, events } = core;
  const failures = new Map<string, number>();
  return {
    name: SOURCE,
    watch: watchOwned("replicaset", "pod"),
    sync(key, again) {
      const set = store.at("replicaset", key);
      if (!set) {
        failures.delete(key);
        return;
      }
      const pods = claim(core, set).filter(isActive);
      const { replicas, template, minReadySeconds } = set["spec"];
      let failed = false;
      let why: string | undefined;
      if (!set.metadata["deletionTimestamp"]) {
        for (let i = pods.length; i < replicas && !failed; i++) {
          const generateName = `${set.metadata.name}-`;
          const pod = createPod(core, set, template, { generateName }, SOURCE, (e) => (why = e));
          if (pod) pods.push(pod);
          else failed = true;
        }
        const extra = Math.max(0, pods.length - replicas);
        for (const pod of pods.toSorted(byWorth).slice(0, extra)) {
          events.normal(set, "SuccessfulDelete", `Deleted pod: ${pod.metadata.name}`, {
            component: SOURCE,
          });
          pods.splice(pods.indexOf(pod), 1);
          remove(store, pod);
        }
      }
      // Waits longer after each refusal, up to a minute.
      const wait = failed ? Math.min(60, 2 * (failures.get(key) ?? 1)) : 0;
      if (failed) {
        failures.set(key, wait);
        again(wait);
      } else failures.delete(key);

      const ready = pods.filter(isReady).length;
      const available = pods.filter((p) => isAvailable(p, minReadySeconds, store.now)).length;
      if (available < ready) again(1);
      const current = store.at("replicaset", key);
      if (!current) return;
      const before: Json = current["status"]?.conditions?.find(
        (c: Json) => c.type === "ReplicaFailure",
      );
      // Until the next pod that the API server takes.
      // The first refusal stays written: a new pod name on each try would wake this controller again.
      const failure =
        why !== undefined
          ? (before ?? {
              type: "ReplicaFailure",
              status: "True",
              lastTransitionTime: iso(store.now),
              reason: "FailedCreate",
              message: why,
            })
          : pods.length < replicas
            ? before
            : undefined;
      store.status(current, {
        ...(failure && { conditions: [failure] }),
        replicas: pods.length,
        ...(pods.length > 0 && { fullyLabeledReplicas: pods.length }),
        ...(ready > 0 && { readyReplicas: ready }),
        ...(available > 0 && { availableReplicas: available }),
        observedGeneration: set.metadata["generation"],
      });
    },
  };
}
