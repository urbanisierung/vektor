/** A node that is not ready gets taints, and in time loses its pods. */
import type { Manifest } from "../api";
import { LOST, nodeEvent, posting } from "../kubelet/health";
import { condition, isTrue, withCondition } from "../store/conditions";
import { remove } from "../store/deletion";
import { untolerated } from "../store/nodes";
import type { Json } from "../util/json";
import { equal } from "../util/json";
import { iso, seconds } from "../util/time";
import type { Controller, Core } from "./loop";

const SOURCE = { component: "node-controller" };
const PRESSURE: Record<string, string> = {
  MemoryPressure: "memory-pressure",
  DiskPressure: "disk-pressure",
  PIDPressure: "pid-pressure",
  NetworkUnavailable: "network-unavailable",
};
const OWN =
  /^node\.kubernetes\.io\/(not-ready|unreachable|unschedulable|memory-pressure|disk-pressure|pid-pressure|network-unavailable)$/;

/** A kubelet that has not renewed its lease for this long is taken for gone. */
const GRACE = 40;

function taintsOf(node: Manifest): Json[] {
  const taints: Json[] = [];
  const add = (name: string, effect: string): void => {
    const key = `node.kubernetes.io/${name}`;
    const old = node["spec"].taints?.find((t: Json) => t.key === key && t.effect === effect);
    taints.push(old ?? { key, effect });
  };
  const ready = condition(node, "Ready")?.status;
  if (ready === "False" || ready === "Unknown") {
    const name = ready === "False" ? "not-ready" : "unreachable";
    add(name, "NoSchedule");
    add(name, "NoExecute");
  }
  for (const [type, name] of Object.entries(PRESSURE))
    if (isTrue(node, type)) add(name, "NoSchedule");
  if (node["spec"].unschedulable) add("unschedulable", "NoSchedule");
  return [...(node["spec"].taints ?? []).filter((t: Json) => !OWN.test(t.key)), ...taints];
}

export function nodes({ store, events }: Core): Controller {
  /** Sets the conditions to Unknown when the kubelet has been quiet for too long. */
  function listen(node: Manifest, again: (seconds: number) => void): Manifest {
    const { name } = node.metadata;
    const conditions: Json[] | undefined = node["status"]?.conditions;
    if (!conditions || posting(node) || condition(node, "Ready")?.reason === LOST) return node;
    const lease = store.get("lease", "kube-node-lease", name);
    const left = lease ? seconds(lease["spec"].renewTime) + GRACE - store.now : 0;
    if (left > 0) {
      again(left);
      return node;
    }
    const message = "Kubelet stopped posting node status.";
    const lost = store.status(node, {
      ...node["status"],
      conditions: conditions.reduce(
        (all, c) =>
          withCondition(all, { type: c.type, status: "Unknown", reason: LOST, message }, store.now),
        conditions,
      ),
    });
    nodeEvent(events, lost, "normal", "NodeNotReady", SOURCE.component);
    return lost;
  }

  return {
    name: SOURCE.component,
    watch({ kind, object, old }, add) {
      if (
        kind.singular === "node" &&
        (!old ||
          object["spec"] !== old["spec"] ||
          object.metadata.annotations !== old.metadata.annotations ||
          object["status"]?.conditions !== old["status"]?.conditions)
      )
        add(object.metadata.name);
    },
    sync(name, again) {
      const found = store.get("node", "", name);
      if (!found) {
        for (const pod of store.list("pod"))
          if (pod["spec"].nodeName === name) remove(store, pod, { grace: 0 });
        return;
      }
      const wanted = taintsOf(found).map((t) =>
        t.effect === "NoExecute" && !t.timeAdded ? { ...t, timeAdded: iso(store.now) } : t,
      );
      const { taints: before = [], ...spec } = found["spec"];
      const tainted = equal(before, wanted)
        ? found
        : store.update({ ...found, spec: { ...spec, ...(wanted.length && { taints: wanted }) } });
      // A change of the conditions brings it here again, and then the taints follow.
      const node = listen(tainted, again);
      const down =
        condition(node, "Ready")?.status !== "True" && condition(node, "Ready") !== undefined;
      const cruel = wanted.filter((t) => t.effect === "NoExecute");
      for (const pod of down || cruel.length ? store.list("pod") : []) {
        if (pod["spec"].nodeName !== name || pod.metadata["deletionTimestamp"]) continue;
        let it = pod;
        if (down && isTrue(pod, "Ready")) {
          const conditions = withCondition(
            pod["status"].conditions,
            { type: "Ready", status: "False", reason: "NodeNotReady", message: "" },
            store.now,
          );
          it = store.status(pod, { ...pod["status"], conditions });
          events.warning(it, "NodeNotReady", "Node is not ready", SOURCE);
        }
        for (const taint of cruel) {
          if (untolerated({ ...node, spec: { taints: [taint] } }, it["spec"], "NoExecute").length) {
            events.normal(
              it,
              "TaintManagerEviction",
              `Marking for deletion Pod ${it.metadata.namespace}/${it.metadata.name}`,
              { component: "taint-eviction-controller" },
            );
            remove(store, it);
            break;
          }
          const limits = it["spec"].tolerations
            .filter((t: Json) => t.key === taint.key && t.tolerationSeconds !== undefined)
            .map((t: Json) => t.tolerationSeconds);
          if (limits.length === 0) continue;
          const left = seconds(taint.timeAdded) + Math.min(...limits) - store.now;
          if (left > 0) again(left);
          else {
            events.normal(
              it,
              "TaintManagerEviction",
              `Marking for deletion Pod ${it.metadata.namespace}/${it.metadata.name}`,
              { component: "taint-eviction-controller" },
            );
            remove(store, it);
            break;
          }
        }
      }
    },
  };
}
