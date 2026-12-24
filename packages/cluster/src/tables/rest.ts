/** Columns of everything that is not a workload. */
import type { Manifest } from "../api";
import type { Json } from "../util/json";
import { age } from "../util/time";
import { AGE, type Column, col, CREATED, int, labels, NAME, selector, wide } from "./column";

const size = (o: Json): number => Object.keys(o ?? {}).length;
const some = (list: string[], max: number): string =>
  list.length === 0
    ? "<none>"
    : list.length > max
      ? `${list.slice(0, max).join(",")} + ${list.length - max} more...`
      : list.join(",");

export const PLAIN: Column[] = [NAME, AGE];
export const CREATED_AT: Column[] = [NAME, CREATED];

export const CONFIGMAP: Column[] = [
  NAME,
  int("Data", (o) => size(o["data"]) + size(o["binaryData"])),
  AGE,
];
export const SECRET: Column[] = [
  NAME,
  col("Type", (o) => o["type"]),
  int("Data", (o) => size(o["data"])),
  AGE,
];
export const SERVICEACCOUNT: Column[] = [
  NAME,
  int("Secrets", (o) => o["secrets"]?.length ?? 0),
  AGE,
];
export const NAMESPACE: Column[] = [
  NAME,
  col("Status", (o) => o["status"]?.phase ?? "Active"),
  AGE,
];

export const NODE: Column[] = [
  NAME,
  col("Status", (o) => {
    const ready = (o["status"]?.conditions ?? []).find((c: Json) => c.type === "Ready");
    const text = !ready ? "Unknown" : ready.status === "True" ? "Ready" : "NotReady";
    return o["spec"]?.unschedulable ? `${text},SchedulingDisabled` : text;
  }),
  col("Roles", (o) => {
    const prefix = "node-role.kubernetes.io/";
    const roles = Object.keys(o.metadata.labels ?? {}).filter((l) => l.startsWith(prefix));
    return roles.map((l) => l.slice(prefix.length)).join(",") || "<none>";
  }),
  AGE,
  col("Version", (o) => o["status"]?.nodeInfo?.kubeletVersion ?? ""),
  wide("Internal-IP", (o) => address(o, "InternalIP")),
  wide("External-IP", (o) => address(o, "ExternalIP")),
  wide("OS-Image", (o) => o["status"]?.nodeInfo?.osImage ?? "<unknown>"),
  wide("Kernel-Version", (o) => o["status"]?.nodeInfo?.kernelVersion ?? "<unknown>"),
  wide("Container-Runtime", (o) => o["status"]?.nodeInfo?.containerRuntimeVersion ?? "<unknown>"),
];
const address = (o: Manifest, type: string): string =>
  (o["status"]?.addresses ?? []).find((a: Json) => a.type === type)?.address ?? "<none>";

const lb = (o: Manifest): string[] =>
  (o["status"]?.loadBalancer?.ingress ?? []).map((i: Json) => i.ip ?? i.hostname);

export const SERVICE: Column[] = [
  NAME,
  col("Type", (o) => o["spec"].type),
  col("Cluster-IP", (o) => o["spec"].clusterIP || "<none>"),
  col("External-IP", (o) => {
    const { type, externalName, externalIPs } = o["spec"];
    if (type === "ExternalName") return externalName;
    const all = [...lb(o), ...(externalIPs ?? [])];
    return all.join(",") || (type === "LoadBalancer" ? "<pending>" : "<none>");
  }),
  col(
    "Port(s)",
    (o) =>
      (o["spec"].ports ?? [])
        .map((p: Json) => `${p.port}${p.nodePort ? `:${p.nodePort}` : ""}/${p.protocol}`)
        .join(",") || "<none>",
  ),
  AGE,
  wide("Selector", (o) => labels(o["spec"].selector)),
];

