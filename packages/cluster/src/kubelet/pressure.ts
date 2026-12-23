/** A node runs out of disk or memory, or a pod goes over its own limit: the kubelet evicts. */
import type { Manifest } from "../api";
import type { Recorder } from "../control/events";
import { condition, withCondition } from "../store/conditions";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import { iso } from "../util/time";
import { filled } from "./disk";
import type { Worker } from "./pod";

/** Seconds between two looks, and how long a node stays under pressure after the last bad one. */
export const EVERY = 10;
const CALM = 60;
const MIB = 2 ** 20;
const MEMORY_LEFT = 100 * MIB;
const DISK_LEFT = 0.1;
/** system-cluster-critical and above are not evicted. */
const CRITICAL = 2_000_000_000;

type Resource = "memory" | "ephemeral-storage";

const KINDS = [
  {
    resource: "memory",
    type: "MemoryPressure",
    bad: ["KubeletHasInsufficientMemory", "kubelet has insufficient memory available"],
    good: ["KubeletHasSufficientMemory", "kubelet has sufficient memory available"],
    events: ["NodeHasInsufficientMemory", "NodeHasSufficientMemory"],
  },
  {
    resource: "ephemeral-storage",
    type: "DiskPressure",
    bad: ["KubeletHasDiskPressure", "kubelet has disk pressure"],
    good: ["KubeletHasNoDiskPressure", "kubelet has no disk pressure"],
    events: ["NodeHasDiskPressure", "NodeHasNoDiskPressure"],
  },
] as const;

/** As a BinarySI quantity of the kubelet's statistics. */
const size = (bytes: number): string => {
  if (bytes === 0) return "0";
  for (const [unit, of] of [
    ["Gi", 2 ** 30],
    ["Mi", MIB],
  ] as const)
    if (bytes % of === 0) return `${bytes / of}${unit}`;
  return `${Math.ceil(bytes / 1024)}Ki`;
};

export class Pressure {
  private readonly store: Store;
  private readonly events: Recorder;
  private readonly workers: () => Iterable<Worker>;
  private readonly diskUsed: (node: string) => number;
  /** When a threshold was last crossed, per node and resource. */
  private readonly crossed = new Map<string, number>();

  constructor(
    store: Store,
    events: Recorder,
    workers: () => Iterable<Worker>,
    diskUsed: (node: string) => number,
  ) {
    this.store = store;
    this.events = events;
    this.workers = workers;
    this.diskUsed = diskUsed;
  }

  check(nodes: readonly string[]): void {
    const by = new Map<string, Worker[]>(nodes.map((n) => [n, []]));
    for (const w of this.workers())
      if (!/Succeeded|Failed/.test(w.pod["status"]?.phase)) by.get(w.pod["spec"].nodeName)?.push(w);
    for (const [name, pods] of by) {
      for (const w of pods) this.limits(w);
      for (const kind of KINDS) this.node(name, pods, kind);
    }
  }

  private node(name: string, pods: Worker[], kind: (typeof KINDS)[number]): void {
    const node = this.store.get("node", "", name);
    const status: Json = node?.["status"];
    if (!status?.conditions) return;
    const { resource, type } = kind;
    const id = `${name} ${resource}`;
    let threshold: number;
    let available: number;
    if (resource === "memory") {
      threshold = MEMORY_LEFT;
      let used = 0;
      for (const w of pods) used += this.usage(w, resource);
      available = quantity(status.allocatable?.memory) - used;
    } else {
      const capacity = quantity(status.capacity?.["ephemeral-storage"]) || 100 * 2 ** 30;
      threshold = capacity * DISK_LEFT;
      available = capacity - this.diskUsed(name);
    }
    const low = available < threshold;
    if (low) this.crossed.set(id, this.store.now);
    const under = condition(node, type)?.status === "True";
    const since = this.crossed.get(id);
    const now = low || (under && since !== undefined && this.store.now - since < CALM);
    if (now !== under) {
      const [reason, message] = now ? kind.bad : kind.good;
      const next = { type, status: now ? ("True" as const) : ("False" as const), reason, message };
      const conditions = withCondition(status.conditions, next, this.store.now).map((c) =>
        c.type === type ? { ...c, lastHeartbeatTime: iso(this.store.now) } : c,
      );
      this.store.status(node!, { ...status, conditions });
      const event = kind.events[now ? 0 : 1];
      this.events.normal(node!, event, `Node ${name} status is now: ${event}`, {
        component: "kubelet",
        host: name,
      });
    }
    if (!low) return;
    this.events.warning(node!, "EvictionThresholdMet", `Attempting to reclaim ${resource}`, {
      component: "kubelet",
      host: name,
    });
    const victim = this.ranked(pods, resource)[0];
    if (!victim) return;
    const shown = resource === "memory" ? "100Mi" : String(Math.round(threshold));
    let message = `The node was low on resource: ${resource}. Threshold quantity: ${shown}, available: ${size(Math.max(0, available))}. `;
    for (const c of victim.pod["spec"].containers) {
      const used = this.containerUsage(victim, c.name, resource);
      const request = c.resources?.requests?.[resource];
      if (used > quantity(request))
        message += `Container ${c.name} was using ${size(used)}, request is ${String(request ?? "0")}, has larger consumption of ${resource}. `;
    }
    pods.splice(pods.indexOf(victim), 1);
    victim.evict(message, true);
  }

