/** NetworkPolicy: a pod that no policy selects may do everything, any other only what they allow. */
import type { Manifest } from "../api";
import { matches } from "../store/selectors";
import type { Store } from "../store/store";
import type { Json } from "../util/json";

/** An end of a connection: a pod, or null with an address outside. */
export interface End {
  pod: Manifest | null;
  ip: string;
}

const number = (a: string): number => a.split(".").reduce((n, part) => n * 256 + Number(part), 0);

const inBlock = (ip: string, cidr: string): boolean => {
  const [base = "", bits = "32"] = cidr.split("/");
  const size = 2 ** (32 - Number(bits));
  return Math.floor(number(ip) / size) === Math.floor(number(base) / size);
};

function isPeer(store: Store, peer: Json, home: string, other: End): boolean {
  if (peer.ipBlock)
    return (
      inBlock(other.ip, peer.ipBlock.cidr) &&
      !peer.ipBlock.except?.some((c: string) => inBlock(other.ip, c))
    );
  if (!other.pod) return false;
  const { namespace, labels } = other.pod.metadata;
  const inNamespace = peer.namespaceSelector
    ? matches(peer.namespaceSelector, store.get("namespace", "", namespace!)?.metadata.labels)
    : namespace === home;
  return inNamespace && (!peer.podSelector || matches(peer.podSelector, labels));
}

function isPort(p: Json, port: number, protocol: string, target: Manifest | null): boolean {
  if ((p.protocol ?? "TCP") !== protocol) return false;
  if (p.port === undefined) return true;
  if (typeof p.port === "string") {
    const all: Json[] = target?.["spec"].containers.flatMap((c: Json) => c.ports ?? []) ?? [];
    return all.some((c) => c.name === p.port && c.containerPort === port);
  }
  return p.endPort ? port >= p.port && port <= p.endPort : port === p.port;
}

/** `side` "Ingress": may `other` reach `pod`; "Egress": may `pod` reach `other`. */
export function permits(
  store: Store,
  side: "Ingress" | "Egress",
  pod: Manifest | null,
  other: End,
  port: number,
  protocol = "TCP",
): boolean {
  if (!pod) return true;
  const namespace = pod.metadata.namespace!;
  const policies = store
    .list("networkpolicy", namespace)
    .filter(
      (p) =>
        p["spec"].policyTypes.includes(side) && matches(p["spec"].podSelector, pod.metadata.labels),
    );
  if (policies.length === 0) return true;
  const [rules, peers] = side === "Ingress" ? ["ingress", "from"] : ["egress", "to"];
  const target = side === "Ingress" ? pod : other.pod;
  return policies.some((policy) =>
    policy["spec"][rules!]?.some(
      (rule: Json) =>
        (!rule[peers!]?.length ||
          rule[peers!].some((p: Json) => isPeer(store, p, namespace, other))) &&
        (!rule.ports?.length || rule.ports.some((p: Json) => isPort(p, port, protocol, target))),
    ),
  );
}
