/**
 * The application controller: compares an Application's resources with Git, shows sync and health,
 * and syncs when asked or when the policy says so. It looks again only when something has changed.
 */
import type { Container, Manifest } from "../../api";
import { equal, type Json } from "../../util/json";
import { goError } from "../lib";
import { iso } from "../../util/time";
import { synced } from "./diff";
import { render } from "./git";
import { event, log } from "./report";
import { GIT, refOf, revisionOf, sourceOf } from "./source";
import { type Found, Refused, statusOf } from "./status";
import { apply, type Resource } from "./sync";

const REFRESH = "argocd.argoproj.io/refresh";
const FINALIZER = "resources-finalizer.argocd.argoproj.io";
/** `timeout.reconciliation`, and the retry after an error. */
const PERIOD = 180;
const RETRY = 10;
const HEAL_AFTER = 5;

interface Task {
  seen: string;
  due: number;
  refs: string[];
  /** Since when a synced app has been out of sync. */
  off?: number | undefined;
}

interface Memory {
  tasks: Map<string, Task>;
  captured: Map<string, Manifest[]>;
}
const memoryOf = (c: Container): Memory =>
  (c.memory["argocd"] ??= { tasks: new Map(), captured: new Map() }) as Memory;

const failed = (why: string): Refused =>
  new Refused(
    "ComparisonError",
    `Failed to load target state: failed to generate manifest for source 1 of 1: rpc error: ${why}`,
  );

/** What the repo-server answers for this app. */
function manifests(c: Container, app: Manifest): Manifest[] {
  const project = app["spec"].project ?? "default";
  if (!c.api.get(`${app.metadata.namespace}/appproject/${project}`))
    throw new Refused(
      "InvalidSpecError",
      `Application referencing project ${project} which does not exist`,
    );
  const reply = c.dial("argocd-repo-server", 8081, { protocol: "tcp" });
  if (reply.error !== undefined) {
    const service = c.api.get(`${app.metadata.namespace}/service/argocd-repo-server`);
    const at = service?.["spec"].clusterIP ?? "argocd-repo-server";
    const ends = c.api.get(`${app.metadata.namespace}/endpoints/argocd-repo-server`);
    // Without anybody behind it, kube-proxy rejects.
    const up = (ends?.["subsets"] as Json[] | undefined)?.some((x) => x.addresses?.length);
    const why = up ? reply : ({ error: "refused" } as const);
    throw failed(
      `code = Unavailable desc = connection error: desc = "transport: Error while dialing: ${goError(why, at, 8081)}"`,
    );
  }
  if (!String(sourceOf(app).repoURL).startsWith(GIT))
    throw failed("code = Unknown desc = failed to list refs: repository not found");
  return render(c, app, memoryOf(c).captured);
}

/** Desired and live side by side, with what an earlier sync made and Git no longer names. */
function compare(c: Container, app: Manifest, wanted: Manifest[]): Resource[] {
  const resources: Resource[] = wanted.map((w) => {
    const live = c.api.get(refOf(w));
    return { wanted: w, live, inSync: live !== undefined && synced(app, w, live) };
  });
  const named = new Set(wanted.map(refOf));
  for (const r of (app["status"]?.resources ?? []) as Json[]) {
    const ref = `${r.namespace}/${r.kind.toLowerCase()}/${r.name}`;
    const live = !named.has(ref) && c.api.get(ref);
    if (live) resources.push({ wanted: undefined, live, inSync: false });
  }
  return resources;
}

function look(c: Container, app: Manifest): Found {
  try {
    return { resources: compare(c, app, manifests(c, app)) };
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    return { resources: [], refused: error };
  }
}

/** Runs one operation and returns its `operationState`. */
function operate(c: Container, app: Manifest, operation: Json, found: Found): Json {
  const revision = revisionOf(sourceOf(app));
  const startedAt = iso(c.now);
  const state = (phase: string, message: string, syncResult?: object): Json => ({
    operation,
    phase,
    message,
    startedAt,
    finishedAt: iso(c.now),
    ...(syncResult && { syncResult: { ...syncResult, revision, source: sourceOf(app) } }),
  });
  const only: Json[] | undefined = operation.sync.resources;
  const kind = only ? "Partial sync" : "Sync";
  if (!operation.initiatedBy?.automated) {
    const by = operation.initiatedBy?.username ?? "unknown";
    event(
      c,
      app,
      "OperationStarted",
      `${by} initiated sync to ${operation.sync.revision ?? "HEAD"}`,
    );
  }
  if (found.refused) {
    event(
      c,
      app,
      "OperationCompleted",
      `${kind} operation to ${revision} failed: ${found.refused.message}`,
      "Warning",
    );
    return state("Error", found.refused.message, {});
  }
  const chosen = found.resources.filter(
    (r) =>
      !only ||
      only.some(
        (o) =>
          o.kind === (r.wanted ?? r.live)!.kind && o.name === (r.wanted ?? r.live)!.metadata.name,
      ),
  );
  const applied = apply(c, app, chosen, operation.sync.prune === true);
  const bad = applied.filter((a) => a.status === "SyncFailed");
  const message = bad.length
    ? `one or more objects failed to apply, reason: ${bad.map((a) => a.message).join(",")}`
    : "successfully synced (all tasks run)";
  const resources = applied.map((a) => ({
    ...(a.resource.apiVersion.includes("/") && { group: a.resource.apiVersion.split("/")[0] }),
    version: a.resource.apiVersion.split("/").pop(),
    kind: a.resource.kind,
    namespace: a.resource.metadata.namespace,
    name: a.resource.metadata.name,
    status: a.status,
    message: a.message,
    syncPhase: "Sync",
  }));
  const result = bad.length ? `failed: ${message}` : "succeeded";
  event(
    c,
    app,
    "OperationCompleted",
    `${kind} operation to ${revision} ${result}`,
    bad.length ? "Warning" : "Normal",
  );
  log(c, `${kind} operation to ${revision} ${result}`, app);
  return state(bad.length ? "Failed" : "Succeeded", message, { resources });
}

