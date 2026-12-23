/** What a pod looks like from across the room. */
import type { Manifest } from "@vektor/cluster";

export const PodState = { running: 0, pending: 1, crash: 2, terminating: 3, done: 4 } as const;
export type PodStateId = (typeof PodState)[keyof typeof PodState];
export const POD_STATES = 5;

interface ContainerStatus {
  ready?: boolean;
  state?: { waiting?: { reason?: string }; terminated?: { exitCode?: number } };
}

/** Reasons to wait that go away by themselves. */
const PATIENT = new Set(["ContainerCreating", "PodInitializing"]);

export function podState(pod: Manifest): PodStateId {
  if (pod.metadata["deletionTimestamp"]) return PodState.terminating;
  const phase = pod["status"]?.phase as string | undefined;
  if (phase === "Succeeded") return PodState.done;
  if (phase === "Failed") return PodState.crash;
  const containers: ContainerStatus[] = [
    ...(pod["status"]?.initContainerStatuses ?? []),
    ...(pod["status"]?.containerStatuses ?? []),
  ];
  for (const { state } of containers) {
    const reason = state?.waiting?.reason;
    if (reason && !PATIENT.has(reason)) return PodState.crash;
    if (state?.terminated?.exitCode) return PodState.crash;
  }
  const mains: ContainerStatus[] = pod["status"]?.containerStatuses ?? [];
  const ready = mains.length > 0 && mains.every((c) => c.ready);
  return phase === "Running" && ready ? PodState.running : PodState.pending;
}
