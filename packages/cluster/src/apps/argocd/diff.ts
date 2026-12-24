/** Only what is written down counts: defaults and what others have added do not. */
import type { Manifest } from "../../api";
import { keyFor, strategicPatch } from "../../patch/merge";
import { clone, type Json } from "../../util/json";
import { TRACKING } from "./source";

const isObject = (v: Json): boolean => typeof v === "object" && v !== null && !Array.isArray(v);
const empty = (v: Json): boolean => v == null || (isObject(v) && Object.keys(v).length === 0);

function covers(wanted: Json, live: Json, field = "", parent = ""): boolean {
  if (Array.isArray(wanted)) {
    if (!Array.isArray(live)) return wanted.length === 0;
    const key = keyFor(field, parent);
    if (key)
      return wanted.every((w) => {
        const found = live.find((l) => l[key] === w[key]);
        return found !== undefined && covers(w, found, field, parent);
      });
    return wanted.length === live.length && wanted.every((w, i) => covers(w, live[i], field));
  }
  if (isObject(wanted)) {
    if (!isObject(live)) return empty(wanted);
    return Object.keys(wanted).every((k) => covers(wanted[k], live[k], k, field));
  }
  return wanted === live || (wanted == null && live == null);
}

/** `spec.ignoreDifferences`, with `jsonPointers`. */
function ignored(app: Manifest, wanted: Manifest): Manifest {
  const rules = ((app["spec"].ignoreDifferences ?? []) as Json[]).filter(
    (r) =>
      r.kind === wanted.kind &&
      (r.group ?? "") ===
        (wanted.apiVersion.split("/")[1] ? wanted.apiVersion.split("/")[0] : "") &&
      (!r.name || r.name === wanted.metadata.name) &&
      (!r.namespace || r.namespace === wanted.metadata.namespace),
  );
  if (rules.length === 0) return wanted;
  const out: Json = clone(wanted);
  for (const pointer of rules.flatMap((r) => r.jsonPointers ?? []) as string[]) {
    const path = pointer
      .slice(1)
      .split("/")
      .map((p) => p.replaceAll("~1", "/").replaceAll("~0", "~"));
    const last = path.pop()!;
    const at = path.reduce((v, k) => v?.[k], out);
    if (at) delete at[last];
  }
  return out;
}

export function synced(app: Manifest, wanted: Manifest, live: Manifest): boolean {
  const { apiVersion: _, kind: __, metadata, ...body } = ignored(app, wanted);
  const { [TRACKING]: ___, ...annotations } = metadata.annotations ?? {};
  return (
    covers(metadata.labels ?? {}, live.metadata.labels ?? {}) &&
    covers(annotations, live.metadata.annotations ?? {}) &&
    Object.keys(body).every((k) => k === "status" || covers(body[k], live[k], k))
  );
}

/** What argocd sends: the written fields over the live object. */
export function merged(live: Manifest, wanted: Manifest): Manifest {
  const next: Manifest = strategicPatch(clone(live), clone(wanted));
  // A variable has a value or a source, not both.
  const pod = next["spec"]?.template?.spec;
  const written = wanted["spec"]?.template?.spec;
  for (const container of (pod?.containers ?? []) as Json[]) {
    const same = written.containers.find((w: Json) => w.name === container.name);
    for (const variable of (container.env ?? []) as Json[]) {
      const w = same?.env?.find((e: Json) => e.name === variable.name);
      if (w) delete variable[w.valueFrom ? "value" : "valueFrom"];
    }
  }
  return next;
}
