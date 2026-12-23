/** Addresses from outside: LoadBalancer Services and Ingresses. */
import { PUBLIC_IP } from "../network/addresses";
import { keyOf } from "../store/store";
import type { Controller, Core } from "./loop";

export function edge({ store, events }: Core): Controller {
  return {
    name: "service-controller",
    watch({ kind, object }, add) {
      if (
        kind.singular === "ingress" ||
        (kind.singular === "service" && object["spec"].type === "LoadBalancer")
      )
        add(`${kind.singular} ${keyOf(object)}`);
    },
    sync(key) {
      const [kind = "", name = ""] = key.split(" ");
      const it = store.at(kind, name);
      if (!it || it["status"]?.loadBalancer?.ingress) return;
      if (kind === "ingress") {
        const { ingressClassName } = it["spec"];
        // Without a class that somebody serves, nobody answers.
        const known = store.get("ingressclass", "", ingressClassName ?? "");
        if (known?.["spec"].controller !== "k8s.io/ingress-nginx") return;
        store.status(it, { loadBalancer: { ingress: [{ ip: PUBLIC_IP }] } });
        events.normal(it, "Sync", "Scheduled for sync", { component: "nginx-ingress-controller" });
      } else {
        const ip = `203.0.113.${20 + Math.floor(store.random.next() * 200)}`;
        events.normal(it, "EnsuredLoadBalancer", "Ensured load balancer", {
          component: "service-controller",
        });
        store.status(it, { loadBalancer: { ingress: [{ ip, ipMode: "VIP" }] } });
      }
    },
  };
}
