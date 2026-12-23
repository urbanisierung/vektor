/** What kube-state-metrics says about the objects. */
import type { Container, Manifest } from "../../api";
import { isTrue } from "../../store/conditions";
import type { Json } from "../../util/json";
import { quantity } from "../../util/quantity";
import { point, type Point } from "./exposition";

const PHASES = ["Pending", "Succeeded", "Failed", "Running", "Unknown"];
const CONDITIONS = ["Ready", "MemoryPressure", "DiskPressure", "PIDPressure"];

function pods(all: readonly Manifest[], out: Point[]): void {
  for (const pod of all) {
    const { namespace = "", name } = pod.metadata;
    const labels = { namespace, pod: name, uid: String(pod.metadata["uid"]) };
    const status: Json = pod["status"] ?? {};
    for (const phase of PHASES)
      out.push(
        point("kube_pod_status_phase", Number(status.phase === phase), { ...labels, phase }),
      );
    out.push(
      point("kube_pod_status_ready", Number(isTrue(pod, "Ready")), {
        ...labels,
        condition: "true",
      }),
    );
    for (const s of (status.containerStatuses ?? []) as Json[]) {
      const own = { ...labels, container: s.name };
      out.push(point("kube_pod_container_status_restarts_total", s.restartCount ?? 0, own));
      out.push(point("kube_pod_container_status_ready", Number(s.ready), own));
      const { waiting } = s.state ?? {};
      if (waiting)
        out.push(
          point("kube_pod_container_status_waiting_reason", 1, { ...own, reason: waiting.reason }),
        );
      const last = s.lastState?.terminated;
      if (last)
        out.push(
          point("kube_pod_container_status_last_terminated_reason", 1, {
            ...own,
            reason: last.reason,
          }),
        );
    }
  }
}

function workloads(c: Container, out: Point[]): void {
  for (const d of c.api.list("deployment")) {
    const labels = { namespace: d.metadata.namespace!, deployment: d.metadata.name };
    const status: Json = d["status"] ?? {};
    out.push(point("kube_deployment_spec_replicas", d["spec"].replicas ?? 1, labels));
    out.push(
      point("kube_deployment_status_replicas_available", status.availableReplicas ?? 0, labels),
    );
    out.push(point("kube_deployment_status_replicas_updated", status.updatedReplicas ?? 0, labels));
    out.push(point("kube_deployment_status_replicas_ready", status.readyReplicas ?? 0, labels));
  }
  for (const s of c.api.list("statefulset")) {
    const labels = { namespace: s.metadata.namespace!, statefulset: s.metadata.name };
    out.push(point("kube_statefulset_replicas", s["spec"].replicas ?? 1, labels));
    out.push(
      point("kube_statefulset_status_replicas_ready", s["status"]?.readyReplicas ?? 0, labels),
    );
  }
}

function nodes(c: Container, out: Point[]): void {
  for (const node of c.api.list("node")) {
    const name = node.metadata.name;
    out.push(point("kube_node_info", 1, { node: name }));
    out.push(
      point("kube_node_spec_unschedulable", Number(Boolean(node["spec"]?.unschedulable)), {
        node: name,
      }),
    );
    const conditions: Json[] = node["status"]?.conditions ?? [];
    for (const condition of CONDITIONS) {
      const is = conditions.find((x) => x.type === condition)?.status ?? "Unknown";
      for (const status of ["true", "false", "unknown"])
        out.push(
          point("kube_node_status_condition", Number(is.toLowerCase() === status), {
            node: name,
            condition,
            status,
          }),
        );
    }
  }
}

function claims(c: Container, out: Point[]): void {
  for (const claim of c.api.list("persistentvolumeclaim")) {
    const labels = {
      namespace: claim.metadata.namespace!,
      persistentvolumeclaim: claim.metadata.name,
    };
    const now = claim["status"]?.phase ?? "Pending";
    for (const phase of ["Lost", "Bound", "Pending"])
      out.push(
        point("kube_persistentvolumeclaim_status_phase", Number(now === phase), {
          ...labels,
          phase,
        }),
      );
    out.push(
      point(
        "kube_persistentvolumeclaim_resource_requests_storage_bytes",
        quantity(claim["spec"].resources?.requests?.storage),
        labels,
      ),
    );
  }
}

export function stateMetrics(c: Container): Point[] {
  const out: Point[] = [];
  const all = c.api.list("pod");
  pods(all, out);
  workloads(c, out);
  nodes(c, out);
  claims(c, out);
  return out;
}
