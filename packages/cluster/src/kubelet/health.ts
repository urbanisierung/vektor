/** Whether a node's machine, kubelet and container runtime work, and what the kubelet reports of it. */
import type { Manifest } from "../api";
import type { Recorder } from "../control/events";
import { withCondition } from "../store/conditions";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { HEALTHY, renew } from "./node";

/**
 * "fine": the kubelet does its work. "unmanaged": containers go on running, nobody looks after them.
 * "dead": nothing there answers.
 */
export type Mode = "fine" | "unmanaged" | "dead";

export const POWER = "hyperloaf.example/power";
const RUNTIME_DOWN = "container runtime is down";
export const LOST = "NodeStatusUnknown";

const stopped = (node: Manifest, unit: string): boolean =>
  node.metadata.annotations?.[`hyperloaf.example/${unit}`] === "stopped";
export const powerOff = (node: Manifest): boolean => node.metadata.annotations?.[POWER] === "off";
/** Whether the kubelet reports to the API server. */
export const posting = (node: Manifest): boolean => !powerOff(node) && !stopped(node, "kubelet");

/** A condition that came from one of the above, and goes when the cause does. */
const passing = (c: Json): boolean => c.reason === LOST || c.message === RUNTIME_DOWN;

export function modeOf(node: Manifest): Mode {
  if (powerOff(node)) return "dead";
  if (stopped(node, "kubelet") || stopped(node, "containerd")) return "unmanaged";
  const ready = node["status"]?.conditions?.find((c: Json) => c.type === "Ready");
  return ready && ready.status !== "True" && !passing(ready) ? "dead" : "fine";
}

/** `Kubernetes events` about a node. */
export const nodeEvent = (
  events: Recorder,
  node: Manifest,
  type: "normal" | "warning",
  status: string,
  component: string,
): void =>
  events[type](node, status, `Node ${node.metadata.name} status is now: ${status}`, {
    component,
    host: node.metadata.name,
  });

/** What a kubelet that can post says after something changed. */
export function report(store: Store, events: Recorder, name: string): void {
  const node = store.get("node", "", name);
  if (!node || !posting(node)) return;
  const before: Json[] = node["status"]?.conditions ?? [];
  const down = stopped(node, "containerd");
  const ready = before.find((c) => c.type === "Ready");
  if (down ? ready?.message === RUNTIME_DOWN : !before.some(passing)) return;
  let conditions = before;
  for (const [type, status, reason, message] of HEALTHY) {
    const old = before.find((c) => c.type === type);
    const broken = down && type === "Ready";
    if (!broken && !(old && passing(old))) continue;
    conditions = withCondition(
      conditions,
      broken
        ? { type, status: "False", reason: "KubeletNotReady", message: RUNTIME_DOWN }
        : { type, status, reason, message },
      store.now,
    );
  }
  store.status(node, {
    ...node["status"],
    conditions: conditions.map((c) => ({ ...c, lastHeartbeatTime: iso(store.now) })),
  });
  renew(store, name);
  const after = store.get("node", "", name)!;
  nodeEvent(events, after, "normal", down ? "NodeNotReady" : "NodeReady", "kubelet");
}
