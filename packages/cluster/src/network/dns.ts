/** Names to addresses, as a pod sees them through /etc/resolv.conf and CoreDNS. */
import type { Manifest } from "../api";
import { DOMAIN } from "../baseline";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { PUBLIC_IP } from "./addresses";

const ZONE = ".cluster.local";

export type Found =
  /** `service`: a cluster address stands for it. Without: the pods themselves. */
  { addresses: string[]; service?: Manifest } | { alias: string } | undefined;

/** `name` in full: "redis.platform.svc.cluster.local", "api.example.com". */
export function lookup(store: Store, name: string): Found {
  if (!name.endsWith(ZONE)) {
    // One entry for all names of the company, in front of everything.
    return name === DOMAIN || name.endsWith(`.${DOMAIN}`) ? { addresses: [PUBLIC_IP] } : undefined;
  }
  const parts = name.slice(0, -ZONE.length).split(".");
  if (parts.pop() !== "svc") return undefined;
  const [service, namespace] = parts.slice(-2);
  const found = store.get("service", namespace, service ?? "");
  if (!found || parts.length < 2 || parts.length > 3) return undefined;
  const { clusterIP, type, externalName } = found["spec"];
  if (type === "ExternalName") return { alias: externalName };
  if (clusterIP !== "None")
    return parts.length === 2 ? { addresses: [clusterIP], service: found } : undefined;
  const all = readyAddresses(store, found);
  const mine = parts.length === 3 ? all.filter((a) => a.hostname === parts[0]) : all;
  return mine.length ? { addresses: mine.map((a) => a.ip) } : undefined;
}

export const readyAddresses = (store: Store, service: Manifest): Json[] =>
  (
    store.get("endpoints", service.metadata.namespace, service.metadata.name)?.["subsets"] ?? []
  ).flatMap((s: Json) => s.addresses ?? []);

/** The names that the resolver tries, one after the other. */
export function candidates(host: string, namespace: string): string[] {
  if (host.endsWith(".")) return [host.slice(0, -1)];
  const searched = [`${namespace}.svc${ZONE}`, `svc${ZONE}`, ZONE.slice(1)].map(
    (s) => `${host}.${s}`,
  );
  return host.split(".").length > 5 ? [host, ...searched] : [...searched, host];
}
