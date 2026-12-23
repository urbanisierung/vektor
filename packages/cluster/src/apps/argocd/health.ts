/** The health checks of gitops-engine, with its messages. */
import type { Manifest } from "../../api";
import type { Json } from "../../util/json";

export type Status = "Healthy" | "Suspended" | "Progressing" | "Missing" | "Degraded" | "Unknown";
export interface Health {
  status: Status;
  message?: string;
}

const ORDER: Status[] = ["Healthy", "Suspended", "Progressing", "Missing", "Degraded", "Unknown"];
export const worst = (all: readonly Status[]): Status =>
  all.reduce<Status>((a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a), "Healthy");

const healthy: Health = { status: "Healthy" };
const progressing = (message: string): Health => ({ status: "Progressing", message });

const CHECKS: Record<string, (o: Manifest) => Health> = {
  Deployment(o) {
    const { spec, status = {}, metadata } = o as Json;
    if (spec.paused) return { status: "Suspended", message: "Deployment is paused" };
    if ((metadata.generation ?? 0) > (status.observedGeneration ?? 0))
      return progressing(
        "Waiting for rollout to finish: observed deployment generation less than desired generation",
      );
    const late = status.conditions?.find((c: Json) => c.type === "Progressing");
    if (late?.reason === "ProgressDeadlineExceeded")
      return {
        status: "Degraded",
        message: `Deployment "${metadata.name}" exceeded its progress deadline`,
      };
    const wanted = spec.replicas ?? 1;
    const updated = status.updatedReplicas ?? 0;
    const wait = "Waiting for rollout to finish:";
    if (updated < wanted)
      return progressing(`${wait} ${updated} out of ${wanted} new replicas have been updated...`);
    if ((status.replicas ?? 0) > updated)
      return progressing(
        `${wait} ${status.replicas - updated} old replicas are pending termination...`,
      );
    if ((status.availableReplicas ?? 0) < updated)
      return progressing(
        `${wait} ${status.availableReplicas ?? 0} of ${updated} updated replicas are available...`,
      );
    return healthy;
  },
  StatefulSet(o) {
    const { spec, status = {}, metadata } = o as Json;
    if (!status.observedGeneration || metadata.generation > status.observedGeneration)
      return progressing("Waiting for statefulset spec update to be observed...");
    const ready = status.readyReplicas ?? 0;
    if (ready < (spec.replicas ?? 1))
      return progressing(`Waiting for ${(spec.replicas ?? 1) - ready} pods to be ready...`);
    if (
      spec.updateStrategy?.type !== "OnDelete" &&
      status.updateRevision !== status.currentRevision
    )
      return progressing(
        `waiting for statefulset rolling update to complete ${status.updatedReplicas ?? 0} pods at revision ${status.updateRevision}...`,
      );
    return {
      status: "Healthy",
      message: `statefulset rolling update complete ${status.currentReplicas ?? ready} pods at revision ${status.currentRevision}...`,
    };
  },
  DaemonSet(o) {
    const { status = {}, metadata } = o as Json;
    if (metadata.generation > (status.observedGeneration ?? 0))
      return progressing(
        "Waiting for rollout to finish: observed daemon set generation less than desired generation",
      );
    const wanted = status.desiredNumberScheduled ?? 0;
    const wait = `Waiting for daemon set "${metadata.name}" rollout to finish:`;
    if ((status.updatedNumberScheduled ?? 0) < wanted)
      return progressing(
        `${wait} ${status.updatedNumberScheduled ?? 0} out of ${wanted} new pods have been updated...`,
      );
    if ((status.numberAvailable ?? 0) < wanted)
      return progressing(
        `${wait} ${status.numberAvailable ?? 0} of ${wanted} updated pods are available...`,
      );
    return healthy;
  },
  Service: (o) =>
    o["spec"].type === "LoadBalancer" && !o["status"]?.loadBalancer?.ingress?.length
      ? { status: "Progressing" }
      : healthy,
  Ingress: (o) =>
    o["status"]?.loadBalancer?.ingress?.length ? healthy : { status: "Progressing" },
  PersistentVolumeClaim(o) {
    const phase = o["status"]?.phase;
    if (phase === "Lost") return { status: "Degraded" };
    return phase === "Bound" ? healthy : { status: "Progressing" };
  },
};

/** Undefined for kinds that have no health. */
export const healthOf = (live: Manifest): Health | undefined => CHECKS[live.kind]?.(live);
