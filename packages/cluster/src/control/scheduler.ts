import type { Manifest } from "../api";
import { withCondition } from "../store/conditions";
import { fits, selected, untolerated } from "../store/nodes";
import { matches } from "../store/selectors";
import { controllerOf, keyOf } from "../store/store";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import { iso } from "../util/time";
import type { Controller, Core } from "./loop";

const SOURCE = { component: "default-scheduler" };
/** One key for all: any change may make room for any pod. */
const ALL = "pending";
const RETRY = 60;

interface Room {
  node: Manifest;
  pods: Manifest[];
  used: Record<string, number>;
}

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

/** Required rules between pods. Undefined when the node is fine. */
function neighbours(pod: Manifest, room: Room, all: Room[]): string | undefined {
  const { affinity } = pod["spec"];
  const near = (term: Json): boolean => {
    const zone = room.node.metadata.labels?.[term.topologyKey];
    return all.some(
      (r) =>
        r.node.metadata.labels?.[term.topologyKey] === zone &&
        r.pods.some(
          (p) =>
            (term.namespaces ?? [pod.metadata.namespace]).includes(p.metadata.namespace) &&
            matches(term.labelSelector, p.metadata.labels),
        ),
    );
  };
  const rule = "requiredDuringSchedulingIgnoredDuringExecution";
  if (affinity?.podAntiAffinity?.[rule]?.some(near))
    return "node(s) didn't match pod anti-affinity rules";
  if (affinity?.podAffinity?.[rule]?.some((t: Json) => !near(t)))
    return "node(s) didn't match pod affinity rules";
  return undefined;
}

/** The emptiest node, one without a pod of the same owner if possible. */
function best(pod: Manifest, free: Room[]): Room {
  const owner = controllerOf(pod)?.uid;
  const score = ({ node, used, pods }: Room): number => {
    const part = (name: string): number =>
      (used[name] ?? 0) / quantity(node["status"].allocatable[name]);
    const same = owner ? pods.filter((p) => controllerOf(p)?.uid === owner).length : 0;
    return same + (part("cpu") + part("memory")) / 2;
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
  const why = neighbours(pod, room, all);
  return why ? [why] : [];
}

export function scheduler({ store, events }: Core): Controller {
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

  function fail(pod: Manifest, message: string): void {
    events.warning(pod, "FailedScheduling", message, SOURCE);
    const conditions = withCondition(
      pod["status"]?.conditions,
      { type: "PodScheduled", status: "False", reason: "Unschedulable", message },
      store.now,
    );
    store.status(pod, { ...pod["status"], conditions });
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
    const why = new Map<string, number>();
    let hopeless = 0;
    for (const room of all) {
      const reasons = refusals(pod, room, all);
      if (reasons.length === 0) free.push(room);
      if (reasons.some((r) => r.startsWith("node(s)"))) hopeless++;
      for (const r of reasons) why.set(r, (why.get(r) ?? 0) + 1);
    }
    if (free.length === 0) {
      const list = [...why]
        .map(([r, n]) => `${n} ${r}`)
        .toSorted()
        .join(", ");
      const victims = [
        ...(hopeless ? [`${hopeless} Preemption is not helpful for scheduling`] : []),
        ...(count > hopeless
          ? [`${count - hopeless} No preemption victims found for incoming pod`]
          : []),
      ];
      fail(
        pod,
        `0/${count} nodes are available: ${list}. preemption: 0/${count} nodes are available: ${victims.join(", ")}.`,
      );
      return;
    }
    const room = best(pod, free);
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
