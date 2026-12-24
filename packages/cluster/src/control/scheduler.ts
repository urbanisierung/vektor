import type { Manifest } from "../api";
import { withCondition } from "../store/conditions";
import { fits, selected, untolerated } from "../store/nodes";
import { controllerOf, keyOf } from "../store/store";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import { iso } from "../util/time";
import type { Controller, Core } from "./loop";
import { between, penalty, type Room } from "./placement";
import { preempt } from "./preemption";

const SOURCE = { component: "default-scheduler" };
/** One key for all: any change may make room for any pod. */
const ALL = "pending";
const RETRY = 60;

export function requests(spec: Json): Record<string, number> {
  const sum: Record<string, number> = { pods: 1 };
  for (const c of spec.containers)
    for (const [name, value] of Object.entries(c.resources?.requests ?? {}))
      sum[name] = (sum[name] ?? 0) + quantity(value);
  for (const c of spec.initContainers ?? [])
    for (const [name, value] of Object.entries(c.resources?.requests ?? {}))
      sum[name] = Math.max(sum[name] ?? 0, quantity(value));
  return sum;
}

const RESOURCES: Record<string, string> = { pods: "Too many pods" };

function take(room: Room, pod: Manifest): void {
  room.pods.push(pod);
  for (const [name, value] of Object.entries(requests(pod["spec"])))
    room.used[name] = (room.used[name] ?? 0) + value;
}

/** The emptiest node, one without a pod of the same owner if possible. */
function best(pod: Manifest, free: Room[], all: Room[]): Room {
  const owner = controllerOf(pod)?.uid;
  const score = (room: Room): number => {
    const { node, used, pods } = room;
    const part = (name: string): number =>
      (used[name] ?? 0) / quantity(node["status"].allocatable[name]);
    const same = owner ? pods.filter((p) => controllerOf(p)?.uid === owner).length : 0;
    return same + penalty(pod, room, all) + (part("cpu") + part("memory")) / 2;
  };
  return free.reduce((a, b) => (score(b) < score(a) ? b : a));
}

/** Why not on this node; empty when it can. */
function refusals(pod: Manifest, room: Room, all: Room[]): string[] {
  const { node, used } = room;
  const { spec } = pod;
  if (
    node["spec"].unschedulable &&
    !fits(
      {
        ...node,
        spec: { taints: [{ key: "node.kubernetes.io/unschedulable", effect: "NoSchedule" }] },
      },
      spec,
    )
  )
    return ["node(s) were unschedulable"];
  const [taint] = untolerated(node, spec, "NoSchedule", "NoExecute");
  if (taint) return [`node(s) had untolerated taint {${taint.key}: ${taint.value ?? ""}}`];
  if (!selected(node, spec)) return ["node(s) didn't match Pod's node affinity/selector"];
  const short = Object.entries(requests(spec))
    .filter(
      ([name, value]) => (used[name] ?? 0) + value > quantity(node["status"]?.allocatable?.[name]),
    )
    .map(([name]) => RESOURCES[name] ?? `Insufficient ${name}`);
  if (short.length) return short;
  const why = between(pod, room, all);
  return why ? [why] : [];
}

/** Reasons that removing pods from the node would not change. */
const UNRESOLVABLE =
  /unschedulable|untolerated taint|affinity\/selector|pod affinity rules|required label/;