  private containerUsage(w: Worker, container: string, resource: Resource): number {
    const slot = w.slots.find((s) => s.spec.name === container);
    if (!slot) return 0;
    if (resource === "memory") return Math.round((slot.process?.usage.memory ?? 0) * MIB);
    const logs = (slot.process?.output.bytes ?? 0) + (slot.previous?.bytes ?? 0);
    return logs + (slot.process ? filled(slot.process.root) : 0);
  }

  private usage(w: Worker, resource: Resource): number {
    let sum = 0;
    for (const s of w.slots) sum += this.containerUsage(w, s.spec.name, resource);
    for (const v of w.pod["spec"].volumes ?? [])
      if (v.emptyDir && (v.emptyDir.medium === "Memory") === (resource === "memory"))
        sum += w.volumeBytes(v.name);
    return sum;
  }

  /** Who goes first: over the request, then the lower priority, then the most over it. */
  private ranked(pods: readonly Worker[], resource: Resource): Worker[] {
    return pods
      .filter(
        ({ pod }) =>
          (pod["spec"].priority ?? 0) < CRITICAL &&
          !pod.metadata.annotations?.["kubernetes.io/config.mirror"] &&
          !pod.metadata["deletionTimestamp"],
      )
      .map((w) => {
        let request = 0;
        for (const c of w.pod["spec"].containers)
          request += quantity(c.resources?.requests?.[resource]);
        const over = this.usage(w, resource) - request;
        return { w, over, priority: w.pod["spec"].priority ?? 0 };
      })
      .toSorted(
        (a, b) =>
          Number(b.over > 0) - Number(a.over > 0) || a.priority - b.priority || b.over - a.over,
      )
      .map((r) => r.w);
  }

  /** emptyDir.sizeLimit, and the limits of ephemeral storage. */
  private limits(w: Worker): void {
    const spec: Json = w.pod["spec"];
    for (const v of spec.volumes ?? []) {
      const limit = v.emptyDir?.medium === "Memory" ? undefined : v.emptyDir?.sizeLimit;
      if (limit && w.volumeBytes(v.name) > quantity(limit)) {
        w.evict(`Usage of EmptyDir volume "${v.name}" exceeds the limit "${limit}". `);
        return;
      }
    }
    const limited: Manifest["spec"][] = spec.containers.filter(
      (c: Json) => c.resources?.limits?.["ephemeral-storage"],
    );
    if (!limited.length) return;
    let total = 0;
    for (const c of limited) total += quantity(c.resources.limits["ephemeral-storage"]);
    if (this.usage(w, "ephemeral-storage") > total) {
      w.evict(
        `Pod ephemeral local storage usage exceeds the total limit of containers ${size(total)}. `,
      );
      return;
    }
    for (const c of limited) {
      const limit = c.resources.limits["ephemeral-storage"];
      if (this.containerUsage(w, c.name, "ephemeral-storage") > quantity(limit)) {
        w.evict(`Container ${c.name} exceeded its local ephemeral storage limit "${limit}". `);
        return;
      }
    }
  }
}
