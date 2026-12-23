import type { Manifest } from "../api";
import type { Kubelet } from "../kubelet/kubelet";
import { issue } from "../rbac/token";
import type { Kind } from "../store/kinds";
import { patched } from "../patch";
import { disruption } from "../control/disruption";
import { isTrue, withCondition } from "../store/conditions";
import type { Store } from "../store/store";
import { selector } from "../tables/column";
import { clone, type Json, jsonPath } from "../util/json";
import { iso } from "../util/time";
import { record } from "./apply";
import { invalid, StatusError } from "./errors";
import type { Objects } from "./objects";
import { json, type Request, type Response, text } from "./request";
import { Pipe } from "./stream";

export interface Services {
  store: Store;
  objects: Objects;
  kubelet: Kubelet;
}

type Handler = (s: Services, kind: Kind, object: Manifest, r: Request) => Response;

/** Of all kinds; `kind.subresources` says which one has what. */
export const SUBRESOURCES: Record<string, Handler> = {
  status(s, kind, object, r) {
    if (r.method === "GET") return json(object);
    return json(s.objects.replace(changed(object, kind, r), { subresource: "status" }));
  },

  scale(s, kind, object, r) {
    const scale = scaleOf(object, kind);
    if (r.method === "GET") return json(scale);
    const next = changed(scale, kind, r);
    const { resourceVersion } = next.metadata;
    const written = s.objects.replace(
      {
        ...object,
        metadata: { ...object.metadata, resourceVersion },
        ...withReplicas(object, kind, next["spec"].replicas ?? 0),
      },
      {
        dryRun: r.query.get("dryRun") === "All",
        managed: (made, old) =>
          record(made, old, {
            manager: r.query.get("fieldManager") || "kubectl",
            time: iso(s.store.now),
            typed: !kind.custom,
            subresource: "scale",
          }),
      },
    );
    return json(scaleOf(written, kind));
  },

  log({ store, kubelet }, _kind, pod, { query }) {
    const lines = kubelet.logOf(
      pod,
      query.get("container") ?? undefined,
      query.get("previous") === "true",
    );
    const since = query.get("sinceSeconds");
    const stamps = query.get("timestamps") === "true";
    const print = (l: { at: number; text: string }): string =>
      `${stamps ? `${iso(l.at).replace("Z", ".000000000Z")} ` : ""}${l.text}\n`;
    let old = lines.lines.filter((l) => !since || l.at >= store.now - Number(since));
    const tail = query.get("tailLines");
    if (tail !== null) old = Number(tail) ? old.slice(-Number(tail)) : [];
    let start = old.map(print).join("");
    const limit = query.get("limitBytes");
    if (limit) start = start.slice(0, Number(limit));
    if (query.get("follow") !== "true" || lines.closed) return text(start);
    const pipe = new Pipe();
    pipe.write(start);
    pipe.onClose = lines.listen((line) => (line ? pipe.write(print(line)) : pipe.end()));
    return { code: 200, type: "text/plain", body: pipe };
  },

  eviction({ store, objects }, kind, pod, r) {
    const options = r.body ? JSON.parse(r.body).deleteOptions : undefined;
    const budgets = store
      .list("poddisruptionbudget", pod.metadata.namespace)
      .map((budget) => ({ budget, ...disruption(store, budget, pod) }))
      .filter((b) => b.covers);
    if (budgets.length > 1)
      throw new StatusError(
        500,
        "InternalError",
        "This pod has more than one PodDisruptionBudget, which the eviction subresource does not support.",
      );
    for (const { budget, allowed, healthy, needed } of budgets) {
      // A pod that is not ready may go while the others are enough.
      if (allowed > 0 || (!isTrue(pod, "Ready") && healthy >= needed)) continue;
      const { name } = budget.metadata;
      throw new StatusError(
        429,
        "TooManyRequests",
        "Cannot evict pod as it would violate the pod's disruption budget.",
        {
          causes: [
            {
              reason: "DisruptionBudget",
              message: `The disruption budget ${name} needs ${needed} healthy pods and has ${healthy} currently`,
            },
          ],
        },
      );
    }
    const conditions = withCondition(
      pod["status"]?.conditions,
      {
        type: "DisruptionTarget",
        status: "True",
        reason: "EvictionByEvictionAPI",
        message: "Eviction API: evicting",
      },
      store.now,
    );
    const marked = store.status(pod, { ...pod["status"], conditions });
    objects.delete(kind, marked, { grace: options?.gracePeriodSeconds });
    return json(
      { kind: "Status", apiVersion: "v1", metadata: {}, status: "Success", code: 201 },
      201,
    );
  },

  /** Not the real protocol: the reply is an `Output`. RBAC has been asked by then. */
  exec({ kubelet }, _kind, pod, { query, body }) {
    const argv = query.getAll("command");
    return json(kubelet.exec(pod, query.get("container") ?? undefined, argv, body));
  },

  /**
   * Not the real protocol either. Without `exit` the reply says what runs as the first process; with
   * it, that process ends, as when the user leaves an attached shell.
   */
  attach({ kubelet }, _kind, pod, { query }) {
    const container = query.get("container") ?? pod["spec"].containers[0].name;
    const code = query.get("exit");
    const argv = code === null ? kubelet.mainOf(pod, container) : [];
    if (code !== null) kubelet.end(pod, container, Number(code));
    if (argv) return json({ argv });
    throw new StatusError(
      400,
      "BadRequest",
      `container ${container} is not running in pod ${pod.metadata.name}`,
    );
  },

  /** Only the question whether it may be done; the terminal carries the connections itself. */
  portforward: () => json({}),

  ephemeralcontainers({ store }, kind, pod, r) {
    if (r.method === "GET") return json(pod);
    const spec: Json = pod["spec"];
    const old: Json[] = spec.ephemeralContainers ?? [];
    const wanted: Json[] = changed(pod, kind, r)["spec"].ephemeralContainers ?? [];
    const names = [...spec.containers, ...(spec.initContainers ?? []), ...old].map((c) => c.name);
    const added = wanted.filter((c) => !old.some((o) => o.name === c.name));
    for (const [i, c] of added.entries())
      if (names.includes(c.name))
        throw invalid(kind, pod.metadata.name, [
          {
            field: `spec.ephemeralContainers[${old.length + i}].name`,
            message: `Duplicate value: "${c.name}"`,
            reason: "FieldValueDuplicate",
          },
        ]);
    if (added.length === 0 || r.query.get("dryRun") === "All") return json(pod);
    return json(
      store.update({ ...pod, spec: { ...spec, ephemeralContainers: [...old, ...added] } }),
    );
  },

  token({ store }, kind, account, { body }) {
    const asked = JSON.parse(body || "{}").spec ?? {};
    const seconds: number = asked.expirationSeconds ?? 3600;
    if (seconds < 600)
      throw invalid(
        { ...kind, kind: "TokenRequest", group: "authentication.k8s.io" },
        account.metadata.name,
        [
          {
            field: "spec.expirationSeconds",
            message: `Invalid value: ${seconds}: may not specify a duration less than 10 minutes`,
          },
        ],
      );
    return json(
      {
        kind: "TokenRequest",
        apiVersion: "authentication.k8s.io/v1",
        metadata: { name: account.metadata.name, namespace: account.metadata.namespace },
        status: {
          token: issue(store, {
            namespace: account.metadata.namespace!,
            account: account.metadata.name,
            seconds,
            audiences: asked.audiences,
          }),
          expirationTimestamp: iso(store.now + seconds),
        },
      },
      201,
    );
  },
};