export function scheduler(core: Core): Controller {
  const { store, events } = core;
  const pending = new Set<string>();

  function rooms(): Room[] {
    const all = store.list("node").map((node): Room => ({ node, pods: [], used: {} }));
    const by = new Map(all.map((r) => [r.node.metadata.name, r]));
    for (const pod of store.list("pod")) {
      const room = by.get(pod["spec"].nodeName);
      if (room && !/Succeeded|Failed/.test(pod["status"]?.phase)) take(room, pod);
    }
    return all;
  }
  /** A claim that keeps the pod from every node. */
  function claimTrouble(pod: Manifest): string | undefined {
    for (const v of pod["spec"].volumes ?? []) {
      const name = v.persistentVolumeClaim?.claimName;
      if (!name) continue;
      const claim = store.get("persistentvolumeclaim", pod.metadata.namespace, name);
      if (!claim) return `persistentvolumeclaim "${name}" not found`;
      if (claim.metadata["deletionTimestamp"])
        return `persistentvolumeclaim "${name}" is being deleted`;
      if (claim["status"]?.phase === "Lost")
        return `persistentvolumeclaim "${name}" bound to non-existent persistentvolume "${claim["spec"].volumeName}"`;
      if (claim["status"]?.phase !== "Bound")
        return "pod has unbound immediate PersistentVolumeClaims";
    }
    return undefined;
  }

  function fail(pod: Manifest, message: string, nominatedNodeName?: string): void {
    events.warning(pod, "FailedScheduling", message, SOURCE);
    const conditions = withCondition(
      pod["status"]?.conditions,
      { type: "PodScheduled", status: "False", reason: "Unschedulable", message },
      store.now,
    );
    store.status(pod, {
      ...pod["status"],
      conditions,
      ...(nominatedNodeName && { nominatedNodeName }),
    });
  }

  function place(pod: Manifest, all: Room[]): void {
    const count = all.length;
    const trouble = claimTrouble(pod);
    if (trouble) {
      const more = `. preemption: 0/${count} nodes are available: ${count} Preemption is not helpful for scheduling.`;
      fail(pod, `0/${count} nodes are available: ${trouble}${more}`);
      return;
    }
    if (count === 0) {
      fail(pod, "no nodes available to schedule pods");
      return;
    }
    const free: Room[] = [];
    const open: Room[] = [];
    const why = new Map<string, number>();
    let hopeless = 0;
    for (const room of all) {
      const reasons = refusals(pod, room, all);
      if (reasons.length === 0) free.push(room);
      if (reasons.some((r) => UNRESOLVABLE.test(r))) hopeless++;
      else open.push(room);
      for (const r of reasons) why.set(r, (why.get(r) ?? 0) + 1);
    }
    if (free.length === 0) {
      const list = [...why]
        .map(([r, n]) => `${n} ${r}`)
        .toSorted()
        .join(", ");
      const found = `0/${count} nodes are available: ${list}.`;
      let nominated: string | undefined = pod["status"]?.nominatedNodeName;
      const room = all.find((r) => r.node.metadata.name === nominated);
      const clearing = room?.pods.some((p) => p.metadata["deletionTimestamp"]);
      if (pod["spec"].preemptionPolicy === "Never") {
        fail(pod, `${found} preemption: not eligible due to preemptionPolicy=Never.`);
        return;
      }
      if (!clearing)
        nominated = preempt(core, pod, open, requests, (rest, others) =>
          refusals(pod, rest, others).every((r) => !r),
        );
      if (nominated) {
        // Held for it, so that nobody less important takes the place.
        const held = all.find((r) => r.node.metadata.name === nominated);
        if (held) take(held, pod);
        fail(pod, found, nominated);
        return;
      }
      const victims = [
        ...(hopeless ? [`${hopeless} Preemption is not helpful for scheduling`] : []),
        ...(count > hopeless
          ? [`${count - hopeless} No preemption victims found for incoming pod`]
          : []),
      ];
      fail(pod, `${found} preemption: 0/${count} nodes are available: ${victims.join(", ")}.`);
      return;
    }
    const room = best(pod, free, all);
    const nodeName = room.node.metadata.name;
    const conditions = [
      ...((pod["status"]?.conditions as Json[]) ?? []).filter((c) => c.type !== "PodScheduled"),
      {
        type: "PodScheduled",
        status: "True",
        lastProbeTime: null,
        lastTransitionTime: iso(store.now),
      },
    ];
    const placed = store.update({
      ...pod,
      spec: { ...pod["spec"], nodeName },
      status: { ...pod["status"], conditions },
    });
    take(room, placed);
    events.normal(
      placed,
      "Scheduled",
      `Successfully assigned ${keyOf(pod)} to ${nodeName}`,
      SOURCE,
    );
  }

  return {
    name: SOURCE.component,
    watch({ kind, object, old, type }, add) {
      if (kind.singular === "pod") {
        if (
          type === "ADDED" &&
          !object["spec"].nodeName &&
          object["spec"].schedulerName === "default-scheduler"
        ) {
          pending.add(keyOf(object));
          add(ALL);
        } else if (
          pending.size &&
          (type === "DELETED" || object["status"]?.phase !== old?.["status"]?.phase)
        )
          add(ALL);
      } else if (pending.size && /^(node|persistentvolumeclaim)$/.test(kind.singular)) add(ALL);
    },
    sync(_key, again) {
      const waiting = [...pending]
        .map((key) => store.at("pod", key))
        .filter((p): p is Manifest => p !== undefined)
        .toSorted((a, b) => b["spec"].priority - a["spec"].priority);
      const all = rooms();
      for (const pod of waiting)
        if (!pod["spec"].nodeName && !pod.metadata["deletionTimestamp"]) place(pod, all);
      for (const key of pending) {
        const pod = store.at("pod", key);
        if (!pod || pod["spec"].nodeName) pending.delete(key);
      }
      if (pending.size) again(RETRY);
    },
  };
}
