/** From a `Ref` to the pods behind it. */
import type { Cluster, Manifest, Ref } from "@vektor/cluster";

const parts = (ref: Ref) => {
  const all = ref.split("/");
  const [namespace, kind, name] = all.length === 3 ? all : [undefined, ...all];
  return { namespace, kind: kind!, name: name! };
};

/** By ownerReferences, through ReplicaSets and Jobs, or else by the selector. Sorted by name. */
export function podsOf(cluster: Cluster, ref: Ref): Manifest[] {
  const { namespace, kind, name } = parts(ref);
  const object = cluster.get(ref);
  if (!object) return [];
  if (kind === "pod") return [object];
  const pods = cluster
    .list("pod", namespace)
    .toSorted((a, b) => a.metadata.name.localeCompare(b.metadata.name));
  const owns = (of: Manifest): boolean => {
    const owners = (of.metadata.ownerReferences ?? []) as { kind: string; name: string }[];
    return owners.some((owner) => {
      const ownerKind = owner.kind.toLowerCase();
      if (ownerKind === kind && owner.name === name) return true;
      const parent = cluster.get(`${namespace}/${ownerKind}/${owner.name}`);
      return parent !== undefined && owns(parent);
    });
  };
  const owned = pods.filter(owns);
  if (owned.length > 0) return owned;
  const selector: Record<string, string> | undefined =
    object.spec?.selector?.matchLabels ?? (kind === "service" ? object.spec?.selector : undefined);
  if (!selector) return [];
  return pods.filter((pod) =>
    Object.entries(selector).every(([key, value]) => pod.metadata.labels?.[key] === value),
  );
}

export const refOf = ({ kind, metadata: { name, namespace } }: Manifest): Ref =>
  `${namespace ? `${namespace}/` : ""}${kind.toLowerCase()}/${name}`;

export const podRef = (pod: Manifest): Ref => `${pod.metadata.namespace}/pod/${pod.metadata.name}`;

/** The first pod of a workload; a pod is itself. */
export function onePod(cluster: Cluster, ref: Ref): Ref {
  if (parts(ref).kind === "pod") return ref;
  const [first] = podsOf(cluster, ref);
  if (!first) throw new Error(`${ref} has no pod`);
  return podRef(first);
}
