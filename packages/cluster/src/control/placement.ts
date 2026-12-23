/** Rules between pods: affinity, anti-affinity and topology spread. */
import type { Manifest } from "../api";
import { selected } from "../store/nodes";
import { matches } from "../store/selectors";
import type { Json } from "../util/json";

export interface Room {
  node: Manifest;
  pods: Manifest[];
  used: Record<string, number>;
}

const REQUIRED = "requiredDuringSchedulingIgnoredDuringExecution";
const PREFERRED = "preferredDuringSchedulingIgnoredDuringExecution";

const domain = (room: Room, key: string): string | undefined => room.node.metadata.labels?.[key];
const fitsTerm = (term: Json, pod: Manifest, other: Manifest): boolean =>
  (term.namespaces ?? [pod.metadata.namespace]).includes(other.metadata.namespace) &&
  matches(term.labelSelector, other.metadata.labels);

/** Pods that the term means, in the node's domain (or anywhere). */
const neighbours = (term: Json, pod: Manifest, rooms: Room[], room?: Room): number =>
  rooms
    .filter((r) => !room || domain(r, term.topologyKey) === domain(room, term.topologyKey))
    .reduce((n, r) => n + r.pods.filter((p) => fitsTerm(term, pod, p)).length, 0);

/** Matching pods per domain of a spread constraint, among the nodes that the pod could use. */
function spread(constraint: Json, pod: Manifest, rooms: Room[]): Map<string, number> {
  const { topologyKey, matchLabelKeys = [] } = constraint;
  const same: Json = {
    ...constraint.labelSelector,
    matchLabels: { ...constraint.labelSelector?.matchLabels },
  };
  for (const key of matchLabelKeys) same.matchLabels[key] = pod.metadata.labels?.[key];
  const counts = new Map<string, number>();
  for (const room of rooms) {
    const at = domain(room, topologyKey);
    if (at === undefined || !selected(room.node, pod["spec"])) continue;
    const here = room.pods.filter(
      (p) =>
        p.metadata.namespace === pod.metadata.namespace &&
        !p.metadata["deletionTimestamp"] &&
        matches(same, p.metadata.labels),
    ).length;
    counts.set(at, (counts.get(at) ?? 0) + here);
  }
  return counts;
}

/** Undefined when the node is fine. */
export function between(pod: Manifest, room: Room, all: Room[]): string | undefined {
  const { affinity, topologySpreadConstraints = [] } = pod["spec"];
  for (const c of topologySpreadConstraints as Json[]) {
    if (c.whenUnsatisfiable === "ScheduleAnyway") continue;
    const at = domain(room, c.topologyKey);
    if (at === undefined)
      return "node(s) didn't match pod topology spread constraints (missing required label)";
    const counts = spread(c, pod, all);
    const least = counts.size < (c.minDomains ?? 1) ? 0 : Math.min(...counts.values());
    const self = matches(c.labelSelector, pod.metadata.labels) ? 1 : 0;
    if ((counts.get(at) ?? 0) + self - least > c.maxSkew)
      return "node(s) didn't match pod topology spread constraints";
  }
  const missing = (t: Json): boolean =>
    domain(room, t.topologyKey) === undefined ||
    (neighbours(t, pod, all, room) === 0 &&
      // The first of a group that wants to be together may go anywhere.
      !(fitsTerm(t, pod, pod) && neighbours(t, pod, all) === 0));
  if (affinity?.podAffinity?.[REQUIRED]?.some(missing))
    return "node(s) didn't match pod affinity rules";
  if (affinity?.podAntiAffinity?.[REQUIRED]?.some((t: Json) => neighbours(t, pod, all, room) > 0))
    return "node(s) didn't match pod anti-affinity rules";
  const unwanted = (other: Manifest, r: Room): boolean =>
    (other["spec"].affinity?.podAntiAffinity?.[REQUIRED] ?? []).some(
      (t: Json) =>
        domain(r, t.topologyKey) === domain(room, t.topologyKey) && fitsTerm(t, other, pod),
    );
  if (all.some((r) => r.pods.some((p) => unwanted(p, r))))
    return "node(s) didn't satisfy existing pods anti-affinity rules";
  return undefined;
}

/** What the soft wishes add: the higher, the worse the node. */
export function penalty(pod: Manifest, room: Room, all: Room[]): number {
  const { affinity, topologySpreadConstraints = [] } = pod["spec"];
  let sum = 0;
  for (const c of topologySpreadConstraints as Json[])
    if (c.whenUnsatisfiable === "ScheduleAnyway")
      sum += spread(c, pod, all).get(domain(room, c.topologyKey) ?? "") ?? 0;
  for (const { weight, preference } of affinity?.nodeAffinity?.[PREFERRED] ?? [])
    if (matches({ matchExpressions: preference.matchExpressions }, room.node.metadata.labels))
      sum -= weight / 10;
  for (const [field, sign] of [
    ["podAffinity", -1],
    ["podAntiAffinity", 1],
  ] as const)
    for (const { weight, podAffinityTerm } of affinity?.[field]?.[PREFERRED] ?? [])
      sum += (sign * weight * neighbours(podAffinityTerm, pod, all, room)) / 10;
  return sum;
}
