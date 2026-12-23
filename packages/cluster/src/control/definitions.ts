/** A CustomResourceDefinition that goes: first every instance, then it. */
import { CLEANUP, instances, remove } from "../store/deletion";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import type { Controller, Core } from "./loop";

export function definitions({ store }: Core): Controller {
  return {
    name: "crd-finalizer",
    watch({ kind, object }, add) {
      if (kind.singular === "customresourcedefinition") {
        if (object.metadata["deletionTimestamp"]) add(object.metadata.name);
      } else if (kind.custom) add(`${kind.plural}.${kind.group}`);
    },
    sync(name) {
      const it = store.get("customresourcedefinition", "", name);
      const finalizers = (it?.metadata["finalizers"] ?? []) as string[];
      if (!it?.metadata["deletionTimestamp"] || !finalizers.includes(CLEANUP)) return;
      for (const o of instances(store, it)) if (!o.metadata["deletionTimestamp"]) remove(store, o);
      const left = instances(store, it).length;
      const conditions: Json[] = it["status"]?.conditions ?? [];
      if (left && !conditions.some((c) => c.type === "Terminating"))
        store.status(it, {
          ...it["status"],
          conditions: [
            ...conditions,
            {
              type: "Terminating",
              status: "True",
              reason: "InstanceDeletionInProgress",
              message: "CustomResource deletion is in progress",
              lastTransitionTime: iso(store.now),
            },
          ],
        });
      if (!left)
        store.update({
          ...store.get("customresourcedefinition", "", name)!,
          metadata: {
            ...store.get("customresourcedefinition", "", name)!.metadata,
            finalizers: finalizers.filter((f) => f !== CLEANUP),
          },
        });
    },
  };
}
