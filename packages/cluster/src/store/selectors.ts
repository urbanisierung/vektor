import type { Manifest } from "../api";
import type { Json } from "../util/json";

type Labels = Record<string, string> | undefined;

/** A LabelSelector object. An empty one takes everything, a missing one nothing. */
export function matches(selector: Json, labels: Labels): boolean {
  if (!selector) return false;
  for (const key in selector.matchLabels)
    if (labels?.[key] !== selector.matchLabels[key]) return false;
  return (selector.matchExpressions ?? []).every((e: Json) => holds(e, labels?.[e.key]));
}

function holds(e: Json, value: string | undefined): boolean {
  switch (e.operator) {
    case "In":
      return value !== undefined && e.values.includes(value);
    case "NotIn":
      return value === undefined || !e.values.includes(value);
    case "Exists":
      return value !== undefined;
    case "DoesNotExist":
      return value === undefined;
    case "Gt":
      return Number(value) > Number(e.values[0]);
    case "Lt":
      return Number(value) < Number(e.values[0]);
    default:
      return false;
  }
}

/** `spec.selector` of a Service: plain labels; an empty one takes nothing. */
export function selects(selector: Labels, labels: Labels): boolean {
  if (!selector) return false;
  const keys = Object.keys(selector);
  return keys.length > 0 && keys.every((key) => labels?.[key] === selector[key]);
}

/** `-l`: "app=a,tier!=b,env in (x,y),!canary". Null for wrong syntax. */
export function parseLabels(text: string): ((labels: Labels) => boolean) | null {
  const tests: Json[] = [];
  for (const raw of text.split(/,(?![^(]*\))/)) {
    const part = raw.trim();
    if (!part) continue;
    const set = /^(\S+)\s+(in|notin)\s+\(([^)]*)\)$/.exec(part);
    const pair = /^([^=!\s]+)\s*(==|=|!=)\s*([\w.-]*)$/.exec(part);
    const has = /^(!?)([\w./-]+)$/.exec(part);
    if (set)
      tests.push({
        key: set[1],
        operator: set[2] === "in" ? "In" : "NotIn",
        values: set[3]!.split(",").map((v) => v.trim()),
      });
    else if (pair)
      tests.push({ key: pair[1], operator: pair[2] === "!=" ? "NotIn" : "In", values: [pair[3]] });
    else if (has) tests.push({ key: has[2], operator: has[1] ? "DoesNotExist" : "Exists" });
    else return null;
  }
  return (labels) => tests.every((t) => holds(t, labels?.[t.key]));
}

/** `--field-selector`: "status.phase!=Running,spec.nodeName=node-1". */
export function parseFields(text: string): (object: Manifest) => boolean {
  const tests = text
    .split(",")
    .filter(Boolean)
    .map((part) => {
      const [, path, sign, value] = /^([^=!]+)(==|=|!=)(.*)$/.exec(part) ?? [];
      return { path: (path ?? part).split("."), not: sign === "!=", value: value ?? "" };
    });
  return (object) =>
    tests.every(({ path, not, value }) => {
      let at: Json = object;
      for (const key of path) at = at?.[key];
      return (String(at ?? "") === value) !== not;
    });
}
