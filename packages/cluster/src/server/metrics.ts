/** `kubectl top`: metrics.k8s.io, for as long as a metrics-server is ready. */
import type { Manifest } from "../api";
import type { Kubelet } from "../kubelet/kubelet";
import { isTrue } from "../store/conditions";
import { parseLabels } from "../store/selectors";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { StatusError } from "./errors";

const PREFIX = "/apis/metrics.k8s.io/v1beta1/";

export const hasMetrics = (store: Store): boolean =>
  registered(store) !== undefined &&
  store
    .list("pod", "kube-system")
    .some((p) => p.metadata.labels?.["app"] === "metrics-server" && isTrue(p, "Ready"));

const amounts = (cpu: number, memory: number): Json => ({
  cpu: `${Math.round(cpu)}m`,
  memory: `${Math.round(memory * 1024)}Ki`,
});

export const registered = (store: Store): Manifest | undefined =>
  store.get("apiservice", "", "v1beta1.metrics.k8s.io");

/** For discovery: undefined without the APIService, "Stale" when nobody answers it. */
export const freshness = (store: Store): "Current" | "Stale" | undefined =>
  registered(store) && (hasMetrics(store) ? "Current" : "Stale");

/** Null for a path that is not here. */
export function metrics(
  store: Store,
  kubelet: Kubelet,
  path: string,
  query: URLSearchParams,
): Json | null {
  if (!path.startsWith(PREFIX)) return null;
  if (!hasMetrics(store))
    throw new StatusError(
      503,
      "ServiceUnavailable",
      "the server is currently unable to handle the request (get pods.metrics.k8s.io)",
    );
  const parts = path.slice(PREFIX.length).split("/");
  const namespace = parts[0] === "namespaces" ? parts.splice(0, 2)[1] : undefined;
  const [plural, name] = parts;
  const head = { timestamp: iso(store.now), window: "15s" };
  const labels = parseLabels(query.get("labelSelector") ?? "");
  const meta = (o: Manifest): Json => ({
    name: o.metadata.name,
    ...(namespace !== undefined || o.metadata.namespace ? { namespace: o.metadata.namespace } : {}),
    creationTimestamp: iso(store.now),
    ...(o.metadata.labels && { labels: o.metadata.labels }),
  });
  let items: Json[];
  // A node that does not report has no numbers, and neither have its pods.
  const silent = new Set(
    store
      .list("node")
      .filter((n) => !isTrue(n, "Ready"))
      .map((n) => n.metadata.name),
  );
  if (plural === "nodes")
    items = store
      .list("node")
      .filter((n) => !silent.has(n.metadata.name))
      .map((node) => {
        let [cpu, memory] = [120, 900];
        for (const pod of store.list("pod"))
          if (pod["spec"].nodeName === node.metadata.name)
            for (const u of kubelet.usage(pod)) {
              cpu += u.cpu;
              memory += u.memory;
            }
        return { metadata: meta(node), ...head, usage: amounts(cpu, memory) };
      });
  else
    items = store
      .list("pod", namespace)
      .filter((p) => p["status"]?.phase === "Running" && !silent.has(p["spec"].nodeName))
      .map((pod) => ({
        metadata: meta(pod),
        ...head,
        containers: kubelet
          .usage(pod)
          .map((u) => ({ name: u.name, usage: amounts(u.cpu, u.memory) })),
      }));
  items = items.filter((i) => (!name || i.metadata.name === name) && labels?.(i.metadata.labels));
  const kind = plural === "nodes" ? "NodeMetrics" : "PodMetrics";
  const apiVersion = "metrics.k8s.io/v1beta1";
  if (!name) return { kind: `${kind}List`, apiVersion, metadata: {}, items };
  if (!items[0])
    throw new StatusError(
      404,
      "NotFound",
      `${plural}.metrics.k8s.io "${namespace ? `${namespace}/` : ""}${name}" not found`,
    );
  return { kind, apiVersion, ...items[0] };
}