export const INGRESS: Column[] = [
  NAME,
  col("Class", (o) => o["spec"].ingressClassName ?? "<none>"),
  col("Hosts", (o) => {
    const hosts = (o["spec"].rules ?? []).map((r: Json) => r.host).filter(Boolean);
    return hosts.length ? some(hosts, 3) : "*";
  }),
  col("Address", (o) => lb(o).join(",")),
  col("Ports", (o) => (o["spec"].tls?.length ? "80, 443" : "80")),
  AGE,
];
export const INGRESSCLASS: Column[] = [
  NAME,
  col("Controller", (o) => o["spec"].controller),
  col("Parameters", () => "<none>"),
  AGE,
];
export const NETWORKPOLICY: Column[] = [
  NAME,
  col("Pod-Selector", (o) => selector(o["spec"].podSelector)),
  AGE,
];

export const ENDPOINTS: Column[] = [
  NAME,
  col("Endpoints", (o) =>
    some(
      (o["subsets"] ?? []).flatMap((s: Json) =>
        (s.ports ?? []).flatMap((p: Json) =>
          (s.addresses ?? []).map((a: Json) => `${a.ip}:${p.port}`),
        ),
      ),
      3,
    ),
  ),
  AGE,
];
export const ENDPOINTSLICE: Column[] = [
  NAME,
  col("AddressType", (o) => o["addressType"]),
  col("Ports", (o) =>
    some(
      (o["ports"] ?? []).map((p: Json) => String(p.port)),
      3,
    ),
  ),
  col("Endpoints", (o) =>
    some(
      (o["endpoints"] ?? []).flatMap((e: Json) => e.addresses),
      3,
    ),
  ),
  AGE,
];

const MODES: Record<string, string> = {
  ReadWriteOnce: "RWO",
  ReadOnlyMany: "ROX",
  ReadWriteMany: "RWX",
  ReadWriteOncePod: "RWOP",
};
const modes = (list: string[] | undefined): string => (list ?? []).map((m) => MODES[m]).join(",");
const deleting = (o: Manifest): string =>
  o.metadata["deletionTimestamp"] ? "Terminating" : (o["status"]?.phase ?? "Pending");

export const PV: Column[] = [
  NAME,
  col("Capacity", (o) => o["spec"].capacity?.storage ?? ""),
  col("Access Modes", (o) => modes(o["spec"].accessModes)),
  col("Reclaim Policy", (o) => o["spec"].persistentVolumeReclaimPolicy),
  col("Status", deleting),
  col("Claim", (o) =>
    o["spec"].claimRef ? `${o["spec"].claimRef.namespace}/${o["spec"].claimRef.name}` : "",
  ),
  col("StorageClass", (o) => o["spec"].storageClassName ?? ""),
  col("VolumeAttributesClass", () => "<unset>"),
  col("Reason", (o) => o["status"]?.reason ?? ""),
  AGE,
  wide("VolumeMode", (o) => o["spec"].volumeMode ?? "Filesystem"),
];
export const PVC: Column[] = [
  NAME,
  col("Status", deleting),
  col("Volume", (o) => o["spec"].volumeName ?? ""),
  col("Capacity", (o) => o["status"]?.capacity?.storage ?? ""),
  col("Access Modes", (o) => modes(o["status"]?.accessModes)),
  col("StorageClass", (o) => o["spec"].storageClassName ?? ""),
  col("VolumeAttributesClass", () => "<unset>"),
  AGE,
  wide("VolumeMode", (o) => o["spec"].volumeMode ?? "Filesystem"),
];
export const DEFAULT_CLASS = "storageclass.kubernetes.io/is-default-class";
export const STORAGECLASS: Column[] = [
  col("Name", (o) =>
    o.metadata.annotations?.[DEFAULT_CLASS] === "true"
      ? `${o.metadata.name} (default)`
      : o.metadata.name,
  ),
  col("Provisioner", (o) => o["provisioner"]),
  col("ReclaimPolicy", (o) => o["reclaimPolicy"] ?? "Delete"),
  col("VolumeBindingMode", (o) => o["volumeBindingMode"] ?? "Immediate"),
  col("AllowVolumeExpansion", (o) => String(o["allowVolumeExpansion"] ?? false)),
  AGE,
];

