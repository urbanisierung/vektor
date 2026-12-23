/** What all controllers of pods share. */
import { ApiError, type Manifest } from "../api";
import { condition, isTrue } from "../store/conditions";
import { matches } from "../store/selectors";
import { release } from "../store/deletion";
import { controllerOf, uidOf } from "../store/store";
import type { Json } from "../util/json";
import { seconds } from "../util/time";
import { type Core, ownerReference } from "./loop";

export const isActive = (pod: Manifest): boolean =>
  !pod.metadata["deletionTimestamp"] && !/Succeeded|Failed/.test(pod["status"]?.phase ?? "");
export const isReady = (pod: Manifest): boolean => isTrue(pod, "Ready");

/** Ready for `minReadySeconds`. */
export function isAvailable(pod: Manifest, minReady: number | undefined, now: number): boolean {
  if (!isReady(pod)) return false;
  return !minReady || now - seconds(condition(pod, "Ready").lastTransitionTime) >= minReady;
}

/** Pods of `owner`: takes in those that fit and are nobody's, lets go those that no longer fit. */
export function claim({ store }: Core, owner: Manifest): Manifest[] {
  const uid = uidOf(owner);
  const { selector } = owner["spec"];
  const mine: Manifest[] = [];
  for (const pod of store.owned(uid, "pod")) {
    if (matches(selector, pod.metadata.labels)) mine.push(pod);
    else if (!pod.metadata["deletionTimestamp"]) release(store, pod, uid);
  }
  if (owner.metadata["deletionTimestamp"]) return mine;
  for (const pod of store.list("pod", owner.metadata.namespace)) {
    if (controllerOf(pod) || !isActive(pod) || !matches(selector, pod.metadata.labels)) continue;
    const others = (pod.metadata["ownerReferences"] as Json[] | undefined) ?? [];
    mine.push(
      store.update({
        ...pod,
        metadata: { ...pod.metadata, ownerReferences: [...others, ownerReference(owner)] },
      }),
    );
  }
  return mine;
}

/** A pod from the owner's template. Null when the API server says no: then there is an event. */
export function createPod(
  { objects, events }: Core,
  owner: Manifest,
  template: Json,
  metadata: Json,
  source: string,
  refused?: (why: string) => void,
): Manifest | null {
  const component = { component: source };
  try {
    const pod = objects.create({
      apiVersion: "v1",
      kind: "Pod",
      metadata: {
        ...metadata,
        namespace: owner.metadata.namespace,
        labels: { ...template.metadata?.labels, ...metadata.labels },
        ...((template.metadata?.annotations || metadata.annotations) && {
          annotations: { ...template.metadata?.annotations, ...metadata.annotations },
        }),
        ownerReferences: [ownerReference(owner)],
      },
      spec: template.spec,
    });
    const text =
      owner.kind === "StatefulSet"
        ? `create Pod ${pod.metadata.name} in StatefulSet ${owner.metadata.name} successful`
        : `Created pod: ${pod.metadata.name}`;
    events.normal(owner, "SuccessfulCreate", text, component);
    return pod;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const text =
      owner.kind === "StatefulSet"
        ? `create Pod ${metadata.name} in StatefulSet ${owner.metadata.name} failed error: ${error.message}`
        : `Error creating: ${error.message}`;
    events.warning(owner, "FailedCreate", text, component);
    refused?.(error.message);
    return null;
  }
}

/** "25%" or 3, of `total`. */
export function share(value: number | string | undefined, total: number, up: boolean): number {
  if (typeof value !== "string") return value ?? 0;
  if (!value.endsWith("%")) return Number(value);
  const part = (Number.parseInt(value, 10) * total) / 100;
  return up ? Math.ceil(part) : Math.floor(part);
}
