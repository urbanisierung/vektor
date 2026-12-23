/** Admission webhooks: the API server asks a Service before it writes. */
import type { Manifest } from "../api";
import { jsonPatch } from "../patch/json";
import { callout, type Dial } from "./callout";
import type { Kind } from "../store/kinds";
import { matches } from "../store/selectors";
import type { Store } from "../store/store";
import { clone, type Json } from "../util/json";
import { compile, type Rule } from "./cel";
import { StatusError } from "./errors";

export interface Admission {
  kind: Kind;
  operation: "CREATE" | "UPDATE" | "DELETE";
  /** Undefined for DELETE. */
  object?: Manifest | undefined;
  old?: Manifest | undefined;
  subresource?: string | undefined;
  dryRun: boolean;
  user: string;
}

export interface Caller {
  store: Store;
  dial: Dial;
  /** For the `Warning` headers. */
  warnings: string[];
}

const has = (list: readonly string[] | undefined, value: string): boolean =>
  !!list && (list.includes("*") || list.includes(value));

function ruleFits(rule: Json, { kind, operation, subresource }: Admission): boolean {
  if (!has(rule.apiGroups, kind.group) || !has(rule.apiVersions, kind.version)) return false;
  if (!has(rule.operations, operation)) return false;
  if (rule.scope === "Cluster" && kind.namespaced) return false;
  if (rule.scope === "Namespaced" && !kind.namespaced) return false;
  const resources: string[] = rule.resources ?? [];
  return subresource
    ? [`${kind.plural}/${subresource}`, `*/${subresource}`, `${kind.plural}/*`, "*/*"].some((r) =>
        resources.includes(r),
      )
    : [kind.plural, "*", "*/*"].some((r) => resources.includes(r));
}

const wants = (selector: Json, labels: Json): boolean => !selector || matches(selector, labels);

const conditions = new Map<string, Rule>();
/** `matchConditions`: all must hold. */
const meets = (hook: Json, { object, old }: Admission): boolean =>
  ((hook.matchConditions ?? []) as { expression: string }[]).every(({ expression }) => {
    let rule = conditions.get(expression);
    if (!rule) {
      rule = compile(expression, undefined, ["object", "oldObject"]);
      conditions.set(expression, rule);
    }
    return rule.test(object ?? null, old ?? null);
  });

function selected(store: Store, hook: Json, admission: Admission): boolean {
  const { object, old, kind } = admission;
  const one = (object ?? old)!;
  const { namespace } = one.metadata;
  const space = kind.singular === "namespace" ? one : store.get("namespace", "", namespace ?? "");
  if (space && !wants(hook.namespaceSelector, space.metadata.labels ?? {})) return false;
  return [object, old].some((o) => o && wants(hook.objectSelector, o.metadata.labels ?? {}));
}

interface Verdict {
  allowed: boolean;
  status?: { message?: string; code?: number; reason?: string };
  patch?: string;
  warnings?: string[];
}

/** Calls one webhook. Throws what stops it, as text. */
function call(caller: Caller, hook: Json, admission: Admission): Verdict {
  const { kind, operation, object, old, subresource, dryRun } = admission;
  const one = (object ?? old)!;
  const of = { group: kind.group, version: kind.version, kind: kind.kind };
  const resource = { group: kind.group, version: kind.version, resource: kind.plural };
  const reply = callout(caller, hook.clientConfig, hook.timeoutSeconds ?? 10, {
    kind: "AdmissionReview",
    apiVersion: "admission.k8s.io/v1",
    request: {
      uid: caller.store.random.uid(),
      kind: of,
      resource,
      ...(subresource && { subResource: subresource }),
      requestKind: of,
      requestResource: resource,
      name: one.metadata.name,
      ...(one.metadata.namespace && { namespace: one.metadata.namespace }),
      operation,
      userInfo: { username: admission.user },
      object: object ?? null,
      oldObject: old ?? null,
      dryRun,
    },
  });
  if (!reply?.response)
    throw new Error("received invalid webhook response: webhook response was absent");
  return reply.response;
}

/** All webhooks of one phase, by the name of their configuration. The result is what may be written. */
export function webhooks(
  caller: Caller,
  phase: "Mutating" | "Validating",
  admission: Admission,
): Manifest | undefined {
  const { store } = caller;
  // Nobody guards the guards.
  if (admission.kind.group === "admissionregistration.k8s.io") return admission.object;
  const configs = store.list(`${phase.toLowerCase()}webhookconfiguration`);
  let { object } = admission;
  for (const config of configs.toSorted((a, b) => (a.metadata.name < b.metadata.name ? -1 : 1)))
    for (const hook of (config["webhooks"] ?? []) as Json[]) {
      const asked = { ...admission, object };
      if (!hook.rules?.some((r: Json) => ruleFits(r, asked))) continue;
      if (!selected(store, hook, asked) || !meets(hook, asked)) continue;
      let verdict: Verdict;
      try {
        verdict = call(caller, hook, asked);
      } catch (error) {
        if (hook.failurePolicy === "Ignore") continue;
        throw new StatusError(
          500,
          "InternalError",
          `Internal error occurred: failed calling webhook "${hook.name}": ${(error as Error).message}`,
        );
      }
      caller.warnings.push(...(verdict.warnings ?? []));
      if (!verdict.allowed) {
        const { message, code, reason = "" } = verdict.status ?? {};
        throw new StatusError(
          code || 400,
          reason,
          `admission webhook "${hook.name}" denied the request${message ? `: ${message}` : " without explanation"}`,
        );
      }
      if (phase === "Mutating" && verdict.patch && object)
        object = jsonPatch(clone(object), JSON.parse(atob(verdict.patch))) as Manifest;
    }
  return object;
}