const source = (o: Manifest): string =>
  [o["source"]?.component, o["source"]?.host].filter(Boolean).join(", ");
export const EVENT: Column[] = [
  col("Last Seen", (o, now) => {
    const last = age(o["lastTimestamp"] ?? o["eventTime"], now);
    return o["count"] > 1 ? `${last} (x${o["count"]} over ${age(o["firstTimestamp"], now)})` : last;
  }),
  col("Type", (o) => o["type"]),
  col("Reason", (o) => o["reason"]),
  col("Object", (o) => `${o["involvedObject"].kind.toLowerCase()}/${o["involvedObject"].name}`),
  wide("Subobject", (o) => o["involvedObject"].fieldPath ?? ""),
  wide("Source", source),
  col("Message", (o) => o["message"].trim()),
  wide("First Seen", (o, now) => age(o["firstTimestamp"] ?? o["eventTime"], now)),
  { ...int("Count", (o) => o["count"] ?? 1), priority: 1 },
  { ...NAME, priority: 1 },
];

const resources = (o: Manifest, prefix: RegExp): string =>
  Object.entries((o["status"]?.hard ?? o["spec"].hard) as Record<string, string>)
    .filter(([k]) => prefix.test(k))
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${k}: ${o["status"]?.used?.[k] ?? 0}/${v}`)
    .join(", ");
export const QUOTA: Column[] = [
  NAME,
  col("Request", (o) => resources(o, /^(?!limits\.)/)),
  col("Limit", (o) => resources(o, /^limits\./)),
  AGE,
];

const subjects = (o: Manifest, kind: string): string =>
  (o["subjects"] ?? [])
    .filter((s: Json) => s.kind === kind)
    .map((s: Json) => (s.namespace ? `${s.namespace}/${s.name}` : s.name))
    .join(", ");
export const BINDING: Column[] = [
  NAME,
  col("Role", (o) => `${o["roleRef"].kind}/${o["roleRef"].name}`),
  AGE,
  wide("Users", (o) => subjects(o, "User")),
  wide("Groups", (o) => subjects(o, "Group")),
  wide("ServiceAccounts", (o) => subjects(o, "ServiceAccount")),
];

export const PRIORITYCLASS: Column[] = [
  NAME,
  int("Value", (o) => o["value"]),
  col("Global-Default", (o) => String(o["globalDefault"] ?? false)),
  AGE,
  col("PreemptionPolicy", (o) => o["preemptionPolicy"] ?? "PreemptLowerPriority"),
];
export const WEBHOOK: Column[] = [NAME, int("Webhooks", (o) => o["webhooks"]?.length ?? 0), AGE];
export const LEASE: Column[] = [NAME, col("Holder", (o) => o["spec"]?.holderIdentity ?? ""), AGE];
const healthy = (field: string): ((o: Manifest) => string) => {
  const words: Record<string, string> = { True: "Healthy", False: "Unhealthy" };
  return (o) => {
    const [c] = o["conditions"] as Json[];
    return field === "status" ? words[c.status]! : (c[field] ?? "");
  };
};
export const COMPONENTSTATUS: Column[] = [
  NAME,
  col("Status", healthy("status")),
  col("Message", healthy("message")),
  col("Error", healthy("error")),
];
export const APISERVICE: Column[] = [
  NAME,
  col("Service", (o) =>
    o["spec"].service ? `${o["spec"].service.namespace}/${o["spec"].service.name}` : "Local",
  ),
  col("Available", (o) => {
    const c = (o["status"]?.conditions ?? []).find((x: Json) => x.type === "Available");
    return !c ? "Unknown" : c.status === "True" ? "True" : `False (${c.reason})`;
  }),
  AGE,
];
