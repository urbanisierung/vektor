/** The External Secrets Operator, with the vault as its provider: what is there becomes a Secret. */
import { ApiError, type App, type Container, type Manifest } from "../api";
import { encode } from "../store/defaults";
import { equal, type Json } from "../util/json";
import { hash } from "../util/random";
import { iso, seconds } from "../util/time";
import { OPEN } from "./lib";
import { ProviderError, providerClient } from "./vault/client";

const RETRY = [5, 10, 20, 40, 60];

interface Task {
  seen: string;
  due: number;
  failures: number;
}
const tasks = (c: Container): Map<string, Task> =>
  (c.memory["tasks"] ??= new Map()) as Map<string, Task>;

const log = (c: Container, level: string, msg: string, more: object): void =>
  c.log(JSON.stringify({ level, ts: seconds(iso(c.now)) + 0.417, msg, ...more }));

/** "1h", "1h30m", "15s"; 0 for once only. */
function interval(text: string | undefined): number {
  if (text === undefined) return 3600;
  const units: Record<string, number> = { h: 3600, m: 60, s: 1 };
  return [...text.matchAll(/(\d+)([hms])/g)].reduce((n, [, v, u]) => n + Number(v) * units[u!]!, 0);
}

const refOf = (o: Manifest): string =>
  `${o.metadata.namespace ? `${o.metadata.namespace}/` : ""}${o.kind.toLowerCase()}/${o.metadata.name}`;

function event(c: Container, about: Manifest, type: string, reason: string, message: string): void {
  const namespace = about.metadata.namespace ?? "default";
  const name = `${about.metadata.name}.${hash(`${refOf(about)} ${reason} ${message}`).toString(16)}`;
  const old = c.api.get(`${namespace}/event/${name}`);
  const time = iso(c.now);
  if (old) {
    c.api.patch(`${namespace}/event/${name}`, { count: old["count"] + 1, lastTimestamp: time });
    return;
  }
  c.api.apply({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name, namespace },
    involvedObject: {
      apiVersion: about.apiVersion,
      kind: about.kind,
      name: about.metadata.name,
      ...(about.metadata.namespace && { namespace }),
      uid: about.metadata["uid"],
    },
    type,
    reason,
    message,
    source: { component: about.kind === "ExternalSecret" ? "external-secrets" : "secret-store" },
    firstTimestamp: time,
    lastTimestamp: time,
    count: 1,
  });
}

function condition(
  c: Container,
  object: Manifest,
  ready: boolean,
  reason: string,
  message: string,
  more: object = {},
): void {
  const old = object["status"]?.conditions?.[0];
  const status = ready ? "True" : "False";
  c.api.patch(refOf(object), {
    status: {
      ...more,
      conditions: [
        {
          type: "Ready",
          status,
          reason,
          message,
          lastTransitionTime: old?.status === status ? old.lastTransitionTime : iso(c.now),
        },
      ],
    },
  });
}

function validate(c: Container, store: Manifest): boolean {
  try {
    providerClient(c, store, store.metadata.namespace).lookup();
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    condition(c, store, false, "InvalidProviderConfig", "unable to create client");
    event(c, store, "Warning", "InvalidProviderConfig", error.message);
    log(c, "error", "unable to validate store", {
      [store.kind]: store.metadata.name,
      error: error.message,
    });
    return false;
  }
  if (store["status"]?.conditions?.[0]?.status !== "True")
    event(c, store, "Normal", "Valid", "store validated");
  condition(c, store, true, "Valid", "store validated", { capabilities: "ReadWrite" });
  return true;
}

const text = (value: Json): string => (typeof value === "string" ? value : JSON.stringify(value));

/** What the vault has for this ExternalSecret. Null when an entry that it names is not there. */
function fetch(c: Container, es: Manifest): Record<string, string> | null {
  const { secretStoreRef = {}, data = [], dataFrom = [] } = es["spec"];
  const { namespace } = es.metadata;
  const kind: string = secretStoreRef.kind ?? "SecretStore";
  const at = kind === "ClusterSecretStore" ? "" : `${namespace}/`;
  const store = c.api.get(`${at}${kind.toLowerCase()}/${secretStoreRef.name}`);
  if (!store)
    throw new ProviderError(
      `could not get ${kind} "${secretStoreRef.name}", ${kind}.external-secrets.io "${secretStoreRef.name}" not found`,
    );
  const client = providerClient(c, store, namespace);
  const found: Record<string, string> = {};
  const read = (where: string, ref: Json): Record<string, Json> | null => {
    try {
      return client.read(ref.key, ref.version);
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error;
      throw new ProviderError(`error processing ${where}, err: ${error.message}`);
    }
  };
  for (const [i, from] of (dataFrom as Json[]).entries()) {
    const all = read(`spec.dataFrom[${i}].extract`, from.extract);
    if (!all) return null;
    for (const [key, value] of Object.entries(all)) found[key] = text(value);
  }
  for (const [i, { secretKey, remoteRef }] of (data as Json[]).entries()) {
    const where = `spec.data[${i}] (key: ${remoteRef.key})`;
    const all = read(where, remoteRef);
    if (!all) return null;
    const { property } = remoteRef;
    if (property && all[property] === undefined)
      throw new ProviderError(
        `error processing ${where}, err: cannot find secret data for key: "${property}"`,
      );
    found[secretKey] = text(property ? all[property] : all);
  }
  return found;
}

const owns = (es: Manifest, secret: Manifest): boolean =>
  ((secret.metadata["ownerReferences"] ?? []) as Json[]).some((o) => o.uid === es.metadata["uid"]);

