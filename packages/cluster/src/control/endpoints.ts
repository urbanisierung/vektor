/** Services: which ready pods are behind them, as Endpoints and as EndpointSlices. */
import type { Manifest } from "../api";
import { selects } from "../store/selectors";
import { keyOf } from "../store/store";
import type { Json } from "../util/json";
import { type Controller, type Core, ownerReference } from "./loop";
import { isReady } from "./pods";

/** The number that `targetPort` means in this pod; undefined for a name that it does not have. */
export function targetPort(port: Json, pod: Manifest): number | undefined {
  if (typeof port.targetPort !== "string" || /^\d+$/.test(port.targetPort))
    return Number(port.targetPort ?? port.port);
  for (const c of pod["spec"].containers)
    for (const p of c.ports ?? []) if (p.name === port.targetPort) return p.containerPort;
  return undefined;
}

/** Pods whose ports have the same numbers. */
interface Group {
  ports: Json[];
  pods: Manifest[];
}

export function endpoints({ store }: Core): Controller {
  return {
    name: "endpoints-controller",
    watch({ kind, object, old }, add) {
      if (kind.singular === "service") add(keyOf(object));
      if (kind.singular !== "pod") return;
      const same = (field: string): boolean =>
        old !== undefined && old["status"]?.[field] === object["status"]?.[field];
      if (
        old &&
        same("podIP") &&
        isReady(old) === isReady(object) &&
        old.metadata.labels === object.metadata.labels &&
        old.metadata["deletionTimestamp"] === object.metadata["deletionTimestamp"]
      )
        return;
      for (const service of store.list("service", object.metadata.namespace)) {
        const { selector } = service["spec"];
        if (
          selects(selector, object.metadata.labels) ||
          (old && selects(selector, old.metadata.labels))
        )
          add(keyOf(service));
      }
    },
    sync(key) {
      const service = store.at("service", key);
      if (!service) {
        const left = store.at("endpoints", key);
        if (left) store.remove(left);
        return;
      }
      const { selector, ports = [], type, publishNotReadyAddresses, clusterIP } = service["spec"];
      if (!selector || type === "ExternalName") return;
      const { name, namespace } = service.metadata;
      const pods = store
        .list("pod", namespace)
        .filter(
          (p) =>
            selects(selector, p.metadata.labels) &&
            p["status"]?.podIP &&
            !/Succeeded|Failed/.test(p["status"].phase),
        );
      const usable = (p: Manifest): boolean =>
        Boolean(publishNotReadyAddresses) || (isReady(p) && !p.metadata["deletionTimestamp"]);
      const reference = (p: Manifest): Json => ({
        kind: "Pod",
        namespace,
        name: p.metadata.name,
        uid: p.metadata["uid"],
      });
      const byPorts = new Map<string, Group>();
      for (const pod of pods) {
        const found = ports.flatMap((p: Json) => {
          const port = targetPort(p, pod);
          return port === undefined
            ? []
            : [{ ...(p.name && { name: p.name }), port, protocol: p.protocol }];
        });
        const id = JSON.stringify(found);
        const group: Group = byPorts.get(id) ?? { ports: found, pods: [] };
        group.pods.push(pod);
        byPorts.set(id, group);
      }
      const labels = {
        ...service.metadata.labels,
        ...(clusterIP === "None" && { "service.kubernetes.io/headless": "" }),
      };
      const groups = [...byPorts.values()];
      const address = (p: Manifest): Json => ({
        ip: p["status"].podIP,
        ...(p["spec"].hostname && { hostname: p["spec"].hostname }),
        nodeName: p["spec"].nodeName,
        targetRef: reference(p),
      });
      store.update({
        apiVersion: "v1",
        kind: "Endpoints",
        metadata: {
          name,
          namespace: namespace!,
          labels: { ...labels, "endpoints.kubernetes.io/managed-by": "endpoint-controller" },
        },
        subsets: groups.map((g) => {
          const [good, bad] = [g.pods.filter(usable), g.pods.filter((p) => !usable(p))];
          return {
            ...(good.length > 0 && { addresses: good.map(address) }),
            ...(bad.length > 0 && { notReadyAddresses: bad.map(address) }),
            ports: g.ports,
          };
        }),
      });

      const old = store.owned(service.metadata["uid"] as string, "endpointslice");
      const all: Group[] = groups.length ? groups : [{ ports: [], pods: [] }];
      for (const [i, g] of all.entries())
        store.update({
          apiVersion: "discovery.k8s.io/v1",
          kind: "EndpointSlice",
          metadata: {
            name: old[i]?.metadata.name ?? `${name}-${store.random.suffix()}`,
            namespace: namespace!,
            labels: {
              ...labels,
              "endpointslice.kubernetes.io/managed-by": "endpointslice-controller.k8s.io",
              "kubernetes.io/service-name": name,
            },
            ownerReferences: [ownerReference(service)],
          },
          addressType: "IPv4",
          endpoints: g.pods.map((p) => ({
            addresses: [p["status"].podIP],
            conditions: {
              ready: usable(p),
              serving: isReady(p),
              terminating: Boolean(p.metadata["deletionTimestamp"]),
            },
            ...(p["spec"].hostname && { hostname: p["spec"].hostname }),
            nodeName: p["spec"].nodeName,
            targetRef: reference(p),
          })),
          // Here a port without a name has an empty one; kubectl counts on it.
          ports: g.ports.map((p) => ({ name: "", ...p })),
        });
      for (const extra of old.slice(all.length)) store.remove(extra);
    },
  };
}