/** The operation that the sync policy asks for now, if any. */
function automated(c: Container, app: Manifest, found: Found, task: Task): Json | undefined {
  const policy = app["spec"].syncPolicy?.automated;
  const prune = policy?.prune === true;
  const off = found.resources.filter((r) => !r.inSync && (r.wanted || prune));
  if (!policy || policy.enabled === false || off.length === 0) {
    task.off = undefined;
    return undefined;
  }
  const revision = revisionOf(sourceOf(app));
  const last = app["status"]?.operationState;
  const tried =
    last?.syncResult?.revision === revision && equal(last.syncResult.source, sourceOf(app));
  if (tried) {
    if (last.phase !== "Succeeded" || !policy.selfHeal) return undefined;
    task.off ??= c.now;
    if (c.now - task.off < HEAL_AFTER) return undefined;
  }
  task.off = undefined;
  const resources = off.map((r) => {
    const o = (r.wanted ?? r.live)!;
    return { kind: o.kind, name: o.metadata.name };
  });
  event(c, app, "OperationStarted", `Initiated automated sync to '${revision}'`);
  log(c, `Initiated automated sync to '${revision}'`, app);
  return {
    initiatedBy: { automated: true },
    sync: { revision, ...(prune && { prune }), ...(tried && { resources }) },
    retry: { limit: 5 },
  };
}

function cascade(c: Container, app: Manifest): void {
  const finalizers = (app.metadata["finalizers"] ?? []) as string[];
  if (!finalizers.includes(FINALIZER)) return;
  for (const r of (app["status"]?.resources ?? []) as Json[]) {
    const ref = `${r.namespace}/${r.kind.toLowerCase()}/${r.name}`;
    if (c.api.get(ref)) c.api.delete(ref);
  }
  c.api.patch(refOf(app), { metadata: { finalizers: finalizers.filter((f) => f !== FINALIZER) } });
}

function reconcile(c: Container, app: Manifest, task: Task): void {
  let found = look(c, app);
  let operation = app["operation"];
  let state = app["status"]?.operationState;
  operation ??= automated(c, app, found, task);
  if (operation?.sync) {
    state = operate(c, app, operation, found);
    found = look(c, app);
  }
  const status = statusOf(c, app, found, state);
  if (state && state !== app["status"]?.operationState && state.phase === "Succeeded") {
    const history: Json[] = status.history ?? [];
    if (!operation.sync.resources)
      status.history = [
        ...history,
        {
          revision: state.syncResult.revision,
          deployStartedAt: state.startedAt,
          deployedAt: state.finishedAt,
          id: history.length ? history.at(-1).id + 1 : 0,
          source: sourceOf(app),
          initiatedBy: operation.initiatedBy,
        },
      ].slice(-10);
  }
  task.refs = found.refused ? task.refs : found.resources.map((r) => refOf((r.wanted ?? r.live)!));
  task.due = c.now + (found.refused ? RETRY : task.off === undefined ? PERIOD : HEAL_AFTER);

  const old = app["status"] ?? {};
  const annotations = { ...app.metadata.annotations };
  const asked = REFRESH in annotations;
  delete annotations[REFRESH];
  if (!asked && !app["operation"] && equal(status, { ...old, reconciledAt: old.reconciledAt }))
    return;
  for (const [what, was, is] of [
    ["sync", old.sync?.status, status.sync.status],
    ["health", old.health?.status, status.health.status],
  ])
    if (was && was !== is) {
      const text = `Updated ${what} status: ${was} -> ${is}`;
      event(c, app, "ResourceUpdated", text);
      log(c, text, app);
    }
  const { operation: _, ...rest } = app;
  c.api.apply({
    ...(rest as Manifest),
    metadata: { ...app.metadata, annotations },
    status: { ...status, reconciledAt: iso(c.now) },
  });
}

/** What of an app would make the next look differ. */
const versions = (c: Container, app: Manifest, refs: readonly string[]): string =>
  [app, ...refs.map((ref) => c.api.get(ref))]
    .map((o) => o?.metadata["resourceVersion"] ?? "-")
    .join();

export function control(c: Container): void {
  const { tasks } = memoryOf(c);
  for (const app of c.api.list("application")) {
    if (app.metadata["deletionTimestamp"]) {
      cascade(c, app);
      continue;
    }
    const uid = app.metadata["uid"] as string;
    let task = tasks.get(uid);
    if (!task) tasks.set(uid, (task = { seen: "", due: 0, refs: [] }));
    if (c.now < task.due && !app["operation"] && versions(c, app, task.refs) === task.seen)
      continue;
    reconcile(c, app, task);
    // What it has just written itself is no news.
    const now = c.api.get(refOf(app));
    if (now) task.seen = versions(c, now, task.refs);
  }
}
