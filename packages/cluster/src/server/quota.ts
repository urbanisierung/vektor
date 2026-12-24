import type { Manifest } from "../api";
import type { Kind } from "../store/kinds";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { formatQuantity, quantity } from "../util/quantity";
import { forbidden } from "./errors";

/** "requests.cpu" of one pod; plain "cpu" and "memory" mean requests. */
function ofPod(pod: Manifest, name: string): number {
  if (name === "pods" || name === "count/pods") return 1;
  const [, side = "requests", what] =
    /^(?:(requests|limits)\.)?(cpu|memory|ephemeral-storage)$/.exec(name) ?? [];
  if (!what) return 0;
  return pod["spec"].containers.reduce(
    (sum: number, c: Json) => sum + quantity(c.resources?.[side]?.[what]),
    0,
  );
}

const ended = (pod: Manifest): boolean => /Succeeded|Failed/.test(pod["status"]?.phase ?? "");

/** What `object` takes of a quota's resource. */
function uses(object: Manifest, kind: Kind, name: string): number {
  if (kind.singular === "pod") return ended(object) ? 0 : ofPod(object, name);
  if (kind.singular === "persistentvolumeclaim" && name === "requests.storage")
    return quantity(object["spec"].resources?.requests?.storage);
  const counted = kind.group ? `count/${kind.plural}.${kind.group}` : `count/${kind.plural}`;
  return name === counted || name === kind.plural ? 1 : 0;
}

export function quotaUsed(store: Store, quota: Manifest): Record<string, string> {
  const used: Record<string, string> = {};
  const namespace = quota.metadata.namespace!;
  for (const name of Object.keys(quota["spec"].hard)) {
    let sum = 0;
    for (const kind of store.kinds.all())
      if (kind.singular !== "event")
        for (const o of store.list(kind.singular, namespace)) sum += uses(o, kind, name);
    used[name] = formatQuantity(sum, name);
  }
  return used;
}

/** Throws the genuine text when the namespace has no room for `object`. */
export function checkQuota(store: Store, kind: Kind, object: Manifest): void {
  for (const quota of store.list("resourcequota", object.metadata.namespace)) {
    const hard: Record<string, string> = quota["spec"].hard;
    const asked = Object.keys(hard)
      .toSorted()
      .filter((name) => uses(object, kind, name) > 0);
    if (kind.singular === "pod") {
      const unsaid = Object.keys(hard).filter(
        (name) => /cpu|memory/.test(name) && ofPod(object, name) === 0,
      );
      if (unsaid.length)
        throw forbidden(
          kind,
          object.metadata.name,
          `failed quota: ${quota.metadata.name}: must specify ${unsaid
            .toSorted()
            .map((n) => `${n} for: ${object["spec"].containers.map((c: Json) => c.name).join(",")}`)
            .join("; ")}`,
        );
    }
    if (asked.length === 0) continue;
    const used = quotaUsed(store, quota);
    const over = asked.filter((n) => quantity(used[n]) + uses(object, kind, n) > quantity(hard[n]));
    if (over.length === 0) continue;
    const list = (of: (name: string) => string): string =>
      over.map((n) => `${n}=${of(n)}`).join(",");
    throw forbidden(
      kind,
      object.metadata.name,
      `exceeded quota: ${quota.metadata.name}, requested: ${list((n) => formatQuantity(uses(object, kind, n), n))}, used: ${list((n) => used[n]!)}, limited: ${list((n) => hard[n]!)}`,
    );
  }
}
