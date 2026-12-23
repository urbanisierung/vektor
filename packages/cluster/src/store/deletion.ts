import type { Manifest } from "../api";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { type Store, uidOf } from "./store";

export interface DeleteOptions {
  /** Seconds. 0 takes a pod away without waiting for its kubelet. */
  grace?: number | undefined;
  propagation?: "Background" | "Foreground" | "Orphan" | undefined;
}

const over = (pod: Manifest): boolean => /Succeeded|Failed/.test(pod["status"]?.phase ?? "");

/** What `kubectl delete` does: the object goes now, or is marked and somebody else ends it. */
export function remove(store: Store, object: Manifest, options: DeleteOptions = {}): void {
  const kind = object.kind.toLowerCase();
  if (options.propagation === "Orphan") orphan(store, uidOf(object));
  const finalizers = [...((object.metadata["finalizers"] as string[] | undefined) ?? [])];
  if (options.propagation === "Foreground" && store.owned(uidOf(object)).length > 0)
    finalizers.push("foregroundDeletion");
  // Instances with finalizers have their say first; the others go with it at once.
  if (
    kind === "customresourcedefinition" &&
    instances(store, object).some((o) => (o.metadata["finalizers"] as string[] | undefined)?.length)
  )
    finalizers.push(CLEANUP);
  let grace = 0;
  if (kind === "pod" && object["spec"].nodeName && !over(object))
    grace = options.grace ?? object["spec"].terminationGracePeriodSeconds ?? 30;
  if (grace === 0 && finalizers.length === 0 && kind !== "namespace") {
    store.remove(object);
    return;
  }
  const marked = object.metadata["deletionTimestamp"];
  if (marked && kind !== "pod") return;
  store.update({
    ...object,
    metadata: {
      ...object.metadata,
      deletionTimestamp: marked ?? iso(store.now + grace),
      deletionGracePeriodSeconds: grace,
      ...(finalizers.length > 0 && { finalizers }),
    },
    ...(kind === "namespace" && { status: { ...object["status"], phase: "Terminating" } }),
  });
}

export const CLEANUP = "customresourcecleanup.apiextensions.k8s.io";

export const instances = (store: Store, definition: Manifest): Manifest[] => {
  const { names } = definition["spec"];
  return store.list(names.singular ?? names.kind.toLowerCase());
};

function orphan(store: Store, uid: string): void {
  for (const dependent of store.owned(uid)) release(store, dependent, uid);
}

/** Takes one owner away from an object. */
export function release(store: Store, object: Manifest, uid: string): void {
  const owners = object.metadata["ownerReferences"] as Json[];
  store.update({
    ...object,
    metadata: { ...object.metadata, ownerReferences: owners.filter((o) => o.uid !== uid) },
  });
}
