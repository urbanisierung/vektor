/** Deletes what belongs to an owner that is gone. */
import { release, remove } from "../store/deletion";
import { uidOf } from "../store/store";
import type { Json } from "../util/json";
import type { Controller, Core } from "./loop";

// In the foreground: first the parts, then the owner.
const waits = (o: Json): boolean => o.metadata.finalizers?.includes("foregroundDeletion");

export function garbage({ store }: Core): Controller {
  return {
    name: "garbage-collector",
    watch({ type, object }, add) {
      const uid = uidOf(object);
      if (type === "DELETED") add(`gone ${uid}`);
      if (type !== "DELETED" && waits(object))
        add(
          `first ${object.kind.toLowerCase()} ${object.metadata.namespace ?? ""}/${object.metadata.name}`,
        );
      if (type === "DELETED")
        for (const o of (object.metadata["ownerReferences"] as Json[] | undefined) ?? [])
          add(`first ${o.kind.toLowerCase()} ${object.metadata.namespace ?? ""}/${o.name}`);
    },
    sync(key) {
      const [how, a = "", b = ""] = key.split(" ");
      if (how === "gone") {
        for (const o of store.owned(a)) {
          const owners = o.metadata["ownerReferences"] as Json[];
          if (owners.length > 1) release(store, o, a);
          else remove(store, o);
        }
        return;
      }
      const owner = store.at(a, b);
      const finalizers = owner?.metadata["finalizers"] as string[] | undefined;
      if (!owner || !finalizers?.includes("foregroundDeletion")) return;
      const parts = store.owned(uidOf(owner));
      for (const o of parts)
        if (!o.metadata["deletionTimestamp"]) remove(store, o, { propagation: "Foreground" });
      if (store.owned(uidOf(owner)).length === 0)
        store.update({
          ...owner,
          metadata: {
            ...owner.metadata,
            finalizers: finalizers.filter((f) => f !== "foregroundDeletion"),
          },
        });
    },
  };
}
