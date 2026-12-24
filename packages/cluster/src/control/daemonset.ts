import type { Manifest } from "../api";
import { fits } from "../store/nodes";
import { remove } from "../store/deletion";
import { uidOf } from "../store/store";
import { clone, type Json } from "../util/json";
import { type Controller, type Core, watchOwned } from "./loop";
import { claim, createPod, isActive, isAvailable, isReady, share } from "./pods";
import { forget, REVISION, revise } from "./revisions";

const SOURCE = "daemonset-controller";
const TOLERATED: Json[] = [
  ["not-ready", "NoExecute"],
  ["unreachable", "NoExecute"],
  ["disk-pressure", "NoSchedule"],
  ["memory-pressure", "NoSchedule"],
  ["pid-pressure", "NoSchedule"],
  ["unschedulable", "NoSchedule"],
].map(([key, effect]) => ({ key: `node.kubernetes.io/${key}`, operator: "Exists", effect }));

const onNode = (name: string): Json => ({
  nodeAffinity: {
    requiredDuringSchedulingIgnoredDuringExecution: {
      nodeSelectorTerms: [
        { matchFields: [{ key: "metadata.name", operator: "In", values: [name] }] },
      ],
    },
  },
});

/** The node a pod is for, before the scheduler has put it there. */
const target = (pod: Manifest): string =>
  pod["spec"].affinity?.nodeAffinity?.requiredDuringSchedulingIgnoredDuringExecution
    ?.nodeSelectorTerms[0].matchFields?.[0].values[0] ?? pod["spec"].nodeName;

export function daemonSet(core: Core): Controller {
  const { store, events } = core;
  const own = watchOwned("daemonset", "pod");
  return {
    name: SOURCE,
    watch(change, add) {
      own(change, add);
      const { kind, object, old } = change;
      // Heartbeats change only the status.
      if (
        kind.singular === "node" &&
        (!old || object["spec"] !== old["spec"] || object.metadata.labels !== old.metadata.labels)
      )
        for (const set of store.list("daemonset"))
          add(`${set.metadata.namespace}/${set.metadata.name}`);
    },
    sync(key, again) {
      const set = store.at("daemonset", key);
      if (!set || set.metadata["deletionTimestamp"]) return;
      const { hash, name: revision, all } = revise(core, set);
      const { template, updateStrategy, minReadySeconds } = set["spec"];
      const spec: Json = {
        ...template.spec,
        tolerations: [...(template.spec.tolerations ?? []), ...TOLERATED],
      };
      const nodes = store.list("node").filter((n) => fits(n, spec));
      const names = new Set(nodes.map((n) => n.metadata.name));
      const pods = claim(core, set);
      const drop = (pod: Manifest): void => {
        if (pod.metadata["deletionTimestamp"]) return;
        remove(store, pod);
        events.normal(set, "SuccessfulDelete", `Deleted pod: ${pod.metadata.name}`, {
          component: SOURCE,
        });
      };
      const at = new Map<string, Manifest>();
      for (const pod of pods) {
        if (
          !names.has(target(pod)) ||
          at.has(target(pod)) ||
          (!isActive(pod) && !pod.metadata["deletionTimestamp"])
        )
          drop(pod);
        else at.set(target(pod), pod);
      }
      for (const name of names) {
        if (at.has(name)) continue;
        const made = { ...template, spec: { ...clone(spec), affinity: onNode(name) } };
        const metadata = { generateName: `${set.metadata.name}-`, labels: { [REVISION]: hash } };
        if (!createPod(core, set, made, metadata, SOURCE)) {
          again(5);
          break;
        }
      }
      const isNew = (p: Manifest): boolean => p.metadata.labels?.[REVISION] === hash;
      const good = (p: Manifest): boolean =>
        isActive(p) && isAvailable(p, minReadySeconds, store.now);
      if (updateStrategy.type === "RollingUpdate") {
        const most = Math.max(
          1,
          share(updateStrategy.rollingUpdate?.maxUnavailable, names.size, true),
        );
        let room = most - [...names].filter((n) => !at.has(n) || !good(at.get(n)!)).length;
        for (const pod of at.values()) {
          if (isNew(pod) || pod.metadata["deletionTimestamp"]) continue;
          if (!good(pod)) drop(pod);
          else if (room-- > 0) drop(pod);
        }
      }

      const live = store.owned(uidOf(set), "pod").filter(isActive);
      const ready = live.filter(isReady).length;
      const available = live.filter(good).length;
      if (available < ready) again(1);
      const updated = live.filter(isNew).length;
      store.status(set, {
        currentNumberScheduled: live.length,
        numberMisscheduled: 0,
        desiredNumberScheduled: names.size,
        numberReady: ready,
        observedGeneration: set.metadata["generation"],
        ...(updated > 0 && { updatedNumberScheduled: updated }),
        ...(available > 0 && { numberAvailable: available }),
        ...(names.size > available && { numberUnavailable: names.size - available }),
      });
      forget(core, set, all, new Set([revision]));
    },
  };
}