/** Makes or corrects the Secret. */
function write(c: Container, es: Manifest, data: Record<string, string>): void {
  const { target = {} } = es["spec"];
  const name: string = target.name ?? es.metadata.name;
  const policy: string = target.creationPolicy ?? "Owner";
  const { namespace } = es.metadata;
  if (policy === "None") return;
  const old = c.api.get(`${namespace}/secret/${name}`);
  if (policy === "Merge" && !old)
    throw new ProviderError(`secret ${name} not found, unable to merge`);
  const encoded = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)]));
  const metadata = { ...(old?.metadata ?? { name, namespace }) };
  if (policy === "Owner") {
    const other = ((metadata["ownerReferences"] ?? []) as Json[]).find((o) => o.controller);
    if (other && other.uid !== es.metadata["uid"])
      throw new ProviderError(`target is owned by another controller: ${other.kind}/${other.name}`);
    metadata["ownerReferences"] = [
      {
        apiVersion: es.apiVersion,
        kind: es.kind,
        name: es.metadata.name,
        uid: es.metadata["uid"],
        controller: true,
        blockOwnerDeletion: true,
      },
    ];
  }
  metadata.labels = { ...metadata.labels, "reconcile.external-secrets.io/managed": "true" };
  metadata.annotations = {
    ...metadata.annotations,
    "reconcile.external-secrets.io/data-hash": hash(JSON.stringify(data))
      .toString(16)
      .padStart(8, "0"),
  };
  const next: Manifest = {
    ...(old ?? { apiVersion: "v1", kind: "Secret", type: target.template?.type ?? "Opaque" }),
    metadata,
    data: policy === "Merge" ? { ...old!["data"], ...encoded } : encoded,
  };
  if (old && equal(old, next)) return;
  c.api.apply(next);
  event(c, es, "Normal", old ? "Updated" : "Created", `${old ? "Updated" : "Created"} Secret`);
}

/** One ExternalSecret; false when it has to be tried again. */
function sync(c: Container, es: Manifest, version: string): boolean {
  const { target = {} } = es["spec"];
  const name: string = target.name ?? es.metadata.name;
  const done = (reason: string, message: string): void =>
    condition(c, es, true, reason, message, {
      refreshTime: iso(c.now),
      syncedResourceVersion: version,
      binding: { name },
    });
  try {
    const data = fetch(c, es);
    if (data) {
      write(c, es, data);
      done("SecretSynced", "secret synced");
      return true;
    }
    const policy = target.deletionPolicy ?? "Retain";
    if (policy === "Retain") throw new ProviderError("Secret does not exist");
    const secret = c.api.get(`${es.metadata.namespace}/secret/${name}`);
    if (policy === "Delete" && secret && owns(es, secret)) c.api.delete(refOf(secret));
    done("SecretDeleted", "secret deleted due to DeletionPolicy=Delete");
    return true;
  } catch (error) {
    if (!(error instanceof ProviderError) && !(error instanceof ApiError)) throw error;
    const message = "could not get secret data from provider";
    condition(c, es, false, "SecretSyncedError", message);
    event(c, es, "Warning", "UpdateFailed", error.message);
    const { namespace } = es.metadata;
    log(c, "error", "Reconciler error", {
      controller: "externalsecret",
      ExternalSecret: { name: es.metadata.name, namespace },
      error: error.message,
    });
    return false;
  }
}

/** What makes a reconcile due before its time: the spec, and annotations such as force-sync. */
const versionOf = (o: Manifest): string =>
  `${o.metadata["generation"] ?? 1}-${hash(JSON.stringify([o["spec"], o.metadata.annotations]))}`;

function reconcile(c: Container, object: Manifest): void {
  const version = versionOf(object);
  const key = refOf(object);
  const task = tasks(c).get(key);
  const es = object.kind === "ExternalSecret";
  const gone =
    es &&
    object["status"]?.binding &&
    !c.api.get(`${object.metadata.namespace}/secret/${object["status"].binding.name}`);
  if (task && task.seen === version && c.now < task.due && !(gone && task.failures === 0)) return;
  // After a restart of the operator the status still says when it was done.
  const last = object["status"]?.refreshTime;
  const every = es ? interval(object["spec"].refreshInterval) : 300;
  const fresh = es && !task && last && object["status"].syncedResourceVersion === version;
  if (fresh && !gone && (every === 0 || c.now - seconds(last) < every)) {
    tasks(c).set(key, {
      seen: version,
      due: every ? c.now + every - (c.now - seconds(last)) : Infinity,
      failures: 0,
    });
    return;
  }
  const good = es ? sync(c, object, version) : validate(c, object);
  const failures = good ? 0 : (task?.seen === version ? task.failures : 0) + 1;
  const wait = good ? every || Infinity : RETRY[Math.min(failures, RETRY.length) - 1]!;
  tasks(c).set(key, { seen: version, due: c.now + wait, failures });
}

/** The vault needs a moment at the start of a cluster. */
const WARM = 8;

export const externalSecrets: App & { tags: readonly string[] } = {
  image: "external-secrets/external-secrets",
  bare: true,
  tags: ["v1.2.0", "v1.1.1", "v0.20.4"],
  start(c) {
    log(c, "info", "starting manager", { logger: "setup", version: c.tag });
  },
  tick(c) {
    if (c.age < WARM) return;
    try {
      for (const kind of ["clustersecretstore", "secretstore", "externalsecret"])
        for (const object of c.api.list(kind))
          if (!object.metadata["deletionTimestamp"]) reconcile(c, object);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (c.age % 30 === 0) log(c, "error", "Reconciler error", { error: error.message });
    }
  },
  serve: (_c, port, { protocol }) => (port === 8080 && protocol === "tcp" ? OPEN : null),
};
