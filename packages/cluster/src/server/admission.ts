/** Reasons to turn down a write that is well formed. The game's own hand passes by here. */
import type { Manifest } from "../api";
import type { Kind } from "../store/kinds";
import type { Store } from "../store/store";
import { quantity } from "../util/quantity";
import { forbidden, notFound, StatusError } from "./errors";
import { limitRanges } from "./limits";
import { checkQuota } from "./quota";

type Check = (store: Store, kind: Kind, object: Manifest, old?: Manifest) => void;

const namespaceExists: Check = (store, kind, object, old) => {
  if (!kind.namespaced || old) return;
  const { namespace, name } = object.metadata;
  const found = store.get("namespace", "", namespace!);
  if (!found) throw notFound(store.kinds.named("namespace")!, namespace!);
  if (found.metadata["deletionTimestamp"])
    throw forbidden(
      kind,
      name,
      `unable to create new content in namespace ${namespace} because it is being terminated`,
    );
};

const accountExists: Check = (store, kind, object, old) => {
  if (kind.singular !== "pod" || old) return;
  const { namespace, name } = object.metadata;
  const account = object["spec"].serviceAccountName;
  if (!store.get("serviceaccount", namespace, account))
    throw forbidden(
      kind,
      name,
      `error looking up service account ${namespace}/${account}: serviceaccount "${account}" not found`,
    );
};

const priorityExists: Check = (store, kind, object, old) => {
  const wanted = object["spec"]?.priorityClassName;
  if (kind.singular !== "pod" || old || !wanted) return;
  if (!store.get("priorityclass", "", wanted))
    throw forbidden(kind, object.metadata.name, `no PriorityClass with name ${wanted} was found`);
};

const size = (o: Manifest): number => quantity(o["spec"].resources?.requests?.storage);

const volumeGrows: Check = (store, kind, object, old) => {
  if (kind.singular !== "persistentvolumeclaim" || !old) return;
  if (size(object) <= size(old)) return;
  const storage = store.get("storageclass", "", object["spec"].storageClassName ?? "");
  if (!storage?.["allowVolumeExpansion"])
    throw forbidden(
      kind,
      object.metadata.name,
      "only dynamically provisioned pvc can be resized and the storageclass that provisions the pvc must support resize",
    );
};

const quota: Check = (store, kind, object, old) => {
  if (kind.namespaced && !old && kind.singular !== "event") checkQuota(store, kind, object);
};

/** In this order, before the webhooks. More of them go here: pod security. */
const definitionStays: Check = (store, kind, _object, old) => {
  if (!kind.custom || old) return;
  const definition = store.get("customresourcedefinition", "", `${kind.plural}.${kind.group}`);
  if (definition?.metadata["deletionTimestamp"])
    throw new StatusError(
      405,
      "MethodNotAllowed",
      "create not allowed while custom resource definition is terminating",
    );
};

const CHECKS: readonly Check[] = [
  definitionStays,
  namespaceExists,
  accountExists,
  priorityExists,
  volumeGrows,
  limitRanges,
];

export function admit(store: Store, kind: Kind, object: Manifest, old?: Manifest): void {
  for (const check of CHECKS) check(store, kind, object, old);
}

/** After the webhooks, as the last word. */
export const admitQuota = quota;

const PROTECTED = new Set(["default", "kube-system", "kube-public"]);

export function admitDelete(kind: Kind, object: Manifest): void {
  if (kind.singular === "namespace" && PROTECTED.has(object.metadata.name))
    throw new StatusError(
      403,
      "Forbidden",
      `namespaces "${object.metadata.name}" is forbidden: this namespace may not be deleted`,
    );
}
