import type { Manifest } from "../api";
import type { Json } from "../util/json";
import { age, human, seconds } from "../util/time";
import { AGE, type Column, col, int, labels, NAME, SELECTOR, TEMPLATE, wide } from "./column";

const isSidecar = (c: Json): boolean => c.restartPolicy === "Always";

/** What STATUS shows: `printPod` of Kubernetes. */
export function podStatus(pod: Manifest): string {
  const { spec, status = {} } = pod;
  let reason: string = status.reason ?? status.phase ?? "Unknown";
  const inits: Json[] = spec.initContainers ?? [];
  let initializing = false;
  for (const [i, s] of (status.initContainerStatuses ?? []).entries()) {
    const t = s.state?.terminated;
    if (t?.exitCode === 0 || (isSidecar(inits[i] ?? {}) && s.started)) continue;
    const waiting = s.state?.waiting?.reason;
    if (t) reason = t.reason ? `Init:${t.reason}` : `Init:ExitCode:${t.exitCode}`;
    else if (waiting && waiting !== "PodInitializing") reason = `Init:${waiting}`;
    else reason = `Init:${i}/${inits.length}`;
    initializing = true;
    break;
  }
  if (!initializing) {
    let running = false;
    for (const s of (status.containerStatuses ?? []).toReversed()) {
      const { waiting, terminated } = s.state ?? {};
      if (waiting?.reason) reason = waiting.reason;
      else if (terminated) reason = terminated.reason ?? `ExitCode:${terminated.exitCode}`;
      else if (s.ready && s.state?.running) running = true;
    }
    if (reason === "Completed" && running)
      reason = (status.conditions ?? []).some(
        (c: Json) => c.type === "Ready" && c.status === "True",
      )
        ? "Running"
        : "NotReady";
  }
  if (pod.metadata["deletionTimestamp"])
    reason = status.reason === "NodeLost" ? "Unknown" : "Terminating";
  return reason;
}

function restarts(pod: Manifest, now: number): string {
  const all: Json[] = pod["status"]?.containerStatuses ?? [];
  const count = all.reduce((sum, s) => sum + s.restartCount, 0);
  const last = all
    .map((s) => s.lastState?.terminated?.finishedAt)
    .filter(Boolean)
    .toSorted()
    .at(-1);
  return count && last ? `${count} (${age(last, now)} ago)` : String(count);
}

export const POD: Column[] = [
  NAME,
  col("Ready", ({ spec, status }) => {
    const sidecars = (spec.initContainers ?? []).filter(isSidecar).length;
    const ready = [
      ...(status?.containerStatuses ?? []),
      ...(status?.initContainerStatuses ?? []).filter((s: Json) =>
        isSidecar((spec.initContainers ?? []).find((c: Json) => c.name === s.name) ?? {}),
      ),
    ].filter((s: Json) => s.ready).length;
    return `${ready}/${spec.containers.length + sidecars}`;
  }),
  col("Status", podStatus),
  col("Restarts", restarts),
  AGE,
  wide("IP", (o) => o["status"]?.podIP ?? "<none>"),
  wide("Node", (o) => o["spec"].nodeName ?? "<none>"),
  wide("Nominated Node", (o) => o["status"]?.nominatedNodeName ?? "<none>"),
  wide("Readiness Gates", () => "<none>"),
];

export const DEPLOYMENT: Column[] = [
  NAME,
  col("Ready", (o) => `${o["status"]?.readyReplicas ?? 0}/${o["spec"].replicas}`),
  int("Up-to-date", (o) => o["status"]?.updatedReplicas ?? 0),
  int("Available", (o) => o["status"]?.availableReplicas ?? 0),
  AGE,
  ...TEMPLATE,
  SELECTOR,
];

export const REPLICASET: Column[] = [
  NAME,
  int("Desired", (o) => o["spec"].replicas),
  int("Current", (o) => o["status"]?.replicas ?? 0),
  int("Ready", (o) => o["status"]?.readyReplicas ?? 0),
  AGE,
  ...TEMPLATE,
  SELECTOR,
];

export const STATEFULSET: Column[] = [
  NAME,
  col("Ready", (o) => `${o["status"]?.readyReplicas ?? 0}/${o["spec"].replicas}`),
  AGE,
  ...TEMPLATE,
];

