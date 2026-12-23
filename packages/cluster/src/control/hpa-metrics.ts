/** What one metric of an autoscaler asks for, computed as the replica calculator does it. */
import type { Manifest } from "../api";
import { hasMetrics } from "../server/metrics";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import type { Core } from "./loop";
import { isReady } from "./pods";

const TOLERANCE = 0.1;
const MIB = 2 ** 20;

export interface Proposal {
  replicas: number;
  /** "cpu resource utilization (percentage of request)". */
  metric: string;
  status: Json;
}

/** Why `metrics.k8s.io` does not answer, or undefined. */
function outage({ store }: Core): string | undefined {
  if (hasMetrics(store)) return undefined;
  const installed = store.get("deployment", "kube-system", "metrics-server");
  return installed
    ? "the server is currently unable to handle the request (get pods.metrics.k8s.io)"
    : "the server could not find the requested resource (get pods.metrics.k8s.io)";
}

const sum = (values: Iterable<number>): number => [...values].reduce((a, b) => a + b, 0);

const close = (ratio: number): boolean => Math.abs(ratio - 1) <= TOLERANCE;

/** Millicores or bytes. */
function usageOf(core: Core, pod: Manifest, resource: string): number | undefined {
  if (pod["status"]?.phase !== "Running") return undefined;
  const containers = core.usage(pod);
  if (containers.length === 0) return undefined;
  return sum(
    containers.map((c) =>
      resource === "cpu" ? Math.round(c.cpu) : Math.round(c.memory * 1024) * (MIB / 1024),
    ),
  );
}

function requestOf(pod: Manifest, resource: string): number {
  let total = 0;
  for (const c of pod["spec"].containers) {
    const request = c.resources?.requests?.[resource];
    if (request === undefined)
      throw new Error(
        `missing request for ${resource} in container ${c.name} of Pod ${pod.metadata.name}`,
      );
    total += quantity(request) * (resource === "cpu" ? 1000 : 1);
  }
  return total;
}

/** Throws with the words of the controller. */
export function propose(
  core: Core,
  metric: Json,
  pods: readonly Manifest[],
  current: number,
): Proposal {
  const { name, target } = metric.resource;
  const percent: number | undefined =
    target.type === "Utilization" ? target.averageUtilization : undefined;
  const fail = (why: string): Error =>
    new Error(`failed to get ${name} ${percent === undefined ? "usage" : "utilization"}: ${why}`);
  const why = outage(core);
  if (why)
    throw fail(
      `unable to get metrics for resource ${name}: unable to fetch metrics from resource metrics API: ${why}`,
    );
  if (pods.length === 0) throw fail("no pods returned by selector while calculating replica count");
  const measured = new Map<string, number>();
  const unready: Manifest[] = [];
  const missing: Manifest[] = [];
  for (const pod of pods) {
    if (pod.metadata["deletionTimestamp"] || pod["status"]?.phase === "Failed") continue;
    const usage = usageOf(core, pod, name);
    if (pod["status"]?.phase === "Pending" || (name === "cpu" && !isReady(pod))) unready.push(pod);
    else if (usage === undefined) missing.push(pod);
    else measured.set(pod.metadata.name, usage);
  }
  if (measured.size === 0)
    throw fail("did not receive metrics for targeted pods (pods might be unready)");
  let requests: Map<string, number>;
  try {
    requests = new Map(
      percent === undefined ? [] : pods.map((p) => [p.metadata.name, requestOf(p, name)]),
    );
  } catch (error) {
    throw fail((error as Error).message);
  }
  const average = Math.floor(sum(measured.values()) / measured.size);
  const utilization = (of: Map<string, number>): number =>
    Math.floor((sum(of.values()) * 100) / sum([...of.keys()].map((pod) => requests.get(pod)!)));
  const ratioOf = (of: Map<string, number>): number =>
    percent === undefined
      ? sum(of.values()) / of.size / (quantity(target.averageValue) * (name === "cpu" ? 1000 : 1))
      : utilization(of) / percent;

  const ratio = ratioOf(measured);
  const now = {
    ...(percent !== undefined && { averageUtilization: utilization(measured) }),
    averageValue: name === "cpu" ? `${average}m` : String(average),
  };
  const result = (replicas: number): Proposal => ({
    replicas,
    metric:
      percent === undefined
        ? `${name} resource`
        : `${name} resource utilization (percentage of request)`,
    status: { type: "Resource", resource: { name, current: now } },
  });
  const scaleUpWithUnready = unready.length > 0 && ratio > 1;
  if (!scaleUpWithUnready && missing.length === 0)
    return result(close(ratio) ? current : Math.ceil(ratio * measured.size));
  // Pods without numbers count against the change: full when going down, idle when going up.
  const all = new Map(measured);
  const fill = (list: Manifest[], full: boolean): void => {
    for (const p of list)
      all.set(
        p.metadata.name,
        full ? (requests.get(p.metadata.name) ?? quantity(target.averageValue)) : 0,
      );
  };
  fill(missing, ratio < 1);
  if (scaleUpWithUnready) fill(unready, false);
  const next = ratioOf(all);
  if (close(next) || (ratio < 1 && next > 1) || (ratio > 1 && next < 1)) return result(current);
  const replicas = Math.ceil(next * all.size);
  if ((next < 1 && replicas > current) || (next > 1 && replicas < current)) return result(current);
  return result(replicas);
}
