/** cAdvisor, the kubelet's volume stats and node-exporter. */
import type { Container, Manifest } from "../../api";
import type { Telemetry } from "../../kubelet/observe";
import { quantity } from "../../util/quantity";
import { point, type Point } from "./exposition";

const MIB = 2 ** 20;
const GIB = 2 ** 30;

/** Seconds of processor time so far, per container: they rise between scrapes. */
type Counters = Map<string, number>;

export function kubeletMetrics(
  c: Container,
  tel: Telemetry,
  node: string,
  pods: readonly Manifest[],
  step: number,
): Point[] {
  const cpu = (c.memory["cpu"] ??= new Map()) as Counters;
  const out: Point[] = [];
  for (const pod of pods) {
    if (pod["spec"].nodeName !== node) continue;
    const { namespace = "", name } = pod.metadata;
    for (const u of tel.usage(pod)) {
      const labels = { namespace, pod: name, container: u.name, node };
      const key = `${String(pod.metadata["uid"])}/${u.name}`;
      const total = (cpu.get(key) ?? 0) + (u.cpu / 1000) * step;
      cpu.set(key, total);
      out.push(point("container_cpu_usage_seconds_total", total, labels));
      out.push(point("container_memory_working_set_bytes", Math.round(u.memory * MIB), labels));
    }
    for (const v of tel.volumes(pod)) {
      const labels = { namespace, persistentvolumeclaim: v.claim, node };
      out.push(point("kubelet_volume_stats_capacity_bytes", v.size, labels));
      out.push(point("kubelet_volume_stats_used_bytes", v.used, labels));
      out.push(point("kubelet_volume_stats_available_bytes", v.free, labels));
    }
  }
  return out;
}

export function nodeMetrics(
  c: Container,
  tel: Telemetry,
  node: string,
  pods: readonly Manifest[],
): Point[] {
  const capacity = c.api.get(`node/${node}`)?.["status"]?.capacity;
  if (!capacity) return [];
  const total = quantity(capacity.memory) || 16 * GIB;
  // The system and the kubelet have their share.
  let used = 900 * MIB;
  for (const pod of pods)
    if (pod["spec"].nodeName === node) for (const u of tel.usage(pod)) used += u.memory * MIB;
  const disk = tel.nodeDisk(node);
  const root = { device: "/dev/sda1", fstype: "ext4", mountpoint: "/" };
  return [
    point("node_memory_MemTotal_bytes", total),
    point("node_memory_MemAvailable_bytes", Math.max(0, Math.round(total - used))),
    point("node_filesystem_size_bytes", disk.size, root),
    point("node_filesystem_avail_bytes", Math.max(0, disk.size * 0.95 - disk.used), root),
    point("node_load1", Number((Number(capacity.cpu) * 0.04).toFixed(2))),
  ];
}
