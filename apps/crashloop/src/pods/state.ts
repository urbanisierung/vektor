/** What a pod looks like, from what Kubernetes says about it. */
import { type Manifest, podStatus } from "@vektor/cluster";

export const PodState = {
  running: 0,
  /** Runs, but is not ready. */
  starting: 1,
  /** Its image is on the way. */
  creating: 2,
  /** No node wants it. */
  homeless: 3,
  /** Between two attempts. */
  crash: 4,
  /** Killed for eating too much memory. */
  bloated: 5,
  /** Its image does not come. */
  imageless: 6,
  /** A ConfigMap, Secret or volume that it needs is not there. */
  incomplete: 7,
  terminating: 8,
  done: 9,
  failed: 10,
} as const;
export type PodStateId = (typeof PodState)[keyof typeof PodState];

/** Seconds that a container may take to be made before something must be missing. */
const PATIENCE = 20;

const IMAGE = /^(Init:)?(ImagePullBackOff|ErrImagePull|ErrImageNeverPull|InvalidImageName)$/;
const CONFIG = /^(Init:)?(CreateContainerConfigError|CreateContainerError|RunContainerError)$/;

interface Status {
  ready?: boolean;
  restartCount?: number;
  state?: { terminated?: { reason?: string } };
  lastState?: { terminated?: { reason?: string } };
}
const statuses = (pod: Manifest): Status[] => [
  ...(pod["status"]?.initContainerStatuses ?? []),
  ...(pod["status"]?.containerStatuses ?? []),
];

/** `now` in seconds since the start of the cluster, `bornAt` as well: how long it has been waiting. */
export function podState(pod: Manifest, waited = 0): PodStateId {
  const word = podStatus(pod);
  if (word === "Terminating" || word === "Unknown") return PodState.terminating;
  if (word === "Completed" || word === "Succeeded") return PodState.done;
  if (IMAGE.test(word)) return PodState.imageless;
  if (CONFIG.test(word)) return PodState.incomplete;
  const all = statuses(pod);
  const killed = all.some(
    (s) => (s.state?.terminated ?? s.lastState?.terminated)?.reason === "OOMKilled",
  );
  if (word.endsWith("OOMKilled") || (word.endsWith("CrashLoopBackOff") && killed))
    return PodState.bloated;
  if (/(CrashLoopBackOff|Error|ExitCode:\d+)$/.test(word) && pod["status"]?.phase !== "Failed")
    return PodState.crash;
  if (pod["status"]?.phase === "Failed") return PodState.failed;
  if (!pod["spec"]?.nodeName) return PodState.homeless;
  if (/^(ContainerCreating|PodInitializing|Pending|Init:.*)$/.test(word))
    return waited > PATIENCE ? PodState.incomplete : PodState.creating;
  const mains: Status[] = pod["status"]?.containerStatuses ?? [];
  return mains.length > 0 && mains.every((c) => c.ready) ? PodState.running : PodState.starting;
}

export const restartsOf = (pod: Manifest): number =>
  statuses(pod).reduce((n, s) => n + (s.restartCount ?? 0), 0);

/** 0 fine, 1 on its way, 2 broken. */
export function severity(state: PodStateId): 0 | 1 | 2 {
  switch (state) {
    case PodState.running:
    case PodState.done:
      return 0;
    case PodState.starting:
    case PodState.creating:
    case PodState.terminating:
      return 1;
    default:
      return 2;
  }
}