const changed = (object: Manifest, kind: Kind, r: Request): Manifest =>
  r.method === "PATCH"
    ? patched(object, r.headers["content-type"] ?? "", JSON.parse(r.body), kind.custom)
    : JSON.parse(r.body);

/** The spec with another number of replicas, where the kind keeps it. */
function withReplicas(object: Manifest, { scale }: Kind, replicas: number): Json {
  const spec = clone(object["spec"] ?? {});
  const path = (scale?.specReplicasPath ?? ".spec.replicas").split(".").slice(2);
  let at: Json = spec;
  for (const step of path.slice(0, -1)) at = at[step] ??= {};
  at[path.at(-1)!] = replicas;
  return { spec };
}

function scaleOf(object: Manifest, { custom, scale }: Kind): Manifest {
  const { name, namespace, uid, resourceVersion, creationTimestamp } = object.metadata;
  const status: Json = object["status"];
  const read = (path: string, without: Json): Json => jsonPath(object, path)[0] ?? without;
  return {
    kind: "Scale",
    apiVersion: "autoscaling/v1",
    metadata: { name, namespace: namespace!, uid, resourceVersion, creationTimestamp },
    spec: { replicas: custom ? read(scale!.specReplicasPath, 0) : object["spec"].replicas },
    status: custom
      ? {
          replicas: read(scale!.statusReplicasPath, 0),
          ...(scale!.labelSelectorPath && { selector: read(scale!.labelSelectorPath, "") }),
        }
      : { replicas: status?.replicas ?? 0, selector: selector(object["spec"].selector) },
  };
}
