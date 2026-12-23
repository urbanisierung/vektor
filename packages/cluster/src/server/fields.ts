/** Sets of fields as `managedFields` writes them (FieldsV1), and paths into objects. */
import { keyFor } from "../patch/merge";
import type { Json } from "../util/json";

/** `f:name`, `k:{"name":"x"}`, `v:"x"` and "." for the thing itself. */
export interface Fields {
  [segment: string]: Fields;
}
export type Path = string[];

/** Maps and structs that have one owner as a whole. */
const ATOMIC = new Set(["selector", "nodeSelector", "fieldRef", "resourceFieldRef"]);
/** Maps that are entered in their own right. */
const MAPS = new Set(["labels", "annotations", "data"]);
/** What nobody owns. */
const IDENTITY = new Set([
  "name",
  "namespace",
  "uid",
  "resourceVersion",
  "creationTimestamp",
  "generation",
  "managedFields",
  "selfLink",
]);

/** The items of a list by key; undefined when the list is one value. */
function keyed(list: Json[], name: string, parent: string): [string, Json][] | undefined {
  if (name === "finalizers") return list.map((v) => [`v:${JSON.stringify(v)}`, v]);
  const key = keyFor(name, parent);
  if (!key || !list.every((i) => i?.[key] !== undefined)) return undefined;
  return list.map((item) => {
    const id = { [key]: item[key], ...(name === "ports" && { protocol: item.protocol ?? "TCP" }) };
    return [`k:${JSON.stringify(id)}`, item];
  });
}

function of(value: Json, name: string, parent: string, typed: boolean): Fields {
  const out: Fields = {};
  if (Array.isArray(value)) {
    for (const [segment, item] of (typed && keyed(value, name, parent)) || [])
      out[segment] = segment.startsWith("v:") ? {} : { ".": {}, ...of(item, "", name, typed) };
    return out;
  }
  if (typeof value !== "object" || value === null || ATOMIC.has(name)) return out;
  if (MAPS.has(name)) out["."] = {};
  for (const [key, field] of Object.entries(value))
    if (field !== undefined) out[`f:${key}`] = of(field, key, name, typed);
  return out;
}

/** All fields that `object` says. `typed`: lists of built-in kinds merge by key. */
export function fieldsOf(object: Json, typed: boolean): Fields {
  const { apiVersion: _, kind: __, metadata = {}, status: ___, ...rest } = object;
  const meta = Object.fromEntries(Object.entries(metadata).filter(([k]) => !IDENTITY.has(k)));
  const out = of(rest, "", "", typed);
  if (Object.keys(meta).length) out["f:metadata"] = of(meta, "metadata", "", typed);
  return out;
}

/** The ends of the tree, "." among them. */
export function paths(fields: Fields, at: Path = []): Path[] {
  return Object.entries(fields).flatMap(([segment, below]) =>
    Object.keys(below).length ? paths(below, [...at, segment]) : [[...at, segment]],
  );
}

export function has(fields: Fields, path: Path): boolean {
  let node: Fields | undefined = fields;
  for (const segment of path) node = node?.[segment];
  return node !== undefined;
}

export function add(fields: Fields, path: Path): void {
  let node = fields;
  for (const segment of path) node = node[segment] ??= {};
}

/** Takes the path out, and what is empty after it. */
export function drop(fields: Fields, [first, ...rest]: Path): void {
  const below = fields[first!];
  if (!below) return;
  if (rest.length) drop(below, rest);
  if (!rest.length || !Object.keys(below).length) delete fields[first!];
}

const matches = (item: Json, segment: string): boolean =>
  segment.startsWith("v:")
    ? JSON.stringify(item) === segment.slice(2)
    : Object.entries(JSON.parse(segment.slice(2))).every(
        ([k, v]) => (item?.[k] ?? (k === "protocol" ? "TCP" : undefined)) === v,
      );

/** Where in `value` the segment leads. */
const step = (value: Json, segment: string): string | number =>
  segment.startsWith("f:")
    ? segment.slice(2)
    : (value as Json[]).findIndex((item) => matches(item, segment));

export function valueAt(object: Json, path: Path): Json {
  let value = object;
  for (const segment of path) {
    if (segment === ".") break;
    if (typeof value !== "object" || value === null) return undefined;
    value = value[step(value, segment)];
  }
  return value;
}

export function removeAt(object: Json, [first, ...rest]: Path): void {
  if (typeof object !== "object" || object === null || first === ".") return;
  const at = step(object, first!);
  const below = object[at];
  if (below === undefined) return;
  const itself = !rest.length || (rest.length === 1 && rest[0] === ".");
  if (!itself) removeAt(below, rest);
  // A map or an item with nothing left in it goes, too.
  if (itself || (typeof below === "object" && !Object.keys(below).length)) {
    if (Array.isArray(object)) object.splice(at as number, 1);
    else delete object[at];
  }
}

/** `.spec.containers[name="nginx"].image` */
export const format = (path: Path): string =>
  path
    .filter((s) => s !== ".")
    .map((s) => {
      if (s.startsWith("f:")) return `.${s.slice(2)}`;
      if (s.startsWith("v:")) return `[=${s.slice(2)}]`;
      const key = Object.entries(JSON.parse(s.slice(2)));
      return `[${key.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(",")}]`;
    })
    .join("");
