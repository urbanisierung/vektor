import { condition } from "../store/conditions";
import { remove } from "../store/deletion";
import { resource } from "../store/kinds";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import type { Controller, Core } from "./loop";

/** What each namespace has from the start, and the end of a namespace: when nothing is left in it. */
export function namespaces({ store }: Core): Controller {
  const furnish = (namespace: string): void => {
    if (!store.get("serviceaccount", namespace, "default"))
      store.create({
        apiVersion: "v1",
        kind: "ServiceAccount",
        metadata: { name: "default", namespace },
      });
    if (!store.get("configmap", namespace, "kube-root-ca.crt"))
      store.create({
        apiVersion: "v1",
        kind: "ConfigMap",
        metadata: { name: "kube-root-ca.crt", namespace },
        data: {
          "ca.crt":
            "-----BEGIN CERTIFICATE-----\nVG9hc3QgaXMganVzdCBicmVhZCB3aXRoIGFtYml0aW9uLg==\n-----END CERTIFICATE-----\n",
        },
      });
  };
  return {
    name: "namespace-controller",
    watch({ kind, object, type }, add) {
      if (kind.singular === "namespace") {
        // At once: the next request may already want to run a pod here.
        if (type === "ADDED") furnish(object.metadata.name);
        if (object.metadata["deletionTimestamp"]) add(object.metadata.name);
        return;
      }
      const { namespace } = object.metadata;
      if (
        namespace &&
        type !== "ADDED" &&
        store.get("namespace", "", namespace)?.metadata["deletionTimestamp"]
      )
        add(namespace);
      if (
        type === "DELETED" &&
        namespace &&
        /^(serviceaccount|configmap)$/.test(kind.singular) &&
        store.get("namespace", "", namespace)?.["status"]?.phase === "Active"
      )
        furnish(namespace);
    },
    sync(name, again) {
      const it = store.get("namespace", "", name);
      if (!it?.metadata["deletionTimestamp"]) return;
      const contents = () =>
        store.kinds
          .all()
          .filter((k) => k.namespaced)
          .flatMap((k) => store.list(k.singular, name));
      for (const o of contents()) if (!o.metadata["deletionTimestamp"]) remove(store, o);
      const left = contents();
      // A group whose server does not answer may have something in it.
      const failing = store
        .list("apiservice")
        .filter((a) => condition(a, "Available")?.status === "False")
        .map((a) => `${a["spec"].group}/${a["spec"].version}`);
      if (failing.length) again(5);
      const kept = (it.metadata["finalizers"] as string[] | undefined)?.length;
      if (left.length === 0 && !kept && !failing.length) {
        store.remove(it);
        return;
      }
      const held = new Map<string, number>();
      for (const o of left)
        for (const f of (o.metadata["finalizers"] as string[] | undefined) ?? [])
          held.set(f, (held.get(f) ?? 0) + 1);
      const make = (type: string, status: boolean, reason: string, message: string): Json => {
        const old = it["status"]?.conditions?.find((c: Json) => c.type === type);
        return {
          type,
          status: status ? "True" : "False",
          reason,
          message,
          lastTransitionTime: old?.lastTransitionTime ?? iso(store.now),
        };
      };
      const finalizers = [...held].map(([f, n]) => `${f} in ${n} resource instances`).join(", ");
      const kinds = new Map<string, number>();
      for (const o of left) {
        const k = store.kindOf(o);
        const id = resource(k);
        kinds.set(id, (kinds.get(id) ?? 0) + 1);
      }
      const remaining = [...kinds].map(([k, n]) => `${k} has ${n} resource instances`).join(", ");
      store.status(it, {
        phase: "Terminating",
        conditions: [
          failing.length
            ? make(
                "NamespaceDeletionDiscoveryFailure",
                true,
                "DiscoveryFailed",
                `Discovery failed for some groups, ${failing.length} failing: unable to retrieve the complete list of server APIs: ${failing.map((g) => `${g}: stale GroupVersion discovery: ${g}`).join(", ")}`,
              )
            : make(
                "NamespaceDeletionDiscoveryFailure",
                false,
                "ResourcesDiscovered",
                "All resources successfully discovered",
              ),
          make(
            "NamespaceDeletionContentFailure",
            false,
            "ContentDeleted",
            "All content successfully deleted, may be waiting on finalization",
          ),
          make(
            "NamespaceContentRemaining",
            left.length > 0,
            "SomeResourcesRemain",
            `Some resources are remaining: ${remaining}`,
          ),
          make(
            "NamespaceFinalizersRemaining",
            held.size > 0,
            "SomeFinalizersRemain",
            `Some content in the namespace has finalizers remaining: ${finalizers}`,
          ),
        ],
      });
    },
  };
}
