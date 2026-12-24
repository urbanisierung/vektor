/** LimitRanges: defaults for containers that say nothing, and the bounds, in the plugin's words. */
import type { Manifest } from "../api";
import type { Kind } from "../store/kinds";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { formatQuantity, quantity } from "../util/quantity";
import { quality } from "./complete";
import { forbidden } from "./errors";

/** Fills in what `default` and `defaultRequest` say; the pod gets a note about it. */
function defaults(pod: Manifest, ranges: readonly Json[]): void {
  const wanted: Json = { requests: {}, limits: {} };
  for (const item of ranges) {
    if (item.type !== "Container") continue;
    Object.assign(wanted.requests, item.defaultRequest);
    Object.assign(wanted.limits, item.default);
  }
  const notes: string[] = [];
  for (const [field, of] of [
    ["containers", "container"],
    ["initContainers", "init container"],
  ] as const)
    for (const c of pod["spec"][field] ?? []) {
      for (const [side, word] of [
        ["requests", "request"],
        ["limits", "limit"],
      ] as const) {
        const set = Object.keys(wanted[side])
          .filter((name) => c.resources?.[side]?.[name] === undefined)
          .toSorted();
        if (set.length === 0) continue;
        c.resources = { ...c.resources, [side]: { ...c.resources?.[side] } };
        for (const name of set) c.resources[side][name] = wanted[side][name];
        notes.push(`${set.join(", ")} ${word} for ${of} ${c.name}`);
      }
    }
  if (notes.length === 0) return;
  pod.metadata.annotations = {
    ...pod.metadata.annotations,
    "kubernetes.io/limit-ranger": `LimitRanger plugin set: ${notes.join("; ")}`,
  };
  pod["status"] = { ...pod["status"], qosClass: quality(pod["spec"]) };
}

/** What one container, pod or claim breaks. */
function broken(item: Json, requests: Json, limits: Json): string[] {
  const errors: string[] = [];
  const is = `usage per ${item.type} is`;
  for (const [name, min] of Object.entries(item.min ?? {})) {
    const at = `minimum ${name} ${is} ${String(min)}`;
    if (requests[name] === undefined) errors.push(`${at}.  No request is specified`);
    else if (quantity(requests[name]) < quantity(min))
      errors.push(`${at}, but request is ${String(requests[name])}`);
  }
  for (const [name, max] of Object.entries(item.max ?? {})) {
    const at = `maximum ${name} ${is} ${String(max)}`;
    const claim = item.type === "PersistentVolumeClaim";
    const limit = claim ? requests[name] : limits[name];
    if (limit === undefined) errors.push(`${at}.  No ${claim ? "request" : "limit"} is specified`);
    else if (quantity(limit) > quantity(max))
      errors.push(`${at}, but ${claim ? "request" : "limit"} is ${String(limit)}`);
  }
  for (const [name, ratio] of Object.entries(item.maxLimitRequestRatio ?? {})) {
    const [request, limit] = [quantity(requests[name]), quantity(limits[name])];
    const at = `${name} max limit to request ratio per ${item.type} is ${String(ratio)}`;
    if (!request) errors.push(`${at}, but no request is specified or request is 0`);
    else if (!limit) errors.push(`${at}, but no limit is specified or limit is 0`);
    else if (limit / request > quantity(ratio))
      errors.push(`${at}, but provided ratio is ${(limit / request).toFixed(6)}`);
  }
  return errors;
}

function total(containers: readonly Json[], side: string): Json {
  const sum: Record<string, number> = {};
  for (const c of containers)
    for (const [name, value] of Object.entries(c.resources?.[side] ?? {}))
      sum[name] = (sum[name] ?? 0) + quantity(value);
  return Object.fromEntries(
    Object.entries(sum).map(([name, value]) => [name, formatQuantity(value, name)]),
  );
}

export function limitRanges(store: Store, kind: Kind, object: Manifest, old?: Manifest): void {
  const claim = kind.singular === "persistentvolumeclaim";
  if (old || (kind.singular !== "pod" && !claim)) return;
  const ranges = store
    .list("limitrange", object.metadata.namespace)
    .flatMap((r) => r["spec"].limits ?? []);
  if (ranges.length === 0) return;
  if (!claim) defaults(object, ranges);
  const { spec } = object;
  const containers: Json[] = claim ? [] : [...(spec.initContainers ?? []), ...spec.containers];
  const errors = ranges.flatMap((item: Json) => {
    if (claim)
      return item.type === "PersistentVolumeClaim"
        ? broken(item, spec.resources?.requests ?? {}, {})
        : [];
    if (item.type === "Container")
      return containers.flatMap((c) =>
        broken(item, c.resources?.requests ?? {}, c.resources?.limits ?? {}),
      );
    return item.type === "Pod"
      ? broken(item, total(spec.containers, "requests"), total(spec.containers, "limits"))
      : [];
  });
  if (errors.length)
    throw forbidden(
      kind,
      object.metadata.name,
      errors.length === 1 ? errors[0]! : `[${errors.join(", ")}]`,
    );
}
