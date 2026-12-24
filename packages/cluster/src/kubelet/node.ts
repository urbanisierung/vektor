import type { Manifest } from "../api";
import { nodeAddress } from "../network/addresses";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { hash } from "../util/random";
import { iso } from "../util/time";
import type { Host } from "./host";

/** Seconds between two signs of life. */
export const RENEW = 10;

/** The Lease of a node: `kubectl describe node` shows when its kubelet was last heard. */
export function renew(store: Store, name: string): void {
  store.update({
    apiVersion: "coordination.k8s.io/v1",
    kind: "Lease",
    metadata: { name, namespace: "kube-node-lease" },
    spec: {
      holderIdentity: name,
      leaseDurationSeconds: 40,
      renewTime: iso(store.now).replace("Z", ".000000Z"),
    },
  });
}

/** Every five minutes the kubelet tells how the node is, even when nothing has changed. */
export const BEAT = 300;
export function beat(store: Store, name: string): void {
  const node = store.get("node", "", name)!;
  const lastHeartbeatTime = iso(store.now);
  const conditions = node["status"].conditions.map((c: Json) => ({ ...c, lastHeartbeatTime }));
  store.status(node, { ...node["status"], conditions });
}

export const HEALTHY = [
  [
    "MemoryPressure",
    "False",
    "KubeletHasSufficientMemory",
    "kubelet has sufficient memory available",
  ],
  ["DiskPressure", "False", "KubeletHasNoDiskPressure", "kubelet has no disk pressure"],
  ["PIDPressure", "False", "KubeletHasSufficientPID", "kubelet has sufficient PID available"],
  ["Ready", "True", "KubeletReady", "kubelet is posting ready status"],
] as const;

/** The Node that a kubelet makes of its machine when there is none. */
export const join = (host: Host): Manifest => ({
  apiVersion: "v1",
  kind: "Node",
  metadata: {
    name: host.name,
    labels: {
      "beta.kubernetes.io/arch": "amd64",
      "beta.kubernetes.io/os": "linux",
      "kubernetes.io/arch": "amd64",
      "kubernetes.io/hostname": host.name,
      "kubernetes.io/os": "linux",
    },
    annotations: {
      "volumes.kubernetes.io/controller-managed-attach-detach": "true",
      ...host.marks,
    },
  },
  spec: {},
  status: { capacity: host.capacity, allocatable: host.capacity },
});

/** What a kubelet reports when it joins. What the manifest says already stays: a sick node is made that way. */
export function register(store: Store, node: Manifest, index: number): void {
  const status: Json = node["status"] ?? {};
  if (status.nodeInfo && status.conditions && status.addresses) return;
  const time = iso(store.now);
  const since = store.past.old(node, store.now) ? node.metadata["creationTimestamp"] : time;
  const id = hash(node.metadata.name).toString(16);
  store.status(node, {
    ...status,
    conditions: HEALTHY.map(
      ([type, value, reason, message]) =>
        status.conditions?.find((c: Json) => c.type === type) ?? {
          type,
          status: value,
          lastHeartbeatTime: time,
          lastTransitionTime: since,
          reason,
          message,
        },
    ),
    addresses: status.addresses ?? [
      { type: "InternalIP", address: nodeAddress(index) },
      { type: "Hostname", address: node.metadata.name },
    ],
    daemonEndpoints: { kubeletEndpoint: { Port: 10250 } },
    nodeInfo: status.nodeInfo ?? {
      machineID: id.repeat(4),
      systemUUID: `${id}-0000-4000-8000-${id}0000`,
      bootID: `${id}-b007-4000-8000-${id}0000`,
      kernelVersion: "6.18.4-talos",
      osImage: "Talos (v1.13.2)",
      containerRuntimeVersion: "containerd://2.2.1",
      kubeletVersion: "v1.38.0",
      kubeProxyVersion: "",
      operatingSystem: "linux",
      architecture: "amd64",
    },
  });
  if (!node["spec"].podCIDR) {
    const fresh = store.get("node", "", node.metadata.name)!;
    const podCIDR = `10.244.${index}.0/24`;
    store.update({ ...fresh, spec: { ...fresh["spec"], podCIDR, podCIDRs: [podCIDR] } });
  }
}
