import type { Manifest } from "../api";

/** Part of a Kubernetes object: its shape depends on the kind, what reads it narrows it. */
export type Json = Manifest["spec"];

export function clone<T>(value: T): T {
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) return value.map(clone) as T;
  const out: Record<string, unknown> = {};
  for (const key in value) if (value[key] !== undefined) out[key] = clone(value[key]);
  return out as T;
}

/** Undefined fields count as missing. */
export function equal(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a))
    return Array.isArray(b) && a.length === b.length && a.every((item, i) => equal(item, b[i]));
  if (Array.isArray(b)) return false;
  for (const key in a) if (!equal(a[key], b[key])) return false;
  for (const key in b) if (b[key] !== undefined && a[key] === undefined) return false;
  return true;
}

/** Everything `part` says is also so in `whole`. Lists must have the same length. */
export function includes(whole: Json, part: Json): boolean {
  if (typeof part !== "object" || part === null) return whole === part;
  if (typeof whole !== "object" || whole === null) return false;
  if (Array.isArray(part))
    return (
      Array.isArray(whole) &&
      whole.length === part.length &&
      part.every((p, i) => includes(whole[i], p))
    );
  return Object.keys(part).every(
    (key) => part[key] === undefined || includes(whole[key], part[key]),
  );
}

/** Values at a simple JSONPath: `.spec.plan`, `.status.conditions[?(@.type=="Ready")].status`, `.a[0].b`. */
export function jsonPath(object: Json, path: string): Json[] {
  let found: Json[] = [object];
  const steps = path.matchAll(
    /\.((?:\\.|[^.[\\])+)|\[\?\(@\.([\w.]+)\s*==\s*["']([^"']*)["']\)\]|\[(\d+|\*)\]|\['([^']+)'\]/g,
  );
  for (const [, field, by, value, index, quoted] of steps) {
    const name = quoted ?? field?.replaceAll("\\", "");
    found = found.flatMap((item) => {
      if (item === null || typeof item !== "object") return [];
      if (name !== undefined) return item[name] === undefined ? [] : [item[name]];
      if (by !== undefined)
        return Array.isArray(item)
          ? item.filter((o) => String(jsonPath(o, `.${by}`)[0]) === value)
          : [];
      if (index === "*") return Object.values(item);
      return item[Number(index)] === undefined ? [] : [item[Number(index)]];
    });
  }
  return found;
}
