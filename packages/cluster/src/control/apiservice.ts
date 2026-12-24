/** Whether the Service behind an APIService answers: its Available condition. */
import { readyAddresses } from "../network/dns";
import { condition, withCondition } from "../store/conditions";
import type { Json } from "../util/json";
import type { Controller, Core } from "./loop";

export function apiServices({ store }: Core): Controller {
  return {
    name: "apiservice-availability",
    watch({ kind, object }, add) {
      if (kind.singular === "apiservice") add(object.metadata.name);
      else if (kind.singular === "endpoints" || kind.singular === "service")
        for (const it of store.list("apiservice")) {
          const to = it["spec"].service;
          if (to?.namespace === object.metadata.namespace && to.name === object.metadata.name)
            add(it.metadata.name);
        }
    },
    sync(name) {
      const it = store.get("apiservice", "", name);
      const to: Json = it?.["spec"].service;
      if (!it || !to) return;
      const service = store.get("service", to.namespace, to.name);
      const at = `service/${to.name} in "${to.namespace}"`;
      let [status, reason, message] = ["True", "Passed", "all checks passed"];
      if (!service)
        [status, reason, message] = ["False", "ServiceNotFound", `${at} is not present`];
      else if (!readyAddresses(store, service).length)
        [status, reason, message] = [
          "False",
          "MissingEndpoints",
          `endpoints for ${at} have no addresses with port name "${service["spec"].ports?.[0]?.name ?? ""}"`,
        ];
      const next = {
        type: "Available",
        status: status as "True" | "False",
        reason: reason!,
        message: message!,
      };
      if (condition(it, "Available")?.message === message) return;
      store.status(it, {
        conditions: withCondition(it["status"]?.conditions, next, store.now),
      });
    },
  };
}
