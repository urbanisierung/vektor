import { quotaUsed } from "../server/quota";
import { keyOf } from "../store/store";
import type { Controller, Core } from "./loop";

/** `status.used` of the ResourceQuotas. */
export function quotas({ store }: Core): Controller {
  return {
    name: "resourcequota-controller",
    watch({ kind, object }, add) {
      if (kind.singular === "resourcequota") add(keyOf(object));
      else if (kind.namespaced && kind.singular !== "event")
        for (const q of store.list("resourcequota", object.metadata.namespace)) add(keyOf(q));
    },
    sync(key) {
      const quota = store.at("resourcequota", key);
      if (quota) store.status(quota, { hard: quota["spec"].hard, used: quotaUsed(store, quota) });
    },
  };
}
