import type { Json } from "../util/json";
import { clone } from "../util/json";

const isObject = (v: Json): boolean => typeof v === "object" && v !== null && !Array.isArray(v);

/** RFC 7386: null deletes, lists are replaced. Changes and returns `target`. */
export function mergePatch(target: Json, patch: Json): Json {
  if (!isObject(patch)) return clone(patch);
  const out = isObject(target) ? target : {};
  for (const key in patch) {
    if (patch[key] === null) delete out[key];
    else out[key] = mergePatch(out[key], patch[key]);
  }
  return out;
}

/** The key by which a list is merged; undefined for lists that are replaced as a whole. */
const KEYS: Record<string, string | ((parent: string) => string)> = {
  containers: "name",
  initContainers: "name",
  ephemeralContainers: "name",
  env: "name",
  volumes: "name",
  imagePullSecrets: "name",
  secrets: "name",
  webhooks: "name",
  volumeMounts: "mountPath",
  volumeDevices: "devicePath",
  hostAliases: "ip",
  podIPs: "ip",
  topologySpreadConstraints: "topologyKey",
  conditions: "type",
  addresses: "type",
  ownerReferences: "uid",
  ports: (parent) => (parent === "spec" ? "port" : "containerPort"),
};
export const keyFor = (field: string, parent: string): string | undefined => {
  const key = KEYS[field];
  return typeof key === "function" ? key(parent) : key;
};
/** Lists of plain values that are merged as sets. */
const SETS = new Set(["finalizers"]);

/** Strategic merge patch. Changes and returns `target`. `field` is where the two are in. */
export function strategicPatch(target: Json, patch: Json, field = ""): Json {
  if (!isObject(patch)) return clone(patch);
  if (patch.$patch === "replace") {
    const { $patch: _, ...rest } = patch;
    return clone(rest);
  }
  if (patch.$patch === "delete") return {};
  const out = isObject(target) ? target : {};
  if (patch.$retainKeys)
    for (const key in out) if (!patch.$retainKeys.includes(key)) delete out[key];
  for (const key in patch) {
    if (key.startsWith("$deleteFromPrimitiveList/")) {
      const name = key.slice(key.indexOf("/") + 1);
      out[name] = (out[name] ?? []).filter((v: Json) => !patch[key].includes(v));
    } else if (key.startsWith("$")) continue;
    else if (patch[key] === null) delete out[key];
    else if (Array.isArray(patch[key])) out[key] = mergeList(out[key], patch, key, field);
    else out[key] = strategicPatch(out[key], patch[key], key);
  }
  for (const key in patch)
    if (key.startsWith("$setElementOrder/"))
      sort(out, key.slice(key.indexOf("/") + 1), patch[key], field);
  return out;
}

function mergeList(old: Json[] | undefined, patch: Json, field: string, parent: string): Json[] {
  const items: Json[] = patch[field];
  if (SETS.has(field)) return [...new Set([...(old ?? []), ...items])];
  const key = keyFor(field, parent);
  if (!key) return clone(items);
  if (items.some((i) => i?.$patch === "replace"))
    return clone(items.filter((i) => i.$patch !== "replace"));
  const out = [...(old ?? [])];
  for (const item of items) {
    const at = out.findIndex((o) => o[key] === item[key]);
    if (item.$patch === "delete") {
      if (at >= 0) out.splice(at, 1);
    } else if (at >= 0) out[at] = strategicPatch(out[at], item, field);
    else out.push(strategicPatch({}, item, field));
  }
  return out;
}

/** Puts a merged list in the order that the patch asks for. */
function sort(out: Json, field: string, order: Json[], parent: string): void {
  const key = keyFor(field, parent);
  if (!Array.isArray(out[field])) return;
  const place = (item: Json): number => {
    const at = order.findIndex((o) => (key ? o[key] === item[key] : o === item));
    return at < 0 ? order.length : at;
  };
  out[field] = out[field].toSorted((a: Json, b: Json) => place(a) - place(b));
}