export const DAEMONSET: Column[] = [
  NAME,
  int("Desired", (o) => o["status"]?.desiredNumberScheduled ?? 0),
  int("Current", (o) => o["status"]?.currentNumberScheduled ?? 0),
  int("Ready", (o) => o["status"]?.numberReady ?? 0),
  int("Up-to-date", (o) => o["status"]?.updatedNumberScheduled ?? 0),
  int("Available", (o) => o["status"]?.numberAvailable ?? 0),
  col("Node Selector", (o) => labels(o["spec"].template.spec.nodeSelector)),
  AGE,
  ...TEMPLATE,
  SELECTOR,
];

const jobCondition = (o: Manifest, type: string): boolean =>
  (o["status"]?.conditions ?? []).some((c: Json) => c.type === type && c.status === "True");

export const JOB: Column[] = [
  NAME,
  col("Status", (o) => {
    if (jobCondition(o, "Complete")) return "Complete";
    if (jobCondition(o, "Failed")) return "Failed";
    if (o.metadata["deletionTimestamp"]) return "Terminating";
    if (jobCondition(o, "Suspended")) return "Suspended";
    return "Running";
  }),
  col("Completions", (o) => `${o["status"]?.succeeded ?? 0}/${o["spec"].completions ?? 1}`),
  col("Duration", (o, now) => {
    const { startTime, completionTime } = o["status"] ?? {};
    if (!startTime) return "";
    return human((completionTime ? seconds(completionTime) : now) - seconds(startTime));
  }),
  AGE,
  ...TEMPLATE,
  SELECTOR,
];

export const CRONJOB: Column[] = [
  NAME,
  col("Schedule", (o) => o["spec"].schedule),
  col("Timezone", (o) => o["spec"].timeZone ?? "<none>"),
  col("Suspend", (o) => (o["spec"].suspend ? "True" : "False")),
  int("Active", (o) => o["status"]?.active?.length ?? 0),
  col("Last Schedule", (o, now) =>
    o["status"]?.lastScheduleTime ? age(o["status"].lastScheduleTime, now) : "<none>",
  ),
  AGE,
  ...TEMPLATE,
  wide("Selector", () => "<none>"),
];

const metricText = (metric: Json, current: Json | undefined): string => {
  const { name, target } = metric.resource ?? {};
  const percent = target?.averageUtilization;
  const now = percent === undefined ? current?.averageValue : current?.averageUtilization;
  const unit = percent === undefined ? "" : "%";
  return `${name}: ${now === undefined ? "<unknown>" : `${now}${unit}`}/${percent === undefined ? target?.averageValue : `${percent}%`}`;
};

export const HPA: Column[] = [
  NAME,
  col("Reference", (o) => `${o["spec"].scaleTargetRef.kind}/${o["spec"].scaleTargetRef.name}`),
  col("Targets", (o) =>
    (o["spec"].metrics ?? [])
      .map((m: Json) =>
        metricText(
          m,
          o["status"]?.currentMetrics?.find((c: Json) => c.resource?.name === m.resource?.name)
            ?.resource.current,
        ),
      )
      .join(", "),
  ),
  col("MinPods", (o) => String(o["spec"].minReplicas ?? 1)),
  int("MaxPods", (o) => o["spec"].maxReplicas),
  int("Replicas", (o) => o["status"]?.currentReplicas ?? 0),
  AGE,
];

export const PDB: Column[] = [
  NAME,
  col("Min Available", (o) => String(o["spec"].minAvailable ?? "N/A")),
  col("Max Unavailable", (o) => String(o["spec"].maxUnavailable ?? "N/A")),
  int("Allowed Disruptions", (o) => o["status"]?.disruptionsAllowed ?? 0),
  AGE,
];

export const REVISION: Column[] = [
  NAME,
  col("Controller", (o) => {
    const owner = (o.metadata["ownerReferences"] as Json[] | undefined)?.find((r) => r.controller);
    return owner ? `${owner.kind.toLowerCase()}.apps/${owner.name}` : "<none>";
  }),
  int("Revision", (o) => o["revision"]),
  AGE,
];
