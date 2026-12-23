/** Admission webhooks: the API server asks a Service before it writes. */
import type { Manifest, Message, Reply } from "../api";
import { jsonPatch } from "../patch/json";
import { certificateProblem } from "./tls";
import { readyAddresses } from "../network/dns";
import type { Kind } from "../store/kinds";
import { matches } from "../store/selectors";
import type { Store } from "../store/store";
import { clone, type Json } from "../util/json";
import { StatusError } from "./errors";

/** A connection from the API server. */
export type Dial = (host: string, port: number, message: Message) => Reply;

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

function selected(store: Store, hook: Json, admission: Admission): boolean {
  const { object, old, kind } = admission;
  const wants = (selector: Json, labels: Json): boolean => !selector || matches(selector, labels);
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
function call({ store, dial }: Caller, hook: Json, admission: Admission): Verdict {
  const { service, url, caBundle } = hook.clientConfig;
  const seconds: number = hook.timeoutSeconds ?? 10;
  const port: number = service?.port ?? 443;
  const target = service
    ? `https://${service.name}.${service.namespace}.svc:${port}${service.path ?? ""}`
    : String(url);
  const fail = (why: string): never => {
    throw new Error(`failed to call webhook: Post "${target}?timeout=${seconds}s": ${why}`);
  };
  const [, host = "", at = "443", path = "/"] =
    /^https:\/\/([^/:]+)(?::(\d+))?(.*)$/.exec(url ?? "") ?? [];
  let address = host;
  if (service) {
    const found = store.get("service", service.namespace, service.name);
    if (!found) return fail(`service "${service.name}" not found`);
    if (!found["spec"].ports?.some((p: Json) => p.port === port))
      return fail(`no service port ${port} found for service "${service.name}"`);
    const ready = readyAddresses(store, found);
    if (ready.length === 0) return fail(`no endpoints available for service "${service.name}"`);
    const { clusterIP } = found["spec"];
    address = clusterIP === "None" ? ready[0]!.ip : clusterIP;
  }
  const { kind, operation, object, old, subresource, dryRun } = admission;
  const one = (object ?? old)!;
  const uid = store.random.uid();
  const of = { group: kind.group, version: kind.version, kind: kind.kind };
  const resource = { group: kind.group, version: kind.version, resource: kind.plural };
  const review = {
    kind: "AdmissionReview",
    apiVersion: "admission.k8s.io/v1",
    request: {
      uid,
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
  };
  const reply = dial(address, service ? port : Number(at), {
    protocol: "https",
    method: "POST",
    path: service ? (service.path ?? "/") : path,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(review),
  });
  if (reply.error !== undefined)
    return fail(
      reply.error === "timeout"
        ? "context deadline exceeded"
        : reply.error === "refused"
          ? `dial tcp ${address}:${port}: connect: connection refused`
          : "EOF",
    );
  const name = service ? `${service.name}.${service.namespace}.svc` : host;
  const problem = certificateProblem(
    reply.headers?.["x-tls-certificate"],
    caBundle,
    name,
    store.now,
  );
  if (problem) return fail(`tls: failed to verify certificate: x509: ${problem}`);
  if (reply.status !== 200)
    return fail(
      reply.status === 404
        ? "the server could not find the requested resource"
        : `an error on the server (${JSON.stringify(reply.body)}) has prevented the request from succeeding`,
    );
  let verdict: Verdict | undefined;
  try {
    verdict = JSON.parse(reply.body).response;
  } catch {
    verdict = undefined;
  }
  if (!verdict) throw new Error("received invalid webhook response: webhook response was absent");
  return verdict;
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
      if (!selected(store, hook, asked)) continue;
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
