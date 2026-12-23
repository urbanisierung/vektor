import type { Json } from "../util/json";
import { iso, seconds } from "../util/time";

interface State {
  paused: boolean;
  complete: boolean;
  /** Since the last look, a pod came, went or got ready. */
  moved: boolean;
  /** Of the new ReplicaSet. */
  name: string;
  /** `progressDeadlineSeconds`. */
  deadline: number;
}

/** The condition `Progressing` of a Deployment: what `kubectl rollout status` waits for. */
export function progressing(
  before: Json,
  { paused, complete, moved, name, deadline }: State,
  now: number,
): { condition: Json; /** Seconds until time is up. */ left?: number } {
  const make = (status: "True" | "False" | "Unknown", reason: string, message: string): Json => ({
    type: "Progressing",
    status,
    lastUpdateTime: moved || before?.reason !== reason ? iso(now) : before.lastUpdateTime,
    lastTransitionTime: before?.status === status ? before.lastTransitionTime : iso(now),
    reason,
    message,
  });
  if (paused) return { condition: make("Unknown", "DeploymentPaused", "Deployment is paused") };
  if (complete)
    return {
      condition: make(
        "True",
        "NewReplicaSetAvailable",
        `ReplicaSet "${name}" has successfully progressed.`,
      ),
    };
  const late = before?.reason === "ProgressDeadlineExceeded";
  const waited =
    before?.reason === "ReplicaSetUpdated" && !moved ? now - seconds(before.lastUpdateTime) : 0;
  if ((late && !moved) || waited >= deadline)
    return {
      condition: make(
        "False",
        "ProgressDeadlineExceeded",
        `ReplicaSet "${name}" has timed out progressing.`,
      ),
    };
  return {
    condition: make("True", "ReplicaSetUpdated", `ReplicaSet "${name}" is progressing.`),
    left: deadline - waited,
  };
}
